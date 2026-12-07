from datetime import date, datetime, time
from decimal import Decimal
from typing import Any
from pydantic import BaseModel, ConfigDict, Field


class LineItemSchema(BaseModel):
    description: str = Field(..., min_length=1, max_length=255)
    quantity: Decimal | None = Field(default=Decimal("1.00"))
    unit_price: Decimal | None = None
    total: Decimal | None = None


class ReceiptSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    original_filename: str
    file_type: str
    file_size: int
    processing_status: str
    review_status: str
    merchant_name: str | None = None
    receipt_date: date | None = None
    total_amount: Decimal | None = None
    currency: str | None = None
    overall_confidence: Decimal | None = None
    purchase_id: int | None = None
    created_at: datetime
    updated_at: datetime


class ReceiptDetailResponse(ReceiptSummaryResponse):
    mime_type: str
    processing_error: str | None = None
    raw_ocr_text: str | None = None
    ocr_metadata: dict[str, Any] | None = None
    merchant_address: str | None = None
    merchant_phone: str | None = None
    receipt_time: time | None = None
    invoice_number: str | None = None
    subtotal: Decimal | None = None
    tax_amount: Decimal | None = None
    discount_amount: Decimal | None = None
    payment_method: str | None = None
    extracted_line_items: list[dict[str, Any]] | None = None
    uncertain_fields: list[str] | None = None


class ReceiptListResponse(BaseModel):
    items: list[ReceiptSummaryResponse]
    total: int
    page: int
    page_size: int


class ReceiptReviewUpdateRequest(BaseModel):
    merchant_name: str | None = Field(default=None, max_length=200)
    merchant_address: str | None = None
    merchant_phone: str | None = Field(default=None, max_length=40)
    receipt_date: date | None = None
    receipt_time: time | None = None
    invoice_number: str | None = Field(default=None, max_length=100)
    subtotal: Decimal | None = None
    tax_amount: Decimal | None = None
    discount_amount: Decimal | None = None
    total_amount: Decimal | None = None
    currency: str | None = Field(default=None, max_length=10)
    payment_method: str | None = Field(default=None, max_length=50)
    extracted_line_items: list[LineItemSchema] | None = None
    review_status: str | None = Field(default="reviewed", pattern="^(needs_review|reviewed)$")
