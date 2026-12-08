from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.reminder import (
    ReminderCompletionRequest,
    ReminderCreateRequest,
    ReminderListResponse,
    ReminderResponse,
    ReminderUpdateRequest,
)
from app.services.reminder_service import ReminderService, serialize_reminder

router = APIRouter(prefix="/reminders", tags=["Reminders"])


@router.post("", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
def create_reminder(
    payload: ReminderCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReminderResponse:
    """Create a manual reminder."""
    reminder = ReminderService(db).create_reminder(user_id=current_user.id, payload=payload)
    return serialize_reminder(reminder)


@router.get("", response_model=ReminderListResponse)
def list_reminders(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: str = Query(
        default="all", alias="status", pattern="^(all|pending|completed|overdue|upcoming)$"
    ),
    sort_order: str = Query(default="asc", pattern="^(asc|desc)$"),
    purchase_id: int | None = Query(default=None),
    warranty_id: int | None = Query(default=None),
    return_policy_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReminderListResponse:
    """List reminders with status filtering, date sorting, and pagination."""
    items, total = ReminderService(db).list_reminders(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
        sort_order=sort_order,
        purchase_id=purchase_id,
        warranty_id=warranty_id,
        return_policy_id=return_policy_id,
    )
    return ReminderListResponse(
        items=[serialize_reminder(r) for r in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{reminder_id}", response_model=ReminderResponse)
def get_reminder(
    reminder_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReminderResponse:
    """Retrieve a single reminder."""
    reminder = ReminderService(db).get_reminder(reminder_id=reminder_id, user_id=current_user.id)
    return serialize_reminder(reminder)


@router.patch("/{reminder_id}", response_model=ReminderResponse)
def update_reminder(
    reminder_id: int,
    payload: ReminderUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReminderResponse:
    """Update a reminder."""
    reminder = ReminderService(db).update_reminder(
        reminder_id=reminder_id, user_id=current_user.id, payload=payload
    )
    return serialize_reminder(reminder)


@router.patch("/{reminder_id}/complete", response_model=ReminderResponse)
def set_reminder_completion(
    reminder_id: int,
    payload: ReminderCompletionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReminderResponse:
    """Mark a reminder complete or incomplete."""
    reminder = ReminderService(db).set_completion(
        reminder_id=reminder_id, user_id=current_user.id, is_completed=payload.is_completed
    )
    return serialize_reminder(reminder)


@router.delete("/{reminder_id}", response_model=MessageResponse)
def delete_reminder(
    reminder_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Delete a reminder."""
    ReminderService(db).delete_reminder(reminder_id=reminder_id, user_id=current_user.id)
    return MessageResponse(message="Reminder deleted successfully.")
