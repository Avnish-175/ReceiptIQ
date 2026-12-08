import calendar
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from statistics import median


MIN_PURCHASES_FOR_AMOUNT_ANOMALY = 5
MIN_CATEGORY_HISTORY_MONTHS = 2
MIN_CATEGORY_TRANSACTIONS = 4
MIN_MERCHANT_HISTORY = 3

MODIFIED_Z_THRESHOLD = Decimal("3.5")
MERCHANT_MODIFIED_Z_THRESHOLD = Decimal("3.0")
ZERO_MAD_FALLBACK_RATIO = Decimal("2.5")
CATEGORY_SPIKE_RATIO_THRESHOLD = Decimal("1.75")
MAD_CONSISTENCY_CONSTANT = Decimal("0.6745")


def _q2(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _median_decimal(values: list[Decimal]) -> Decimal:
    if not values:
        return Decimal("0.00")
    sorted_vals = sorted(values)
    return _q2(Decimal(str(median(sorted_vals))))


def _mad_decimal(values: list[Decimal], med: Decimal) -> Decimal:
    if not values:
        return Decimal("0.00")
    abs_devs = [abs(v - med) for v in values]
    return _q2(Decimal(str(median(abs_devs))))


def _severity_from_ratio(ratio: Decimal) -> str:
    if ratio >= Decimal("3.5"):
        return "high"
    if ratio >= Decimal("2.25"):
        return "medium"
    return "low"


@dataclass(frozen=True)
class PurchaseSample:
    id: int
    merchant_name: str
    purchase_date: date
    total: Decimal
    currency: str
    category_id: int | None
    category_name: str | None


@dataclass(frozen=True)
class DetectedAnomaly:
    anomaly_type: str
    severity: str
    currency: str
    purchase_id: int | None
    category_id: int | None
    category_name: str | None
    merchant_name: str | None
    observed_amount: Decimal
    baseline_amount: Decimal
    deviation_ratio: Decimal
    purchase_date: date | None
    explanation: str


class SpendingAnomalyDetector:
    """Deterministic, CPU-only statistical anomaly detector using Median and MAD.

    Detected anomalies indicate unusual spending patterns relative to the user's
    own transaction history and do not constitute proof of fraud.
    """

    @staticmethod
    def detect(samples: list[PurchaseSample], reference_date: date | None = None) -> list[DetectedAnomaly]:
        if not samples:
            return []

        today = reference_date or date.today()
        anomalies: list[DetectedAnomaly] = []
        seen_keys: set[tuple] = set()

        by_currency: dict[str, list[PurchaseSample]] = {}
        for s in samples:
            by_currency.setdefault(s.currency.upper(), []).append(s)

        for currency, group in by_currency.items():
            # A. Unusually high individual purchases (Median + MAD)
            if len(group) >= MIN_PURCHASES_FOR_AMOUNT_ANOMALY:
                amounts = [s.total for s in group]
                med = _median_decimal(amounts)
                mad = _mad_decimal(amounts, med)

                for s in group:
                    if s.total <= med or s.total <= Decimal("0.00"):
                        continue
                    is_flagged = False
                    if mad > Decimal("0.00"):
                        mod_z = (MAD_CONSISTENCY_CONSTANT * (s.total - med)) / mad
                        is_flagged = mod_z >= MODIFIED_Z_THRESHOLD
                    elif med > Decimal("0.00"):
                        is_flagged = (s.total / med) >= ZERO_MAD_FALLBACK_RATIO

                    if is_flagged:
                        ratio = _q2(s.total / med) if med > Decimal("0.00") else Decimal("0.00")
                        key = ("high_purchase", s.id, None, None, currency)
                        if key not in seen_keys:
                            seen_keys.add(key)
                            anomalies.append(
                                DetectedAnomaly(
                                    anomaly_type="high_purchase",
                                    severity=_severity_from_ratio(ratio),
                                    currency=currency,
                                    purchase_id=s.id,
                                    category_id=s.category_id,
                                    category_name=s.category_name,
                                    merchant_name=s.merchant_name,
                                    observed_amount=_q2(s.total),
                                    baseline_amount=med,
                                    deviation_ratio=ratio,
                                    purchase_date=s.purchase_date,
                                    explanation=(
                                        f"Unusually high purchase of {currency} {_q2(s.total)} at "
                                        f"{s.merchant_name} compared to your median purchase of "
                                        f"{currency} {med} ({ratio}x baseline). This reflects an "
                                        f"unusual spending pattern, not proof of fraud."
                                    ),
                                )
                            )

            # B. Unusual category spending (current month vs prior monthly average)
            curr_ym = (today.year, today.month)
            cat_buckets: dict[tuple[int | None, str], list[PurchaseSample]] = {}
            for s in group:
                cat_key = (s.category_id, s.category_name or "Uncategorized")
                cat_buckets.setdefault(cat_key, []).append(s)

            for (cat_id, cat_name), cat_samples in cat_buckets.items():
                if len(cat_samples) < MIN_CATEGORY_TRANSACTIONS:
                    continue
                curr_total = sum(
                    (s.total for s in cat_samples if (s.purchase_date.year, s.purchase_date.month) == curr_ym),
                    Decimal("0.00"),
                )
                if curr_total <= Decimal("0.00"):
                    continue

                prior_monthly_prorated: dict[tuple[int, int], Decimal] = {}
                for s in cat_samples:
                    ym = (s.purchase_date.year, s.purchase_date.month)
                    if ym != curr_ym:
                        prior_monthly_prorated[ym] = (
                            prior_monthly_prorated.get(ym, Decimal("0.00")) + s.total
                        )

                if len(prior_monthly_prorated) < MIN_CATEGORY_HISTORY_MONTHS:
                    continue

                days_in_curr_month = calendar.monthrange(today.year, today.month)[1]
                elapsed_fraction = Decimal(today.day) / Decimal(days_in_curr_month)

                normalized_prior_totals: list[Decimal] = []
                for (py, pm), full_total in prior_monthly_prorated.items():
                    days_in_prior = calendar.monthrange(py, pm)[1]
                    daily_rate = full_total / Decimal(days_in_prior)
                    normalized_prior_totals.append(
                        _q2(daily_rate * Decimal(today.day))
                    )

                baseline_elapsed = _median_decimal(normalized_prior_totals)
                if baseline_elapsed <= Decimal("0.00"):
                    continue

                ratio = _q2(curr_total / baseline_elapsed)
                if ratio >= CATEGORY_SPIKE_RATIO_THRESHOLD:
                    key = ("unusual_category_spending", None, cat_id, cat_name, currency)
                    if key not in seen_keys:
                        seen_keys.add(key)
                        anomalies.append(
                            DetectedAnomaly(
                                anomaly_type="unusual_category_spending",
                                severity=_severity_from_ratio(ratio),
                                currency=currency,
                                purchase_id=None,
                                category_id=cat_id,
                                category_name=cat_name,
                                merchant_name=None,
                                observed_amount=_q2(curr_total),
                                baseline_amount=baseline_elapsed,
                                deviation_ratio=ratio,
                                purchase_date=today,
                                explanation=(
                                    f"Month-to-date spending in {cat_name} (days 1–{today.day}: "
                                    f"{currency} {_q2(curr_total)}) is {ratio}x your prorated historical "
                                    f"pace ({currency} {baseline_elapsed} over {today.day} days, "
                                    f"{int((elapsed_fraction * 100).quantize(Decimal('1')))}% of month elapsed)."
                                ),
                            )
                        )

            # C. Unusual merchant spending
            merchant_buckets: dict[str, list[PurchaseSample]] = {}
            for s in group:
                merchant_buckets.setdefault(s.merchant_name.strip().lower(), []).append(s)

            for _, m_samples in merchant_buckets.items():
                if len(m_samples) < MIN_MERCHANT_HISTORY:
                    continue
                m_amounts = [s.total for s in m_samples]
                m_med = _median_decimal(m_amounts)
                m_mad = _mad_decimal(m_amounts, m_med)

                for s in m_samples:
                    if s.total <= m_med or s.total <= Decimal("0.00"):
                        continue
                    is_flagged = False
                    if m_mad > Decimal("0.00"):
                        mod_z = (MAD_CONSISTENCY_CONSTANT * (s.total - m_med)) / m_mad
                        is_flagged = mod_z >= MERCHANT_MODIFIED_Z_THRESHOLD
                    elif m_med > Decimal("0.00"):
                        is_flagged = (s.total / m_med) >= ZERO_MAD_FALLBACK_RATIO

                    if is_flagged:
                        ratio = _q2(s.total / m_med) if m_med > Decimal("0.00") else Decimal("0.00")
                        key = ("unusual_merchant_spending", s.id, None, s.merchant_name, currency)
                        if key not in seen_keys:
                            seen_keys.add(key)
                            anomalies.append(
                                DetectedAnomaly(
                                    anomaly_type="unusual_merchant_spending",
                                    severity=_severity_from_ratio(ratio),
                                    currency=currency,
                                    purchase_id=s.id,
                                    category_id=s.category_id,
                                    category_name=s.category_name,
                                    merchant_name=s.merchant_name,
                                    observed_amount=_q2(s.total),
                                    baseline_amount=m_med,
                                    deviation_ratio=ratio,
                                    purchase_date=s.purchase_date,
                                    explanation=(
                                        f"Purchase of {currency} {_q2(s.total)} at {s.merchant_name} is "
                                        f"{ratio}x your typical median spend ({currency} {m_med}) at this merchant."
                                    ),
                                )
                            )

        severity_rank = {"high": 3, "medium": 2, "low": 1}
        anomalies.sort(
            key=lambda a: (severity_rank.get(a.severity, 0), a.deviation_ratio),
            reverse=True,
        )
        return anomalies
