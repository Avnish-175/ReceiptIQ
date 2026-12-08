from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.warranty import (
    WarrantyCreateRequest,
    WarrantyListResponse,
    WarrantyResponse,
    WarrantyUpdateRequest,
)
from app.services.warranty_service import WarrantyService, serialize_warranty

router = APIRouter(prefix="/warranties", tags=["Warranties"])


@router.post("", response_model=WarrantyResponse, status_code=status.HTTP_201_CREATED)
def create_warranty(
    payload: WarrantyCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WarrantyResponse:
    """Create a warranty linked to an authenticated user's purchase."""
    warranty = WarrantyService(db).create_warranty(user_id=current_user.id, payload=payload)
    return serialize_warranty(warranty)


@router.get("", response_model=WarrantyListResponse)
def list_warranties(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: str = Query(
        default="all", alias="status", pattern="^(all|active|expiring_soon|expired)$"
    ),
    search: str | None = Query(default=None),
    purchase_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WarrantyListResponse:
    """List warranties with pagination, status filtering, and merchant/item search."""
    items, total = WarrantyService(db).list_warranties(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
        search=search,
        purchase_id=purchase_id,
    )
    return WarrantyListResponse(
        items=[serialize_warranty(w) for w in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{warranty_id}", response_model=WarrantyResponse)
def get_warranty(
    warranty_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WarrantyResponse:
    """Retrieve a single warranty."""
    warranty = WarrantyService(db).get_warranty(warranty_id=warranty_id, user_id=current_user.id)
    return serialize_warranty(warranty)


@router.patch("/{warranty_id}", response_model=WarrantyResponse)
def update_warranty(
    warranty_id: int,
    payload: WarrantyUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WarrantyResponse:
    """Update a warranty and synchronize automatic expiry reminders."""
    warranty = WarrantyService(db).update_warranty(
        warranty_id=warranty_id, user_id=current_user.id, payload=payload
    )
    return serialize_warranty(warranty)


@router.delete("/{warranty_id}", response_model=MessageResponse)
def delete_warranty(
    warranty_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Delete a warranty and its auto-generated reminders."""
    WarrantyService(db).delete_warranty(warranty_id=warranty_id, user_id=current_user.id)
    return MessageResponse(message="Warranty deleted successfully.")
