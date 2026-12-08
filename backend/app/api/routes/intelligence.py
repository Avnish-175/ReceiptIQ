from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.intelligence import (
    AnomaliesResponse,
    InsightsResponse,
    IntelligenceOverviewResponse,
)
from app.services.intelligence_service import IntelligenceService

router = APIRouter(prefix="/intelligence", tags=["Intelligence"])


@router.get("/overview", response_model=IntelligenceOverviewResponse)
def get_intelligence_overview(
    currency: str | None = Query(default=None, max_length=10),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IntelligenceOverviewResponse:
    """Return combined CPU-only spending insights and statistical anomalies."""
    return IntelligenceService(db).get_overview(user_id=current_user.id, currency=currency)


@router.get("/anomalies", response_model=AnomaliesResponse)
def get_spending_anomalies(
    currency: str | None = Query(default=None, max_length=10),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnomaliesResponse:
    """Detect unusual spending patterns using Median/MAD statistics."""
    return IntelligenceService(db).get_anomalies(user_id=current_user.id, currency=currency)


@router.get("/insights", response_model=InsightsResponse)
def get_spending_insights(
    currency: str | None = Query(default=None, max_length=10),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InsightsResponse:
    """Return evidence-backed spending insights, changes, and recurring patterns."""
    return IntelligenceService(db).get_insights(user_id=current_user.id, currency=currency)
