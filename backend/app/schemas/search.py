from datetime import date
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel


class SearchResultItem(BaseModel):
    result_type: Literal["purchase", "receipt"]
    id: int
    title: str
    relevant_date: date | None = None
    amount: Decimal | None = None
    currency: str | None = None
    match_context: str | None = None
    category_name: str | None = None
    category_color: str | None = None
    processing_status: str | None = None
    review_status: str | None = None
    linked_purchase_id: int | None = None
    relevance_score: int = 0


class SearchResponse(BaseModel):
    query: str
    type: Literal["all", "receipts", "purchases"]
    items: list[SearchResultItem]
    total: int
    page: int
    page_size: int
