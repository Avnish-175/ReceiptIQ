from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.routes import (
    analytics,
    auth,
    categories,
    intelligence,
    purchases,
    receipts,
    reminders,
    return_policies,
    search,
    settings,
    warranties,
)
from app.db.session import get_db
from app.schemas.common import HealthResponse

api_router = APIRouter()


@api_router.get("/health", response_model=HealthResponse, tags=["Health"])
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """Verify API and PostgreSQL database connectivity."""
    db_status = "connected"
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_status = "disconnected"
    return HealthResponse(status="ok", service="ReceiptIQ API", database=db_status)


api_router.include_router(auth.router)
api_router.include_router(receipts.router)
api_router.include_router(purchases.router)
api_router.include_router(categories.router)
api_router.include_router(analytics.router)
api_router.include_router(intelligence.router)
api_router.include_router(settings.router)
api_router.include_router(warranties.router)
api_router.include_router(return_policies.router)
api_router.include_router(reminders.router)
api_router.include_router(search.router)
