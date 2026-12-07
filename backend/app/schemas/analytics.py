from datetime import date
from decimal import Decimal
from pydantic import BaseModel
from app.schemas.purchase import PurchaseResponse


class CurrencySummary(BaseModel):
    currency: str
    total_spending: Decimal
    purchase_count: int
    average_amount: Decimal
    current_month_spending: Decimal
    previous_month_spending: Decimal


class SpendingTrendPoint(BaseModel):
    period: str
    currency: str
    total: Decimal
    count: int


class CategorySpendingItem(BaseModel):
    category_id: int | None
    category_name: str
    color: str
    currency: str
    total: Decimal
    count: int


class MerchantSpendingItem(BaseModel):
    merchant_name: str
    currency: str
    total: Decimal
    count: int


class AnalyticsOverviewResponse(BaseModel):
    currency_summaries: list[CurrencySummary]
    spending_over_time: list[SpendingTrendPoint]
    category_breakdown: list[CategorySpendingItem]
    merchant_breakdown: list[MerchantSpendingItem]
    recent_purchases: list[PurchaseResponse]
