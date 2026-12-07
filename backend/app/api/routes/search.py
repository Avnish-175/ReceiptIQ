from fastapi import APIRouter, Depends
from app.core.dependencies import get_current_user
from app.models.user import User

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("")
def search_purchases(q: str = "", current_user: User = Depends(get_current_user)) -> dict:
    """Search purchases and receipts for the authenticated user (Phase 2+ implementation)."""
    return {"query": q, "results": [], "user_id": current_user.id}
