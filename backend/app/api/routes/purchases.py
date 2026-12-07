from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.purchase import (
    PurchaseConvertRequest,
    PurchaseCreateRequest,
    PurchaseListResponse,
    PurchaseResponse,
    PurchaseUpdateRequest,
)
from app.services.purchase_service import PurchaseService

router = APIRouter(prefix="/purchases", tags=["Purchases"])


@router.post("", response_model=PurchaseResponse, status_code=status.HTTP_201_CREATED)
def create_purchase(
    payload: PurchaseCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PurchaseResponse:
    """Create a manual purchase record."""
    purchase = PurchaseService(db).create_purchase(user_id=current_user.id, payload=payload)
    return PurchaseResponse.model_validate(purchase)


@router.post("/from-receipt/{receipt_id}", response_model=PurchaseResponse, status_code=status.HTTP_201_CREATED)
def convert_receipt_to_purchase(
    receipt_id: int,
    payload: PurchaseConvertRequest = PurchaseConvertRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PurchaseResponse:
    """Convert a reviewed receipt into a purchase."""
    purchase = PurchaseService(db).convert_from_receipt(
        receipt_id=receipt_id, user_id=current_user.id, payload=payload
    )
    return PurchaseResponse.model_validate(purchase)


@router.get("", response_model=PurchaseListResponse)
def list_purchases(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    merchant: str | None = Query(default=None),
    category_id: int | None = Query(default=None),
    payment_method: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str = Query(default="purchase_date", pattern="^(purchase_date|total)$"),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PurchaseListResponse:
    """List purchases with pagination, search, filtering, and sorting."""
    if date_from and date_to and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="date_from cannot be later than date_to.",
        )
    items, total = PurchaseService(db).list_purchases(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        search=search,
        merchant=merchant,
        category_id=category_id,
        payment_method=payment_method,
        date_from=date_from,
        date_to=date_to,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    return PurchaseListResponse(
        items=[PurchaseResponse.model_validate(p) for p in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{purchase_id}", response_model=PurchaseResponse)
def get_purchase(
    purchase_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PurchaseResponse:
    """Retrieve a single purchase."""
    purchase = PurchaseService(db).get_purchase(purchase_id=purchase_id, user_id=current_user.id)
    return PurchaseResponse.model_validate(purchase)


@router.patch("/{purchase_id}", response_model=PurchaseResponse)
def update_purchase(
    purchase_id: int,
    payload: PurchaseUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PurchaseResponse:
    """Update a purchase record."""
    purchase = PurchaseService(db).update_purchase(
        purchase_id=purchase_id, user_id=current_user.id, payload=payload
    )
    return PurchaseResponse.model_validate(purchase)


@router.delete("/{purchase_id}", response_model=MessageResponse)
def delete_purchase(
    purchase_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Delete a purchase while preserving any linked receipt."""
    PurchaseService(db).delete_purchase(purchase_id=purchase_id, user_id=current_user.id)
    return MessageResponse(message="Purchase deleted successfully.")
