from datetime import date
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.purchase import Purchase, PurchaseItem


class PurchaseRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id_for_user(self, purchase_id: int, user_id: int) -> Purchase | None:
        return self.db.scalar(
            select(Purchase)
            .options(selectinload(Purchase.category), selectinload(Purchase.items))
            .where(Purchase.id == purchase_id, Purchase.user_id == user_id)
        )

    def get_by_receipt_id(self, receipt_id: int) -> Purchase | None:
        return self.db.scalar(select(Purchase).where(Purchase.receipt_id == receipt_id))

    def list_for_user(
        self,
        *,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
        merchant: str | None = None,
        category_id: int | None = None,
        payment_method: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        sort_by: str = "purchase_date",
        sort_order: str = "desc",
    ) -> tuple[list[Purchase], int]:
        filters = [Purchase.user_id == user_id]

        if search:
            term = f"%{search.strip()}%"
            filters.append(
                or_(
                    Purchase.merchant_name.ilike(term),
                    Purchase.notes.ilike(term),
                )
            )
        if merchant:
            filters.append(Purchase.merchant_name.ilike(f"%{merchant.strip()}%"))
        if category_id is not None:
            filters.append(Purchase.category_id == category_id)
        if payment_method:
            filters.append(Purchase.payment_method.ilike(payment_method.strip()))
        if date_from:
            filters.append(Purchase.purchase_date >= date_from)
        if date_to:
            filters.append(Purchase.purchase_date <= date_to)

        total = (
            self.db.scalar(select(func.count()).select_from(Purchase).where(*filters)) or 0
        )

        sort_col = Purchase.total if sort_by == "total" else Purchase.purchase_date
        order_expr = asc(sort_col) if sort_order == "asc" else desc(sort_col)

        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(Purchase)
                .options(selectinload(Purchase.category), selectinload(Purchase.items))
                .where(*filters)
                .order_by(order_expr, desc(Purchase.id))
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total

    def create(self, purchase: Purchase, items: list[PurchaseItem]) -> Purchase:
        self.db.add(purchase)
        self.db.flush()
        for item in items:
            item.purchase_id = purchase.id
            self.db.add(item)
        self.db.commit()
        return self.get_by_id_for_user(purchase.id, purchase.user_id)  # type: ignore[return-value]

    def delete(self, purchase: Purchase) -> None:
        self.db.delete(purchase)
        self.db.commit()
