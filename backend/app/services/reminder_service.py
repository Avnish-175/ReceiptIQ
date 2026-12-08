from datetime import date, datetime, time, timedelta, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.reminder import Reminder
from app.models.user_settings import UserSettings
from app.models.warranty import ReturnPolicy, Warranty
from app.repositories.purchase_repository import PurchaseRepository
from app.repositories.reminder_repository import ReminderRepository
from app.repositories.return_policy_repository import ReturnPolicyRepository
from app.repositories.warranty_repository import WarrantyRepository
from app.schemas.reminder import ReminderCreateRequest, ReminderResponse, ReminderUpdateRequest
from app.services.notification_service import InAppNotificationChannel, NotificationChannel

DEFAULT_REMINDER_INTERVALS: tuple[int, ...] = (30, 7, 1)


def _deadline_to_reminder_dt(deadline: date, interval_days: int) -> datetime:
    """Convert a deadline date and lead-time interval into a timezone-aware UTC datetime."""
    remind_day = deadline - timedelta(days=interval_days)
    return datetime.combine(remind_day, time(hour=9, minute=0, tzinfo=timezone.utc))


def _compute_reminder_status(reminder: Reminder, now: datetime) -> str:
    if reminder.is_completed:
        return "completed"
    reminder_dt = reminder.reminder_date
    if reminder_dt.tzinfo is None:
        reminder_dt = reminder_dt.replace(tzinfo=timezone.utc)
    if reminder_dt < now:
        return "overdue"
    return "upcoming"


def serialize_reminder(reminder: Reminder, now: datetime | None = None) -> ReminderResponse:
    current = now or datetime.now(timezone.utc)
    resp = ReminderResponse.model_validate(reminder)
    resp.status = _compute_reminder_status(reminder, current)
    resp.merchant_name = reminder.purchase.merchant_name if reminder.purchase else None
    return resp


class ReminderService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = ReminderRepository(db)
        self.purchase_repo = PurchaseRepository(db)
        self.warranty_repo = WarrantyRepository(db)
        self.return_policy_repo = ReturnPolicyRepository(db)

    def _get_notification_preferences(self, user_id: int) -> dict[str, bool]:
        settings = self.db.scalar(select(UserSettings).where(UserSettings.user_id == user_id))
        prefs = settings.notification_preferences if settings and settings.notification_preferences else {}
        return {
            "warranty_alerts": bool(prefs.get("warranty_alerts", True)),
            "return_alerts": bool(prefs.get("return_alerts", True)),
            "weekly_digest": bool(prefs.get("weekly_digest", False)),
        }

    def _validate_links(
        self,
        *,
        user_id: int,
        purchase_id: int | None,
        warranty_id: int | None,
        return_policy_id: int | None,
    ) -> int | None:
        resolved_purchase_id = purchase_id

        if purchase_id is not None:
            if not self.purchase_repo.get_by_id_for_user(purchase_id, user_id):
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase not found.")

        if warranty_id is not None:
            warranty = self.warranty_repo.get_by_id_for_user(warranty_id, user_id)
            if not warranty:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warranty not found.")
            if resolved_purchase_id is not None and warranty.purchase_id != resolved_purchase_id:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Warranty does not belong to the specified purchase.",
                )
            resolved_purchase_id = warranty.purchase_id

        if return_policy_id is not None:
            policy = self.return_policy_repo.get_by_id_for_user(return_policy_id, user_id)
            if not policy:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Return policy not found.")
            if resolved_purchase_id is not None and policy.purchase_id != resolved_purchase_id:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Return policy does not belong to the specified purchase.",
                )
            resolved_purchase_id = policy.purchase_id

        return resolved_purchase_id

    def create_reminder(self, user_id: int, payload: ReminderCreateRequest) -> Reminder:
        purchase_id = self._validate_links(
            user_id=user_id,
            purchase_id=payload.purchase_id,
            warranty_id=payload.warranty_id,
            return_policy_id=payload.return_policy_id,
        )
        reminder = Reminder(
            user_id=user_id,
            purchase_id=purchase_id,
            warranty_id=payload.warranty_id,
            return_policy_id=payload.return_policy_id,
            title=payload.title.strip(),
            description=payload.description,
            reminder_date=payload.reminder_date,
            is_completed=False,
            is_auto_generated=False,
            source_type="manual",
            notification_status="pending",
        )
        self.db.add(reminder)
        self.db.commit()
        return self.get_reminder(reminder.id, user_id)

    def get_reminder(self, reminder_id: int, user_id: int) -> Reminder:
        reminder = self.repo.get_by_id_for_user(reminder_id, user_id)
        if not reminder:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")
        return reminder

    def dispatch_due_notifications(
        self, user_id: int, channel: NotificationChannel | None = None
    ) -> int:
        """Deliver due pending reminders using the configured notification channel."""
        now = datetime.now(timezone.utc)
        due_reminders = list(
            self.db.scalars(
                select(Reminder).where(
                    Reminder.user_id == user_id,
                    Reminder.is_completed.is_(False),
                    Reminder.notification_status == "pending",
                    Reminder.reminder_date <= now,
                )
            ).all()
        )
        if not due_reminders:
            return 0

        dispatcher = channel or InAppNotificationChannel()
        dispatched = 0
        for reminder in due_reminders:
            if dispatcher.dispatch(reminder):
                dispatched += 1

        if dispatched > 0:
            self.db.commit()
        return dispatched

    def list_reminders(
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
        self.dispatch_due_notifications(user_id)
        return self.repo.list_for_user(
            user_id=user_id,
            page=page,
            page_size=page_size,
            status_filter=status_filter,
            sort_order=sort_order,
            purchase_id=purchase_id,
            warranty_id=warranty_id,
            return_policy_id=return_policy_id,
        )

    def update_reminder(
        self, reminder_id: int, user_id: int, payload: ReminderUpdateRequest
    ) -> Reminder:
        reminder = self.get_reminder(reminder_id, user_id)
        data = payload.model_dump(exclude_unset=True)

        if any(k in data for k in ("purchase_id", "warranty_id", "return_policy_id")):
            next_purchase = data.get("purchase_id", reminder.purchase_id)
            next_warranty = data.get("warranty_id", reminder.warranty_id)
            next_policy = data.get("return_policy_id", reminder.return_policy_id)
            resolved_purchase = self._validate_links(
                user_id=user_id,
                purchase_id=next_purchase,
                warranty_id=next_warranty,
                return_policy_id=next_policy,
            )
            data["purchase_id"] = resolved_purchase

        if "title" in data and data["title"] is not None:
            data["title"] = data["title"].strip()

        for field, value in data.items():
            setattr(reminder, field, value)

        self.db.commit()
        return self.get_reminder(reminder.id, user_id)

    def set_completion(self, reminder_id: int, user_id: int, is_completed: bool) -> Reminder:
        reminder = self.get_reminder(reminder_id, user_id)
        reminder.is_completed = is_completed
        if is_completed and reminder.notification_status == "pending":
            reminder.notification_status = "dismissed"
        self.db.commit()
        return self.get_reminder(reminder.id, user_id)

    def delete_reminder(self, reminder_id: int, user_id: int) -> None:
        reminder = self.get_reminder(reminder_id, user_id)
        self.db.delete(reminder)
        self.db.commit()

    def sync_warranty_reminders(self, warranty: Warranty, merchant_name: str, item_name: str | None = None) -> None:
        """Synchronize auto-generated reminders for a warranty within the caller's transaction."""
        prefs = self._get_notification_preferences(warranty.user_id)
        existing = {
            r.interval_days: r
            for r in self.repo.list_auto_for_warranty(warranty.id)
            if r.interval_days is not None
        }

        if not prefs["warranty_alerts"] or warranty.end_date < date.today():
            for rem in existing.values():
                self.db.delete(rem)
            return

        now = datetime.now(timezone.utc)
        subject = f"{merchant_name} ({item_name})" if item_name else merchant_name

        for interval in DEFAULT_REMINDER_INTERVALS:
            remind_dt = _deadline_to_reminder_dt(warranty.end_date, interval)
            if remind_dt <= now:
                if interval in existing and not existing[interval].is_completed:
                    self.db.delete(existing[interval])
                continue

            title = f"Warranty expires in {interval} day{'s' if interval != 1 else ''}: {subject}"
            description = f"Warranty coverage ends on {warranty.end_date.isoformat()}."

            if interval in existing:
                rem = existing[interval]
                if rem.reminder_date != remind_dt:
                    rem.reminder_date = remind_dt
                    rem.is_completed = False
                    rem.notification_status = "pending"
                    rem.notified_at = None
                rem.title = title[:200]
                rem.description = description
                rem.purchase_id = warranty.purchase_id
            else:
                self.db.add(
                    Reminder(
                        user_id=warranty.user_id,
                        purchase_id=warranty.purchase_id,
                        warranty_id=warranty.id,
                        title=title[:200],
                        description=description,
                        reminder_date=remind_dt,
                        is_completed=False,
                        is_auto_generated=True,
                        source_type="warranty",
                        interval_days=interval,
                        notification_status="pending",
                    )
                )

    def sync_return_policy_reminders(self, policy: ReturnPolicy, merchant_name: str) -> None:
        """Synchronize auto-generated reminders for a return policy within the caller's transaction."""
        prefs = self._get_notification_preferences(policy.user_id)
        existing = {
            r.interval_days: r
            for r in self.repo.list_auto_for_return_policy(policy.id)
            if r.interval_days is not None
        }

        if not prefs["return_alerts"] or policy.return_deadline < date.today():
            for rem in existing.values():
                self.db.delete(rem)
            return

        now = datetime.now(timezone.utc)

        for interval in DEFAULT_REMINDER_INTERVALS:
            remind_dt = _deadline_to_reminder_dt(policy.return_deadline, interval)
            if remind_dt <= now:
                if interval in existing and not existing[interval].is_completed:
                    self.db.delete(existing[interval])
                continue

            title = f"Return window closes in {interval} day{'s' if interval != 1 else ''}: {merchant_name}"
            description = f"Return deadline is {policy.return_deadline.isoformat()}."

            if interval in existing:
                rem = existing[interval]
                if rem.reminder_date != remind_dt:
                    rem.reminder_date = remind_dt
                    rem.is_completed = False
                    rem.notification_status = "pending"
                    rem.notified_at = None
                rem.title = title[:200]
                rem.description = description
                rem.purchase_id = policy.purchase_id
            else:
                self.db.add(
                    Reminder(
                        user_id=policy.user_id,
                        purchase_id=policy.purchase_id,
                        return_policy_id=policy.id,
                        title=title[:200],
                        description=description,
                        reminder_date=remind_dt,
                        is_completed=False,
                        is_auto_generated=True,
                        source_type="return_policy",
                        interval_days=interval,
                        notification_status="pending",
                    )
                )
