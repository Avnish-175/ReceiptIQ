from datetime import date
from decimal import Decimal
from sqlalchemy import (
    Date,
    Integer,
    Numeric,
    String,
    Text,
    case,
    cast,
    desc,
    exists,
    func,
    literal,
    or_,
    select,
    union_all,
)
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.purchase import Purchase, PurchaseItem
from app.models.receipt import Receipt


class SearchRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def search(
        self,
        *,
        user_id: int,
        query: str,
        result_type: str = "all",
        date_from: date | None = None,
        date_to: date | None = None,
        min_amount: Decimal | None = None,
        max_amount: Decimal | None = None,
        currency: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[dict], int]:
        q_clean = query.strip()
        q_lower = q_clean.lower()
        term = f"%{q_clean}%" if q_clean else None
        prefix_term = f"{q_clean}%" if q_clean else None

        selects = []

        if result_type in ("all", "purchases"):
            p_filters = [Purchase.user_id == user_id]
            if date_from is not None:
                p_filters.append(Purchase.purchase_date >= date_from)
            if date_to is not None:
                p_filters.append(Purchase.purchase_date <= date_to)
            if min_amount is not None:
                p_filters.append(Purchase.total >= min_amount)
            if max_amount is not None:
                p_filters.append(Purchase.total <= max_amount)
            if currency:
                p_filters.append(Purchase.currency == currency.upper())

            item_match = (
                exists(
                    select(PurchaseItem.id).where(
                        PurchaseItem.purchase_id == Purchase.id,
                        PurchaseItem.item_name.ilike(term),
                    )
                )
                if term
                else literal(False)
            )

            if term:
                p_filters.append(
                    or_(
                        Purchase.merchant_name.ilike(term),
                        Purchase.notes.ilike(term),
                        Purchase.payment_method.ilike(term),
                        Category.name.ilike(term),
                        item_match,
                    )
                )

            p_score = (
                case(
                    (func.lower(Purchase.merchant_name) == q_lower, 100),
                    (Purchase.merchant_name.ilike(prefix_term), 80),
                    (Purchase.merchant_name.ilike(term), 70),
                    (Category.name.ilike(term), 55),
                    (item_match, 50),
                    (Purchase.payment_method.ilike(term), 35),
                    (Purchase.notes.ilike(term), 30),
                    else_=10,
                )
                if term
                else literal(10)
            )

            p_context = (
                case(
                    (Purchase.merchant_name.ilike(term), literal("Matched merchant")),
                    (Category.name.ilike(term), literal("Matched category")),
                    (item_match, literal("Matched line item")),
                    (Purchase.payment_method.ilike(term), literal("Matched payment method")),
                    (Purchase.notes.ilike(term), literal("Matched notes")),
                    else_=literal("Purchase record"),
                )
                if term
                else literal("Purchase record")
            )

            p_select = (
                select(
                    literal("purchase").cast(String(16)).label("result_type"),
                    Purchase.id.label("id"),
                    Purchase.merchant_name.cast(String(255)).label("title"),
                    Purchase.purchase_date.cast(Date).label("relevant_date"),
                    Purchase.total.cast(Numeric(12, 2)).label("amount"),
                    Purchase.currency.cast(String(10)).label("currency"),
                    p_context.cast(String(120)).label("match_context"),
                    Category.name.cast(String(80)).label("category_name"),
                    Category.color.cast(String(20)).label("category_color"),
                    literal(None).cast(String(40)).label("processing_status"),
                    literal(None).cast(String(40)).label("review_status"),
                    Purchase.id.cast(Integer).label("linked_purchase_id"),
                    p_score.cast(Integer).label("relevance_score"),
                )
                .outerjoin(Category, Purchase.category_id == Category.id)
                .where(*p_filters)
            )
            selects.append(p_select)

        if result_type in ("all", "receipts"):
            r_filters = [Receipt.user_id == user_id]
            if result_type == "all":
                # Avoid duplicate results for receipts already converted to purchases
                r_filters.append(
                    ~exists(select(Purchase.id).where(Purchase.receipt_id == Receipt.id))
                )
            if date_from is not None:
                r_filters.append(Receipt.receipt_date >= date_from)
            if date_to is not None:
                r_filters.append(Receipt.receipt_date <= date_to)
            if min_amount is not None:
                r_filters.append(Receipt.total_amount >= min_amount)
            if max_amount is not None:
                r_filters.append(Receipt.total_amount <= max_amount)
            if currency:
                r_filters.append(Receipt.currency == currency.upper())

            line_items_text = cast(Receipt.extracted_line_items, Text)
            if term:
                r_filters.append(
                    or_(
                        Receipt.merchant_name.ilike(term),
                        Receipt.invoice_number.ilike(term),
                        Receipt.merchant_address.ilike(term),
                        Receipt.raw_ocr_text.ilike(term),
                        line_items_text.ilike(term),
                    )
                )

            r_score = (
                case(
                    (func.lower(Receipt.merchant_name) == q_lower, 100),
                    (func.lower(Receipt.invoice_number) == q_lower, 95),
                    (Receipt.merchant_name.ilike(prefix_term), 80),
                    (Receipt.merchant_name.ilike(term), 70),
                    (Receipt.invoice_number.ilike(term), 60),
                    (line_items_text.ilike(term), 45),
                    (Receipt.merchant_address.ilike(term), 30),
                    (Receipt.raw_ocr_text.ilike(term), 20),
                    else_=10,
                )
                if term
                else literal(10)
            )

            r_context = (
                case(
                    (Receipt.merchant_name.ilike(term), literal("Matched merchant")),
                    (Receipt.invoice_number.ilike(term), literal("Matched invoice number")),
                    (line_items_text.ilike(term), literal("Matched extracted line item")),
                    (Receipt.merchant_address.ilike(term), literal("Matched merchant address")),
                    (Receipt.raw_ocr_text.ilike(term), literal("Matched OCR text")),
                    else_=literal("Receipt record"),
                )
                if term
                else literal("Receipt record")
            )

            r_title = func.coalesce(Receipt.merchant_name, Receipt.original_filename)
            linked_purchase_sq = (
                select(Purchase.id)
                .where(Purchase.receipt_id == Receipt.id)
                .limit(1)
                .scalar_subquery()
            )

            r_select = select(
                literal("receipt").cast(String(16)).label("result_type"),
                Receipt.id.label("id"),
                r_title.cast(String(255)).label("title"),
                Receipt.receipt_date.cast(Date).label("relevant_date"),
                Receipt.total_amount.cast(Numeric(12, 2)).label("amount"),
                Receipt.currency.cast(String(10)).label("currency"),
                r_context.cast(String(120)).label("match_context"),
                literal(None).cast(String(80)).label("category_name"),
                literal(None).cast(String(20)).label("category_color"),
                Receipt.processing_status.cast(String(40)).label("processing_status"),
                Receipt.review_status.cast(String(40)).label("review_status"),
                linked_purchase_sq.cast(Integer).label("linked_purchase_id"),
                r_score.cast(Integer).label("relevance_score"),
            ).where(*r_filters)
            selects.append(r_select)

        if not selects:
            return [], 0

        combined = union_all(*selects).subquery("search_union")
        total = self.db.scalar(select(func.count()).select_from(combined)) or 0

        offset = (page - 1) * page_size
        rows = self.db.execute(
            select(combined)
            .order_by(
                desc(combined.c.relevance_score),
                desc(combined.c.relevant_date).nulls_last(),
                desc(combined.c.id),
            )
            .offset(offset)
            .limit(page_size)
        ).mappings().all()

        return [dict(r) for r in rows], int(total)
