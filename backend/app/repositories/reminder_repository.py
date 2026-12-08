from datetime import datetime, timezone
from sqlalchemy import asc, desc, func, select
from sqlalchemy.orm import Session, selectinload

from app.models.reminder import Reminder


class ReminderRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id_for_user(self, reminder_id: int, user_id: int) -> Reminder | None:
        return self.db.scalar(
            select(Reminder)
            .options(selectinload(Reminder.purchase))
            .where(Reminder.id == reminder_id, Reminder.user_id == user_id)
        )

    def list_auto_for_warranty(self, warranty_id: int) -> list[Reminder]:
        return list(
            self.db.scalars(
                select(Reminder).where(
                    Reminder.warranty_id == warranty_id,
                    Reminder.is_auto_generated.is_(True),
                )
            ).all()
        )

    def list_auto_for_return_policy(self, policy_id: int) -> list[Reminder]:
        return list(
            self.db.scalars(
                select(Reminder).where(
                    Reminder.return_policy_id == policy_id,
                    Reminder.is_auto_generated.is_(True),
                )
            ).all()
        )

    def list_for_user(
        self,
        *,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
        status_filter: str = "all",
        sort_order: str = "asc",
        purchase_id: int | None = None,
        warranty_id: int | None = None,
        return_policy_id: int | None = None,
    ) -> tuple[list[Reminder], int]:
        now = datetime.now(timezone.utc)
        filters = [Reminder.user_id == user_id]

        if purchase_id is not None:
            filters.append(Reminder.purchase_id == purchase_id)
        if warranty_id is not None:
            filters.append(Reminder.warranty_id == warranty_id)
        if return_policy_id is not None:
            filters.append(Reminder.return_policy_id == return_policy_id)

        if status_filter == "pending":
            filters.append(Reminder.is_completed.is_(False))
        elif status_filter == "completed":
            filters.append(Reminder.is_completed.is_(True))
        elif status_filter == "overdue":
            filters.append(Reminder.is_completed.is_(False))
            filters.append(Reminder.reminder_date < now)
        elif status_filter == "upcoming":
            filters.append(Reminder.is_completed.is_(False))
            filters.append(Reminder.reminder_date >= now)

        total = (
            self.db.scalar(select(func.count()).select_from(Reminder).where(*filters)) or 0
        )

        order_expr = desc(Reminder.reminder_date) if sort_order == "desc" else asc(Reminder.reminder_date)
        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(Reminder)
                .options(selectinload(Reminder.purchase))
                .where(*filters)
                .order_by(order_expr, asc(Reminder.id))
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total
