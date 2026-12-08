from datetime import date
from decimal import Decimal
from pydantic import BaseModel, Field

from app.schemas.analytics import (
    CategorySpendingItem,
    CurrencySummary,
    MerchantSpendingItem,
)
from app.schemas.purchase import PurchaseResponse


class AnomalyItem(BaseModel):
    anomaly_type: str
    severity: str
    currency: str
    purchase_id: int | None = None
    category_id: int | None = None
    category_name: str | None = None
    merchant_name: str | None = None
    observed_amount: Decimal
    baseline_amount: Decimal
    deviation_ratio: Decimal
    purchase_date: date | None = None
    explanation: str


class AnomaliesResponse(BaseModel):
    anomalies: list[AnomalyItem]
    total: int
    has_sufficient_data: bool
    insufficient_data_reason: str | None = None
    disclaimer: str = (
        "Detected anomalies reflect statistical deviations from your historical spending "
        "patterns and do not constitute proof of fraud."
    )


class InsightItem(BaseModel):
    insight_type: str
    currency: str
    title: str
    summary: str
    metrics: dict[str, str | int | float | None] = Field(default_factory=dict)


class MonthChangeItem(BaseModel):
    currency: str
    current_month_total: Decimal
    previous_month_total: Decimal
    change_amount: Decimal
    change_percent: Decimal | None = None
    comparison_note: str


class CategoryChangeItem(BaseModel):
    category_id: int | None = None
    category_name: str
    color: str
    currency: str
    current_month_total: Decimal
    previous_month_total: Decimal
    change_amount: Decimal
    change_percent: Decimal | None = None


class MerchantChangeItem(BaseModel):
    merchant_name: str
    currency: str
    current_month_total: Decimal
    previous_month_total: Decimal
    change_amount: Decimal
    change_percent: Decimal | None = None


class RecurringPatternItem(BaseModel):
    merchant_name: str
    currency: str
    occurrence_count: int
    average_amount: Decimal
    average_interval_days: int
    last_purchase_date: date


class InsightsResponse(BaseModel):
    insights: list[InsightItem]
    month_changes: list[MonthChangeItem]
    top_categories: list[CategorySpendingItem]
    top_merchants: list[MerchantSpendingItem]
    category_changes: list[CategoryChangeItem]
    merchant_changes: list[MerchantChangeItem]
    recurring_patterns: list[RecurringPatternItem]
    highest_transactions: list[PurchaseResponse]
    has_sufficient_data: bool
    insufficient_data_reason: str | None = None


class IntelligenceOverviewResponse(BaseModel):
    currency_summaries: list[CurrencySummary]
    insights: list[InsightItem]
    anomalies: list[AnomalyItem]
    month_changes: list[MonthChangeItem]
    top_categories: list[CategorySpendingItem]
    top_merchants: list[MerchantSpendingItem]
    category_changes: list[CategoryChangeItem]
    merchant_changes: list[MerchantChangeItem]
    recurring_patterns: list[RecurringPatternItem]
    highest_transactions: list[PurchaseResponse]
    has_sufficient_data: bool
    insufficient_data_reason: str | None = None
    disclaimer: str = (
        "Detected anomalies reflect statistical deviations from your historical spending "
        "patterns and do not constitute proof of fraud."
    )
