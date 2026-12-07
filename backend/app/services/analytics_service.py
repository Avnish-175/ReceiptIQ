from datetime import date, timedelta
from decimal import Decimal
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, selectinload

from app.models.category import Category
from app.models.purchase import Purchase
from app.schemas.analytics import (
    AnalyticsOverviewResponse,
    CategorySpendingItem,
    CurrencySummary,
    MerchantSpendingItem,
    SpendingTrendPoint,
)
from app.schemas.purchase import PurchaseResponse


class AnalyticsService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_overview(
        self,
        *,
        user_id: int,
        date_from: date | None = None,
        date_to: date | None = None,
        granularity: str = "month",
        currency: str | None = None,
    ) -> AnalyticsOverviewResponse:
        base_filters = [Purchase.user_id == user_id]
        if date_from:
            base_filters.append(Purchase.purchase_date >= date_from)
        if date_to:
            base_filters.append(Purchase.purchase_date <= date_to)
        if currency:
            base_filters.append(Purchase.currency == currency.upper())

        # 1. Currency-grouped totals
        totals_rows = self.db.execute(
            select(
                Purchase.currency,
                func.coalesce(func.sum(Purchase.total), 0).label("total_spending"),
                func.count(Purchase.id).label("purchase_count"),
                func.coalesce(func.avg(Purchase.total), 0).label("average_amount"),
            )
            .where(*base_filters)
            .group_by(Purchase.currency)
            .order_by(Purchase.currency)
        ).all()

        today = date.today()
        curr_month_start = today.replace(day=1)
        prev_month_end = curr_month_start - timedelta(days=1)
        prev_month_start = prev_month_end.replace(day=1)

        month_filters_curr = [
            Purchase.user_id == user_id,
            Purchase.purchase_date >= curr_month_start,
            Purchase.purchase_date <= today,
        ]
        month_filters_prev = [
            Purchase.user_id == user_id,
            Purchase.purchase_date >= prev_month_start,
            Purchase.purchase_date <= prev_month_end,
        ]
        if currency:
            month_filters_curr.append(Purchase.currency == currency.upper())
            month_filters_prev.append(Purchase.currency == currency.upper())

        curr_month_map = {
            row.currency: Decimal(str(row.total)).quantize(Decimal("0.01"))
            for row in self.db.execute(
                select(Purchase.currency, func.coalesce(func.sum(Purchase.total), 0).label("total"))
                .where(*month_filters_curr)
                .group_by(Purchase.currency)
            ).all()
        }
        prev_month_map = {
            row.currency: Decimal(str(row.total)).quantize(Decimal("0.01"))
            for row in self.db.execute(
                select(Purchase.currency, func.coalesce(func.sum(Purchase.total), 0).label("total"))
                .where(*month_filters_prev)
                .group_by(Purchase.currency)
            ).all()
        }

        currency_summaries = [
            CurrencySummary(
                currency=row.currency,
                total_spending=Decimal(str(row.total_spending)).quantize(Decimal("0.01")),
                purchase_count=int(row.purchase_count),
                average_amount=Decimal(str(row.average_amount)).quantize(Decimal("0.01")),
                current_month_spending=curr_month_map.get(row.currency, Decimal("0.00")),
                previous_month_spending=prev_month_map.get(row.currency, Decimal("0.00")),
            )
            for row in totals_rows
        ]

        # 2. Spending over time (PostgreSQL date_trunc)
        trunc_unit = granularity if granularity in ("day", "week", "month") else "month"
        period_expr = func.date_trunc(trunc_unit, Purchase.purchase_date).label("period")
        trend_rows = self.db.execute(
            select(
                period_expr,
                Purchase.currency,
                func.coalesce(func.sum(Purchase.total), 0).label("total"),
                func.count(Purchase.id).label("count"),
            )
            .where(*base_filters)
            .group_by(period_expr, Purchase.currency)
            .order_by(period_expr.asc(), Purchase.currency.asc())
        ).all()

        spending_over_time = [
            SpendingTrendPoint(
                period=row.period.date().isoformat() if hasattr(row.period, "date") else str(row.period)[:10],
                currency=row.currency,
                total=Decimal(str(row.total)).quantize(Decimal("0.01")),
                count=int(row.count),
            )
            for row in trend_rows
        ]

        # 3. Category breakdown
        cat_rows = self.db.execute(
            select(
                Category.id.label("category_id"),
                func.coalesce(Category.name, "Uncategorized").label("category_name"),
                func.coalesce(Category.color, "#94a3b8").label("color"),
                Purchase.currency,
                func.coalesce(func.sum(Purchase.total), 0).label("total"),
                func.count(Purchase.id).label("count"),
            )
            .outerjoin(Category, Purchase.category_id == Category.id)
            .where(*base_filters)
            .group_by(Category.id, Category.name, Category.color, Purchase.currency)
            .order_by(desc("total"))
        ).all()

        category_breakdown = [
            CategorySpendingItem(
                category_id=row.category_id,
                category_name=row.category_name,
                color=row.color,
                currency=row.currency,
                total=Decimal(str(row.total)).quantize(Decimal("0.01")),
                count=int(row.count),
            )
            for row in cat_rows
        ]

        # 4. Merchant breakdown (Top 10)
        merchant_rows = self.db.execute(
            select(
                Purchase.merchant_name,
                Purchase.currency,
                func.coalesce(func.sum(Purchase.total), 0).label("total"),
                func.count(Purchase.id).label("count"),
            )
            .where(*base_filters)
            .group_by(Purchase.merchant_name, Purchase.currency)
            .order_by(desc("total"))
            .limit(10)
        ).all()

        merchant_breakdown = [
            MerchantSpendingItem(
                merchant_name=row.merchant_name,
                currency=row.currency,
                total=Decimal(str(row.total)).quantize(Decimal("0.01")),
                count=int(row.count),
            )
            for row in merchant_rows
        ]

        # 5. Recent purchases (Top 5)
        recent = list(
            self.db.scalars(
                select(Purchase)
                .options(selectinload(Purchase.category), selectinload(Purchase.items))
                .where(*base_filters)
                .order_by(Purchase.purchase_date.desc(), Purchase.id.desc())
                .limit(5)
            ).all()
        )

        return AnalyticsOverviewResponse(
            currency_summaries=currency_summaries,
            spending_over_time=spending_over_time,
            category_breakdown=category_breakdown,
            merchant_breakdown=merchant_breakdown,
            recent_purchases=[PurchaseResponse.model_validate(p) for p in recent],
        )
