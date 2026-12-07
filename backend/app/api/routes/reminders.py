from fastapi import APIRouter, Depends
from app.core.dependencies import get_current_user
from app.models.user import User

router = APIRouter(prefix="/reminders", tags=["Reminders"])


@router.get("")
def list_reminders(current_user: User = Depends(get_current_user)) -> dict:
    """List reminders for the authenticated user (Phase 2 implementation)."""
    return {"items": [], "total": 0, "user_id": current_user.id}
