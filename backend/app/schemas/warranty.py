from datetime import date
from pydantic import BaseModel, ConfigDict, Field, model_validator


class WarrantyCreateRequest(BaseModel):
    purchase_id: int
    purchase_item_id: int | None = None
    start_date: date
    end_date: date | None = None
    duration_months: int | None = Field(default=None, ge=1, le=240)
    notes: str | None = None

    @model_validator(mode="after")
    def validate_dates(self) -> "WarrantyCreateRequest":
        if self.end_date is None and self.duration_months is None:
            raise ValueError("Either end_date or duration_months must be provided.")
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date.")
        return self


class WarrantyUpdateRequest(BaseModel):
    purchase_item_id: int | None = None
    start_date: date | None = None
    end_date: date | None = None
    duration_months: int | None = Field(default=None, ge=1, le=240)
    notes: str | None = None


class WarrantyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    purchase_id: int
    purchase_item_id: int | None = None
    start_date: date
    end_date: date
    duration_months: int | None = None
    notes: str | None = None
    merchant_name: str | None = None
    item_name: str | None = None
    remaining_days: int = 0
    status: str = "active"


class WarrantyListResponse(BaseModel):
    items: list[WarrantyResponse]
    total: int
    page: int
    page_size: int


class ReturnPolicyCreateRequest(BaseModel):
    purchase_id: int
    return_deadline: date
    policy_details: str | None = None


class ReturnPolicyUpdateRequest(BaseModel):
    return_deadline: date | None = None
    policy_details: str | None = None


class ReturnPolicyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    purchase_id: int
    return_deadline: date
    policy_details: str | None = None
    merchant_name: str | None = None
    purchase_date: date | None = None
    remaining_days: int = 0
    status: str = "upcoming"


class ReturnPolicyListResponse(BaseModel):
    items: list[ReturnPolicyResponse]
    total: int
    page: int
    page_size: int
