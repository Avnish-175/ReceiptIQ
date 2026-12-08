from datetime import date
from sqlalchemy import asc, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.purchase import Purchase
from app.models.warranty import ReturnPolicy


class ReturnPolicyRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id_for_user(self, policy_id: int, user_id: int) -> ReturnPolicy | None:
        return self.db.scalar(
            select(ReturnPolicy)
            .options(selectinload(ReturnPolicy.purchase))
            .where(ReturnPolicy.id == policy_id, ReturnPolicy.user_id == user_id)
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
    ) -> tuple[list[ReturnPolicy], int]:
        today = date.today()
        filters = [ReturnPolicy.user_id == user_id]

        if purchase_id is not None:
            filters.append(ReturnPolicy.purchase_id == purchase_id)

        if status_filter == "upcoming":
            filters.append(ReturnPolicy.return_deadline >= today)
        elif status_filter == "expired":
            filters.append(ReturnPolicy.return_deadline < today)

        if search:
            term = f"%{search.strip()}%"
            filters.append(
                or_(
                    ReturnPolicy.purchase.has(Purchase.merchant_name.ilike(term)),
                    ReturnPolicy.policy_details.ilike(term),
                )
            )

        total = (
            self.db.scalar(select(func.count()).select_from(ReturnPolicy).where(*filters)) or 0
        )

        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(ReturnPolicy)
                .options(selectinload(ReturnPolicy.purchase))
                .where(*filters)
                .order_by(asc(ReturnPolicy.return_deadline), asc(ReturnPolicy.id))
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total
