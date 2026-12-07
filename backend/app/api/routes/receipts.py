from fastapi import APIRouter, BackgroundTasks, Depends, File, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.receipt import (
    ReceiptDetailResponse,
    ReceiptListResponse,
    ReceiptReviewUpdateRequest,
    ReceiptSummaryResponse,
)
from app.services.receipt_service import ReceiptService, process_receipt_background
from app.services.storage_service import StorageService

router = APIRouter(prefix="/receipts", tags=["Receipts"])


def _to_summary(receipt) -> ReceiptSummaryResponse:
    res = ReceiptSummaryResponse.model_validate(receipt)
    res.purchase_id = receipt.purchase.id if receipt.purchase else None
    return res


def _to_detail(receipt) -> ReceiptDetailResponse:
    res = ReceiptDetailResponse.model_validate(receipt)
    res.purchase_id = receipt.purchase.id if receipt.purchase else None
    return res


@router.post("", response_model=ReceiptSummaryResponse, status_code=status.HTTP_202_ACCEPTED)
async def upload_receipt(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReceiptSummaryResponse:
    """Upload a receipt image or PDF and queue CPU-based OCR processing."""
    receipt, job = await ReceiptService(db).upload_receipt(file=file, user_id=current_user.id)
    background_tasks.add_task(process_receipt_background, receipt.id, job.id)
    return _to_summary(receipt)


@router.get("", response_model=ReceiptListResponse)
def list_receipts(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReceiptListResponse:
    """List receipts owned by the authenticated user."""
    items, total = ReceiptService(db).list_receipts(
        user_id=current_user.id, page=page, page_size=page_size
    )
    return ReceiptListResponse(
        items=[_to_summary(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{receipt_id}", response_model=ReceiptDetailResponse)
def get_receipt(
    receipt_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReceiptDetailResponse:
    """Retrieve full details and extracted fields for a receipt."""
    receipt = ReceiptService(db).get_receipt(receipt_id=receipt_id, user_id=current_user.id)
    return _to_detail(receipt)


@router.get("/{receipt_id}/file")
def get_receipt_file(
    receipt_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    """Securely stream the original uploaded receipt file."""
    receipt = ReceiptService(db).get_receipt(receipt_id=receipt_id, user_id=current_user.id)
    file_path = StorageService.resolve_safe_path(receipt.stored_file_path, user_id=current_user.id)
    return FileResponse(
        path=file_path,
        media_type=receipt.mime_type,
        filename=receipt.original_filename,
    )


@router.patch("/{receipt_id}/review", response_model=ReceiptDetailResponse)
def review_receipt(
    receipt_id: int,
    payload: ReceiptReviewUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReceiptDetailResponse:
    """Save user-corrected extracted fields and update review status."""
    receipt = ReceiptService(db).review_receipt(
        receipt_id=receipt_id, user_id=current_user.id, payload=payload
    )
    return _to_detail(receipt)


@router.delete("/{receipt_id}", response_model=MessageResponse)
def delete_receipt(
    receipt_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Delete a receipt and its stored file."""
    ReceiptService(db).delete_receipt(receipt_id=receipt_id, user_id=current_user.id)
    return MessageResponse(message="Receipt deleted successfully.")
