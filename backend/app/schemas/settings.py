from typing import Any
from pydantic import BaseModel, ConfigDict, Field


class UserSettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    currency: str
    notification_preferences: dict[str, Any]


class UserSettingsUpdateRequest(BaseModel):
    currency: str | None = Field(default=None, min_length=1, max_length=10)
    notification_preferences: dict[str, Any] | None = None
