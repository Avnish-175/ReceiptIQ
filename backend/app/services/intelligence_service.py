from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from sqlalchemy import case, desc, func, select
from sqlalchemy.orm import Session, selectinload

from app.ai.anomaly_detection import PurchaseSample, SpendingAnomalyDetector
from app.models.category import Category
from app.models.purchase import Purchase
from app.schemas.intelligence import (
    AnomaliesResponse,
    AnomalyItem,
    CategoryChangeItem,
    InsightItem,
    InsightsResponse,
    IntelligenceOverviewResponse,
    MerchantChangeItem,
    MonthChangeItem,
    RecurringPatternItem,
)
from app.schemas.purchase import PurchaseResponse
from app.services.analytics_service import AnalyticsService

MAX_ANALYSIS_LOOKBACK_DAYS = 365
MAX_ANALYSIS_ROWS = 1000
MIN_PURCHASES_FOR_INSIGHTS = 3


def _q2(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _pct_change(curr: Decimal, prev: Decimal) -> Decimal | None:
    if prev <= Decimal("0.00"):
        return None
    return _q2(((curr - prev) / prev) * Decimal("100"))


class IntelligenceService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.analytics = AnalyticsService(db)

    def _load_recent_purchases(
        self, *, user_id: int, currency: str | None = None
    ) -> list[Purchase]:
        cutoff = date.today() - timedelta(days=MAX_ANALYSIS_LOOKBACK_DAYS)
        filters = [Purchase.user_id == user_id, Purchase.purchase_date >= cutoff]
        if currency:
            filters.append(Purchase.currency == currency.upper())

        return list(
            self.db.scalars(
                select(Purchase)
                .options(selectinload(Purchase.category), selectinload(Purchase.items))
                .where(*filters)
                .order_by(Purchase.purchase_date.desc(), Purchase.id.desc())
                .limit(MAX_ANALYSIS_ROWS)
            ).all()
        )

    def get_anomalies(
        self, *, user_id: int, currency: str | None = None
    ) -> AnomaliesResponse:
        purchases = self._load_recent_purchases(user_id=user_id, currency=currency)
        if len(purchases) < 5:
            return AnomaliesResponse(
                anomalies=[],
                total=0,
                has_sufficient_data=False,
                insufficient_data_reason=(
                    "At least 5 purchases in the same currency are required to compute "
                    "reliable spending baselines."
                ),
            )

        samples = [
            PurchaseSample(
                id=p.id,
                merchant_name=p.merchant_name,
                purchase_date=p.purchase_date,
                total=Decimal(str(p.total)),
                currency=p.currency,
                category_id=p.category_id,
                category_name=p.category.name if p.category else None,
            )
            for p in purchases
        ]
        detected = SpendingAnomalyDetector.detect(samples)
        items = [
            AnomalyItem(
                anomaly_type=a.anomaly_type,
                severity=a.severity,
                currency=a.currency,
                purchase_id=a.purchase_id,
                category_id=a.category_id,
                category_name=a.category_name,
                merchant_name=a.merchant_name,
                observed_amount=a.observed_amount,
                baseline_amount=a.baseline_amount,
                deviation_ratio=a.deviation_ratio,
                purchase_date=a.purchase_date,
                explanation=a.explanation,
            )
            for a in detected
        ]
        return AnomaliesResponse(
            anomalies=items,
            total=len(items),
            has_sufficient_data=True,
        )

    def _compute_category_changes(
        self,
        *,
        user_id: int,
        curr_start: date,
        today: date,
        prev_start: date,
        prev_end: date,
        currency: str | None = None,
    ) -> list[CategoryChangeItem]:
        filters = [
            Purchase.user_id == user_id,
            Purchase.purchase_date >= prev_start,
            Purchase.purchase_date <= today,
        ]
        if currency:
            filters.append(Purchase.currency == currency.upper())

        curr_expr = func.coalesce(
            func.sum(case((Purchase.purchase_date >= curr_start, Purchase.total), else_=0)),
            0,
        ).label("curr_total")
        prev_expr = func.coalesce(
            func.sum(
                case(
                    (
                        (Purchase.purchase_date >= prev_start)
                        & (Purchase.purchase_date <= prev_end),
                        Purchase.total,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("prev_total")

        rows = self.db.execute(
            select(
                Category.id.label("category_id"),
                func.coalesce(Category.name, "Uncategorized").label("category_name"),
                func.coalesce(Category.color, "#94a3b8").label("color"),
                Purchase.currency,
                curr_expr,
                prev_expr,
            )
            .outerjoin(Category, Purchase.category_id == Category.id)
            .where(*filters)
            .group_by(Category.id, Category.name, Category.color, Purchase.currency)
            .order_by(desc(curr_expr))
            .limit(15)
        ).all()

        items: list[CategoryChangeItem] = []
        for row in rows:
            curr_val = _q2(Decimal(str(row.curr_total)))
            prev_val = _q2(Decimal(str(row.prev_total)))
            items.append(
                CategoryChangeItem(
                    category_id=row.category_id,
                    category_name=row.category_name,
                    color=row.color,
                    currency=row.currency,
                    current_month_total=curr_val,
                    previous_month_total=prev_val,
                    change_amount=_q2(curr_val - prev_val),
                    change_percent=_pct_change(curr_val, prev_val),
                )
            )
        return items

    def _compute_merchant_changes(
        self,
        *,
        user_id: int,
        curr_start: date,
        today: date,
        prev_start: date,
        prev_end: date,
        currency: str | None = None,
    ) -> list[MerchantChangeItem]:
        filters = [
            Purchase.user_id == user_id,
            Purchase.purchase_date >= prev_start,
            Purchase.purchase_date <= today,
        ]
        if currency:
            filters.append(Purchase.currency == currency.upper())

        curr_expr = func.coalesce(
            func.sum(case((Purchase.purchase_date >= curr_start, Purchase.total), else_=0)),
            0,
        ).label("curr_total")
        prev_expr = func.coalesce(
            func.sum(
                case(
                    (
                        (Purchase.purchase_date >= prev_start)
                        & (Purchase.purchase_date <= prev_end),
                        Purchase.total,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("prev_total")

        rows = self.db.execute(
            select(
                Purchase.merchant_name,
                Purchase.currency,
                curr_expr,
                prev_expr,
            )
            .where(*filters)
            .group_by(Purchase.merchant_name, Purchase.currency)
            .order_by(desc(curr_expr))
            .limit(10)
        ).all()

        items: list[MerchantChangeItem] = []
        for row in rows:
            curr_val = _q2(Decimal(str(row.curr_total)))
            prev_val = _q2(Decimal(str(row.prev_total)))
            items.append(
                MerchantChangeItem(
                    merchant_name=row.merchant_name,
                    currency=row.currency,
                    current_month_total=curr_val,
                    previous_month_total=prev_val,
                    change_amount=_q2(curr_val - prev_val),
                    change_percent=_pct_change(curr_val, prev_val),
                )
            )
        return items

    @staticmethod
    def _detect_recurring_patterns(purchases: list[Purchase]) -> list[RecurringPatternItem]:
        buckets: dict[tuple[str, str], list[Purchase]] = {}
        for p in purchases:
            key = (p.merchant_name.strip().lower(), p.currency.upper())
            buckets.setdefault(key, []).append(p)

        patterns: list[RecurringPatternItem] = []
        for (_, currency), group in buckets.items():
            if len(group) < 3:
                continue
            ordered = sorted(group, key=lambda x: x.purchase_date)
            intervals = [
                (ordered[i].purchase_date - ordered[i - 1].purchase_date).days
                for i in range(1, len(ordered))
            ]
            positive_intervals = [d for d in intervals if d > 0]
            if len(positive_intervals) < 2:
                continue
            avg_interval = round(sum(positive_intervals) / len(positive_intervals))
            if 5 <= avg_interval <= 95:
                avg_amount = _q2(
                    sum((Decimal(str(x.total)) for x in ordered), Decimal("0.00"))
                    / Decimal(len(ordered))
                )
                patterns.append(
                    RecurringPatternItem(
                        merchant_name=ordered[-1].merchant_name,
                        currency=currency,
                        occurrence_count=len(ordered),
                        average_amount=avg_amount,
                        average_interval_days=avg_interval,
                        last_purchase_date=ordered[-1].purchase_date,
                    )
                )
        patterns.sort(key=lambda p: p.occurrence_count, reverse=True)
        return patterns[:10]

    def get_insights(
        self, *, user_id: int, currency: str | None = None
    ) -> InsightsResponse:
        overview = self.analytics.get_overview(user_id=user_id, currency=currency)
        purchases = self._load_recent_purchases(user_id=user_id, currency=currency)

        total_count = sum(c.purchase_count for c in overview.currency_summaries)
        if total_count < MIN_PURCHASES_FOR_INSIGHTS:
            return InsightsResponse(
                insights=[],
                month_changes=[],
                top_categories=overview.category_breakdown[:5],
                top_merchants=overview.merchant_breakdown[:5],
                category_changes=[],
                merchant_changes=[],
                recurring_patterns=[],
                highest_transactions=[],
                has_sufficient_data=False,
                insufficient_data_reason=(
                    "Record at least 3 purchases to generate spending insights and comparisons."
                ),
            )

        today = date.today()
        curr_start = today.replace(day=1)
        prev_end = curr_start - timedelta(days=1)
        prev_start = prev_end.replace(day=1)

        month_changes: list[MonthChangeItem] = []
        insights: list[InsightItem] = []

        for summary in overview.currency_summaries:
            cur = summary.currency
            curr_m = summary.current_month_spending
            prev_m = summary.previous_month_spending
            diff = _q2(curr_m - prev_m)
            pct = _pct_change(curr_m, prev_m)

            note = (
                f"Month-to-date ({curr_start.isoformat()} to {today.isoformat()}) "
                f"compared against full previous month ({prev_start.isoformat()} to {prev_end.isoformat()})."
            )
            month_changes.append(
                MonthChangeItem(
                    currency=cur,
                    current_month_total=curr_m,
                    previous_month_total=prev_m,
                    change_amount=diff,
                    change_percent=pct,
                    comparison_note=note,
                )
            )

            if prev_m > Decimal("0.00") and pct is not None:
                direction = "higher" if diff > 0 else "lower" if diff < 0 else "unchanged"
                insights.append(
                    InsightItem(
                        insight_type="month_over_month",
                        currency=cur,
                        title=f"Monthly Spending ({cur})",
                        summary=(
                            f"Month-to-date spending is {cur} {curr_m}, which is "
                            f"{abs(pct)}% {direction} than last month's {cur} {prev_m}."
                        ),
                        metrics={
                            "current_month": str(curr_m),
                            "previous_month": str(prev_m),
                            "change_percent": str(pct),
                        },
                    )
                )

            insights.append(
                InsightItem(
                    insight_type="average_transaction",
                    currency=cur,
                    title=f"Average Transaction ({cur})",
                    summary=(
                        f"Your average purchase across {summary.purchase_count} transactions "
                        f"is {cur} {summary.average_amount}."
                    ),
                    metrics={
                        "average_amount": str(summary.average_amount),
                        "purchase_count": summary.purchase_count,
                    },
                )
            )

        top_categories = overview.category_breakdown[:5]
        for cat in top_categories[:2]:
            insights.append(
                InsightItem(
                    insight_type="top_category",
                    currency=cat.currency,
                    title=f"Top Category: {cat.category_name}",
                    summary=(
                        f"{cat.category_name} accounts for {cat.currency} {cat.total} "
                        f"across {cat.count} purchase{'s' if cat.count != 1 else ''}."
                    ),
                    metrics={
                        "category_name": cat.category_name,
                        "total": str(cat.total),
                        "count": cat.count,
                    },
                )
            )

        top_merchants = overview.merchant_breakdown[:5]
        for m in top_merchants[:2]:
            insights.append(
                InsightItem(
                    insight_type="top_merchant",
                    currency=m.currency,
                    title=f"Top Merchant: {m.merchant_name}",
                    summary=(
                        f"You have spent {m.currency} {m.total} at {m.merchant_name} "
                        f"across {m.count} visit{'s' if m.count != 1 else ''}."
                    ),
                    metrics={
                        "merchant_name": m.merchant_name,
                        "total": str(m.total),
                        "count": m.count,
                    },
                )
            )

        category_changes = self._compute_category_changes(
            user_id=user_id,
            curr_start=curr_start,
            today=today,
            prev_start=prev_start,
            prev_end=prev_end,
            currency=currency,
        )
        for cc in category_changes:
            if cc.change_percent is not None and cc.change_percent >= Decimal("25.00"):
                insights.append(
                    InsightItem(
                        insight_type="category_change",
                        currency=cc.currency,
                        title=f"Category Increase: {cc.category_name}",
                        summary=(
                            f"{cc.category_name} spending is up {cc.change_percent}% "
                            f"({cc.currency} {cc.current_month_total} vs {cc.currency} {cc.previous_month_total} last month)."
                        ),
                        metrics={
                            "category_name": cc.category_name,
                            "current": str(cc.current_month_total),
                            "previous": str(cc.previous_month_total),
                            "change_percent": str(cc.change_percent),
                        },
                    )
                )

        merchant_changes = self._compute_merchant_changes(
            user_id=user_id,
            curr_start=curr_start,
            today=today,
            prev_start=prev_start,
            prev_end=prev_end,
            currency=currency,
        )

        recurring_patterns = self._detect_recurring_patterns(purchases)
        for rp in recurring_patterns[:2]:
            insights.append(
                InsightItem(
                    insight_type="recurring_pattern",
                    currency=rp.currency,
                    title=f"Recurring Spend: {rp.merchant_name}",
                    summary=(
                        f"Detected {rp.occurrence_count} purchases at {rp.merchant_name} "
                        f"roughly every {rp.average_interval_days} days (avg {rp.currency} {rp.average_amount})."
                    ),
                    metrics={
                        "merchant_name": rp.merchant_name,
                        "occurrence_count": rp.occurrence_count,
                        "average_interval_days": rp.average_interval_days,
                        "average_amount": str(rp.average_amount),
                    },
                )
            )

        highest_filters = [Purchase.user_id == user_id]
        if currency:
            highest_filters.append(Purchase.currency == currency.upper())
        highest = list(
            self.db.scalars(
                select(Purchase)
                .options(selectinload(Purchase.category), selectinload(Purchase.items))
                .where(*highest_filters)
                .order_by(Purchase.total.desc(), Purchase.purchase_date.desc())
                .limit(5)
            ).all()
        )

        return InsightsResponse(
            insights=insights,
            month_changes=month_changes,
            top_categories=top_categories,
            top_merchants=top_merchants,
            category_changes=category_changes,
            merchant_changes=merchant_changes,
            recurring_patterns=recurring_patterns,
            highest_transactions=[PurchaseResponse.model_validate(p) for p in highest],
            has_sufficient_data=True,
        )

    def get_overview(
        self, *, user_id: int, currency: str | None = None
    ) -> IntelligenceOverviewResponse:
        analytics_overview = self.analytics.get_overview(user_id=user_id, currency=currency)
        insights_resp = self.get_insights(user_id=user_id, currency=currency)
        anomalies_resp = self.get_anomalies(user_id=user_id, currency=currency)

        merged_insights = list(insights_resp.insights)
        for a in anomalies_resp.anomalies[:3]:
            merged_insights.append(
                InsightItem(
                    insight_type="unusual_increase",
                    currency=a.currency,
                    title=f"Unusual Spend ({a.severity.title()})",
                    summary=a.explanation,
                    metrics={
                        "observed_amount": str(a.observed_amount),
                        "baseline_amount": str(a.baseline_amount),
                        "deviation_ratio": str(a.deviation_ratio),
                    },
                )
            )

        return IntelligenceOverviewResponse(
            currency_summaries=analytics_overview.currency_summaries,
            insights=merged_insights,
            anomalies=anomalies_resp.anomalies,
            month_changes=insights_resp.month_changes,
            top_categories=insights_resp.top_categories,
            top_merchants=insights_resp.top_merchants,
            category_changes=insights_resp.category_changes,
            merchant_changes=insights_resp.merchant_changes,
            recurring_patterns=insights_resp.recurring_patterns,
            highest_transactions=insights_resp.highest_transactions,
            has_sufficient_data=insights_resp.has_sufficient_data,
            insufficient_data_reason=insights_resp.insufficient_data_reason,
        )
