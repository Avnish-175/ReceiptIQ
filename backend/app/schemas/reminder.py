from datetime import datetime, timezone
from pydantic import BaseModel, ConfigDict, Field, field_validator


def _ensure_tz_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None or dt.utcoffset() is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


class ReminderCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str | None = None
    reminder_date: datetime
    purchase_id: int | None = None
    warranty_id: int | None = None
    return_policy_id: int | None = None

    @field_validator("reminder_date")
    @classmethod
    def ensure_timezone(cls, v: datetime) -> datetime:
        return _ensure_tz_aware(v)


class ReminderUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    reminder_date: datetime | None = None
    is_completed: bool | None = None
    notification_status: str | None = Field(default=None, pattern="^(pending|delivered|dismissed)$")
    purchase_id: int | None = None
    warranty_id: int | None = None
    return_policy_id: int | None = None

    @field_validator("reminder_date")
    @classmethod
    def ensure_timezone(cls, v: datetime | None) -> datetime | None:
        if v is None:
            return None
        return _ensure_tz_aware(v)


class ReminderCompletionRequest(BaseModel):
    is_completed: bool


class ReminderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    purchase_id: int | None = None
    warranty_id: int | None = None
    return_policy_id: int | None = None
    title: str
    description: str | None = None
    reminder_date: datetime
    is_completed: bool
    is_auto_generated: bool
    source_type: str | None = None
    interval_days: int | None = None
    notification_status: str
    notified_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    status: str = "upcoming"
    merchant_name: str | None = None


class ReminderListResponse(BaseModel):
    items: list[ReminderResponse]
    total: int
    page: int
    page_size: int
