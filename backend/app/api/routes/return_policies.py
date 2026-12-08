from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.warranty import (
    ReturnPolicyCreateRequest,
    ReturnPolicyListResponse,
    ReturnPolicyResponse,
    ReturnPolicyUpdateRequest,
)
from app.services.return_policy_service import ReturnPolicyService, serialize_return_policy

router = APIRouter(prefix="/return-policies", tags=["Return Policies"])


@router.post("", response_model=ReturnPolicyResponse, status_code=status.HTTP_201_CREATED)
def create_return_policy(
    payload: ReturnPolicyCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReturnPolicyResponse:
    """Create a return policy linked to an authenticated user's purchase."""
    policy = ReturnPolicyService(db).create_policy(user_id=current_user.id, payload=payload)
    return serialize_return_policy(policy)


@router.get("", response_model=ReturnPolicyListResponse)
def list_return_policies(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: str = Query(
        default="all", alias="status", pattern="^(all|upcoming|expired)$"
    ),
    search: str | None = Query(default=None),
    purchase_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReturnPolicyListResponse:
    """List return policies with pagination, deadline filtering, and search."""
    items, total = ReturnPolicyService(db).list_policies(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
        search=search,
        purchase_id=purchase_id,
    )
    return ReturnPolicyListResponse(
        items=[serialize_return_policy(p) for p in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{policy_id}", response_model=ReturnPolicyResponse)
def get_return_policy(
    policy_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReturnPolicyResponse:
    """Retrieve a single return policy."""
    policy = ReturnPolicyService(db).get_policy(policy_id=policy_id, user_id=current_user.id)
    return serialize_return_policy(policy)


@router.patch("/{policy_id}", response_model=ReturnPolicyResponse)
def update_return_policy(
    policy_id: int,
    payload: ReturnPolicyUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReturnPolicyResponse:
    """Update a return policy and synchronize automatic deadline reminders."""
    policy = ReturnPolicyService(db).update_policy(
        policy_id=policy_id, user_id=current_user.id, payload=payload
    )
    return serialize_return_policy(policy)


@router.delete("/{policy_id}", response_model=MessageResponse)
def delete_return_policy(
    policy_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Delete a return policy and its auto-generated reminders."""
    ReturnPolicyService(db).delete_policy(policy_id=policy_id, user_id=current_user.id)
    return MessageResponse(message="Return policy deleted successfully.")
