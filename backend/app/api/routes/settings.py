from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.models.user_settings import UserSettings
from app.schemas.settings import UserSettingsResponse, UserSettingsUpdateRequest

router = APIRouter(prefix="/settings", tags=["Settings"])


def _get_or_create_settings(db: Session, user_id: int) -> UserSettings:
    settings = db.scalar(select(UserSettings).where(UserSettings.user_id == user_id))
    if not settings:
        settings = UserSettings(user_id=user_id, currency="INR")
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


@router.get("", response_model=UserSettingsResponse)
def get_settings_endpoint(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserSettingsResponse:
    """Get the authenticated user's preferences."""
    settings = _get_or_create_settings(db, current_user.id)
    return UserSettingsResponse.model_validate(settings)


@router.patch("", response_model=UserSettingsResponse)
def update_settings_endpoint(
    payload: UserSettingsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserSettingsResponse:
    """Update the authenticated user's preferences without altering historical purchases."""
    settings = _get_or_create_settings(db, current_user.id)
    if payload.currency is not None:
        settings.currency = payload.currency.strip().upper()
    if payload.notification_preferences is not None:
        settings.notification_preferences = payload.notification_preferences
    db.commit()
    db.refresh(settings)
    return UserSettingsResponse.model_validate(settings)
