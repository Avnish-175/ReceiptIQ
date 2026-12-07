from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None = None
    name: str
    color: str


class CategoryCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    color: str = Field(default="#6366f1", pattern=r"^#[0-9a-fA-F]{6}$")


class PurchaseItemInput(BaseModel):
    item_name: str = Field(..., min_length=1, max_length=255)
    quantity: Decimal = Field(default=Decimal("1.000"), gt=0)
    unit_price: Decimal = Field(default=Decimal("0.00"), ge=0)
    total_price: Decimal = Field(default=Decimal("0.00"), ge=0)
    category_id: int | None = None


class PurchaseItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    item_name: str
    quantity: Decimal
    unit_price: Decimal
    total_price: Decimal
    category_id: int | None = None


class PurchaseCreateRequest(BaseModel):
    merchant_name: str = Field(..., min_length=1, max_length=200)
    purchase_date: date
    subtotal: Decimal = Field(default=Decimal("0.00"), ge=0)
    tax: Decimal = Field(default=Decimal("0.00"), ge=0)
    discount_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    total: Decimal = Field(..., ge=0)
    currency: str | None = Field(default=None, min_length=1, max_length=10)
    payment_method: str | None = Field(default=None, max_length=50)
    category_id: int | None = None
    notes: str | None = None
    items: list[PurchaseItemInput] = Field(default_factory=list)


class PurchaseUpdateRequest(BaseModel):
    merchant_name: str | None = Field(default=None, min_length=1, max_length=200)
    purchase_date: date | None = None
    subtotal: Decimal | None = Field(default=None, ge=0)
    tax: Decimal | None = Field(default=None, ge=0)
    discount_amount: Decimal | None = Field(default=None, ge=0)
    total: Decimal | None = Field(default=None, ge=0)
    currency: str | None = Field(default=None, min_length=1, max_length=10)
    payment_method: str | None = Field(default=None, max_length=50)
    category_id: int | None = None
    notes: str | None = None
    items: list[PurchaseItemInput] | None = None


class PurchaseConvertRequest(BaseModel):
    category_id: int | None = None
    notes: str | None = None


class PurchaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    receipt_id: int | None = None
    category_id: int | None = None
    category: CategoryResponse | None = None
    merchant_name: str
    purchase_date: date
    subtotal: Decimal
    tax: Decimal
    discount_amount: Decimal
    total: Decimal
    currency: str
    payment_method: str | None = None
    is_category_manual: bool
    notes: str | None = None
    items: list[PurchaseItemResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class PurchaseListResponse(BaseModel):
    items: list[PurchaseResponse]
    total: int
    page: int
    page_size: int
