import logging
from datetime import datetime, timezone
from decimal import Decimal
from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.ai.extraction.receipt_extractor import ReceiptExtractor
from app.ai.ocr.image_preprocessor import ImagePreprocessor
from app.ai.ocr.ocr_service import OCRService
from app.ai.ocr.pdf_extractor import PDFExtractor
from app.db.session import SessionLocal
from app.models.processing_job import ProcessingJob
from app.models.receipt import Receipt
from app.repositories.receipt_repository import ReceiptRepository
from app.schemas.receipt import ReceiptReviewUpdateRequest
from app.services.storage_service import StorageService

logger = logging.getLogger(__name__)


class ReceiptService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = ReceiptRepository(db)

    async def upload_receipt(self, file: UploadFile, user_id: int) -> tuple[Receipt, ProcessingJob]:
        meta = await StorageService.save_upload(file, user_id)

        existing = self.repo.get_by_hash_for_user(meta["file_hash"], user_id)
        if existing:
            StorageService.delete_file(meta["stored_file_path"], user_id=user_id)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This receipt has already been uploaded.",
            )

        try:
            return self.repo.create_with_job(user_id=user_id, **meta)
        except Exception as exc:
            StorageService.delete_file(meta["stored_file_path"], user_id=user_id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to save receipt record.",
            ) from exc

    def get_receipt(self, receipt_id: int, user_id: int) -> Receipt:
        receipt = self.repo.get_by_id_for_user(receipt_id, user_id)
        if not receipt:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Receipt not found.")
        return receipt

    def list_receipts(self, user_id: int, page: int = 1, page_size: int = 20) -> tuple[list[Receipt], int]:
        return self.repo.list_for_user(user_id=user_id, page=page, page_size=page_size)

    def review_receipt(
        self, receipt_id: int, user_id: int, payload: ReceiptReviewUpdateRequest
    ) -> Receipt:
        receipt = self.get_receipt(receipt_id, user_id)
        update_data = payload.model_dump(exclude_unset=True)

        if "extracted_line_items" in update_data and update_data["extracted_line_items"] is not None:
            update_data["extracted_line_items"] = [
                {
                    "description": item["description"],
                    "quantity": str(item["quantity"]) if item.get("quantity") is not None else "1.00",
                    "unit_price": str(item["unit_price"]) if item.get("unit_price") is not None else None,
                    "total": str(item["total"]) if item.get("total") is not None else None,
                }
                for item in update_data["extracted_line_items"]
            ]

        for field, value in update_data.items():
            setattr(receipt, field, value)

        receipt.review_status = payload.review_status or "reviewed"
        self.db.commit()
        self.db.refresh(receipt)
        return receipt

    def delete_receipt(self, receipt_id: int, user_id: int) -> None:
        receipt = self.get_receipt(receipt_id, user_id)
        StorageService.delete_file(receipt.stored_file_path, user_id=user_id)
        self.repo.delete(receipt)


def process_receipt_background(receipt_id: int, job_id: int) -> None:
    """Run CPU-based OCR and rule-based extraction in an isolated DB session."""
    db = SessionLocal()
    try:
        receipt = db.get(Receipt, receipt_id)
        job = db.get(ProcessingJob, job_id)
        if not receipt or not job:
            return

        job.status = "processing"
        job.attempt_count += 1
        job.started_at = datetime.now(timezone.utc)
        receipt.processing_status = "processing"
        receipt.processing_error = None
        db.commit()

        if receipt.file_type == "pdf":
            ocr_result = PDFExtractor.extract(receipt.stored_file_path)
        else:
            preprocessed = ImagePreprocessor.load_and_preprocess(receipt.stored_file_path)
            ocr_result = OCRService.run_on_image_array(preprocessed)

        extracted = ReceiptExtractor.extract(ocr_result.text)

        receipt.raw_ocr_text = ocr_result.text
        receipt.ocr_metadata = {
            "engine": ocr_result.engine,
            "page_count": ocr_result.page_count,
            "region_count": len(ocr_result.regions),
        }
        receipt.overall_confidence = (
            Decimal(str(ocr_result.confidence)) if ocr_result.confidence is not None else None
        )
        receipt.merchant_name = extracted.merchant_name
        receipt.merchant_address = extracted.merchant_address
        receipt.merchant_phone = extracted.merchant_phone
        receipt.receipt_date = extracted.receipt_date
        receipt.receipt_time = extracted.receipt_time
        receipt.invoice_number = extracted.invoice_number
        receipt.subtotal = extracted.subtotal
        receipt.tax_amount = extracted.tax_amount
        receipt.discount_amount = extracted.discount_amount
        receipt.total_amount = extracted.total_amount
        receipt.currency = extracted.currency
        receipt.payment_method = extracted.payment_method
        receipt.extracted_line_items = extracted.extracted_line_items
        receipt.uncertain_fields = extracted.uncertain_fields
        receipt.processing_status = "completed"

        job.status = "completed"
        job.completed_at = datetime.now(timezone.utc)
        db.commit()
    except Exception as exc:
        logger.exception("Receipt background processing failed for receipt_id=%s", receipt_id)
        db.rollback()
        receipt = db.get(Receipt, receipt_id)
        job = db.get(ProcessingJob, job_id)
        err_msg = str(exc)[:500]
        if receipt:
            receipt.processing_status = "failed"
            receipt.processing_error = err_msg
        if job:
            job.status = "failed"
            job.error_message = err_msg
            job.completed_at = datetime.now(timezone.utc)
        db.commit()
    finally:
        db.close()
