from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.processing_job import ProcessingJob
from app.models.receipt import Receipt


class ReceiptRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id_for_user(self, receipt_id: int, user_id: int) -> Receipt | None:
        return self.db.scalar(
            select(Receipt).where(Receipt.id == receipt_id, Receipt.user_id == user_id)
        )

    def get_by_hash_for_user(self, file_hash: str, user_id: int) -> Receipt | None:
        return self.db.scalar(
            select(Receipt).where(Receipt.file_hash == file_hash, Receipt.user_id == user_id)
        )

    def list_for_user(self, user_id: int, page: int = 1, page_size: int = 20) -> tuple[list[Receipt], int]:
        total = self.db.scalar(
            select(func.count()).select_from(Receipt).where(Receipt.user_id == user_id)
        ) or 0

        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(Receipt)
                .where(Receipt.user_id == user_id)
                .order_by(Receipt.created_at.desc())
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total

    def create_with_job(
        self,
        *,
        user_id: int,
        original_filename: str,
        stored_filename: str,
        stored_file_path: str,
        mime_type: str,
        file_type: str,
        file_size: int,
        file_hash: str,
    ) -> tuple[Receipt, ProcessingJob]:
        receipt = Receipt(
            user_id=user_id,
            original_filename=original_filename,
            stored_filename=stored_filename,
            stored_file_path=stored_file_path,
            mime_type=mime_type,
            file_type=file_type,
            file_size=file_size,
            file_hash=file_hash,
            processing_status="pending",
            review_status="needs_review",
        )
        self.db.add(receipt)
        self.db.flush()

        job = ProcessingJob(
            user_id=user_id,
            receipt_id=receipt.id,
            job_type="ocr_extraction",
            status="pending",
            attempt_count=0,
        )
        self.db.add(job)
        self.db.commit()
        self.db.refresh(receipt)
        self.db.refresh(job)
        return receipt, job

    def delete(self, receipt: Receipt) -> None:
        self.db.delete(receipt)
        self.db.commit()
