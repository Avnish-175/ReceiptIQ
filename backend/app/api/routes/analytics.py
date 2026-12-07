from fastapi import APIRouter, Depends
from app.core.dependencies import get_current_user
from app.models.user import User

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/summary")
def get_analytics_summary(current_user: User = Depends(get_current_user)) -> dict:
    """Return spending analytics summary for the authenticated user (Phase 2 implementation)."""
    return {"total_spending": 0, "purchase_count": 0, "user_id": current_user.id}
