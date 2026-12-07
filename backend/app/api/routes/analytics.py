from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.analytics import AnalyticsOverviewResponse
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverviewResponse)
def get_analytics_overview(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    granularity: str = Query(default="month", pattern="^(day|week|month)$"),
    currency: str | None = Query(default=None, max_length=10),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyticsOverviewResponse:
    """Return real PostgreSQL-aggregated spending analytics for the authenticated user."""
    if date_from and date_to and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="date_from cannot be later than date_to.",
        )
    return AnalyticsService(db).get_overview(
        user_id=current_user.id,
        date_from=date_from,
        date_to=date_to,
        granularity=granularity,
        currency=currency,
    )


@router.get("/summary", response_model=AnalyticsOverviewResponse)
def get_analytics_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyticsOverviewResponse:
    """Backward-compatible summary alias returning real analytics overview."""
    return AnalyticsService(db).get_overview(user_id=current_user.id)
