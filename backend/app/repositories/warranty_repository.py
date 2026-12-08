from datetime import date, timedelta
from sqlalchemy import asc, exists, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.purchase import Purchase, PurchaseItem
from app.models.warranty import Warranty


class WarrantyRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id_for_user(self, warranty_id: int, user_id: int) -> Warranty | None:
        return self.db.scalar(
            select(Warranty)
            .options(selectinload(Warranty.purchase), selectinload(Warranty.purchase_item))
            .where(Warranty.id == warranty_id, Warranty.user_id == user_id)
        )

    def list_for_user(
        self,
        *,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
        status_filter: str = "all",
        search: str | None = None,
        purchase_id: int | None = None,
        expiring_within_days: int = 30,
    ) -> tuple[list[Warranty], int]:
        today = date.today()
        soon_cutoff = today + timedelta(days=expiring_within_days)

        filters = [Warranty.user_id == user_id]
        if purchase_id is not None:
            filters.append(Warranty.purchase_id == purchase_id)

        if status_filter == "active":
            filters.append(Warranty.end_date >= today)
        elif status_filter == "expiring_soon":
            filters.append(Warranty.end_date >= today)
            filters.append(Warranty.end_date <= soon_cutoff)
        elif status_filter == "expired":
            filters.append(Warranty.end_date < today)

        if search:
            term = f"%{search.strip()}%"
            item_match = exists(
                select(PurchaseItem.id).where(
                    PurchaseItem.purchase_id == Purchase.id,
                    PurchaseItem.item_name.ilike(term),
                )
            )
            filters.append(
                or_(
                    Warranty.purchase.has(Purchase.merchant_name.ilike(term)),
                    Warranty.purchase_item.has(PurchaseItem.item_name.ilike(term)),
                    Warranty.purchase.has(item_match),
                    Warranty.notes.ilike(term),
                )
            )

        total = (
            self.db.scalar(select(func.count()).select_from(Warranty).where(*filters)) or 0
        )

        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(Warranty)
                .options(selectinload(Warranty.purchase), selectinload(Warranty.purchase_item))
                .where(*filters)
                .order_by(asc(Warranty.end_date), asc(Warranty.id))
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total
