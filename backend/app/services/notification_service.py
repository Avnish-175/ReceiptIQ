from datetime import datetime, timezone
from typing import Protocol

from app.models.reminder import Reminder


class NotificationChannel(Protocol):
    """Channel abstraction for future external notification providers (email, push, SMS)."""

    channel_name: str

    def dispatch(self, reminder: Reminder) -> bool:
        ...


class InAppNotificationChannel:
    """Default Phase 4 in-app notification channel."""

    channel_name = "in_app"

    def dispatch(self, reminder: Reminder) -> bool:
        if reminder.is_completed or reminder.notification_status == "dismissed":
            return False
        if reminder.notification_status == "pending":
            reminder.notification_status = "delivered"
            reminder.notified_at = datetime.now(timezone.utc)
        return True
