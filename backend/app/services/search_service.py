from datetime import date
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.repositories.search_repository import SearchRepository
from app.schemas.search import SearchResponse, SearchResultItem


class SearchService:
    def __init__(self, db: Session) -> None:
        self.repo = SearchRepository(db)

    def search(
        self,
        *,
        user_id: int,
        q: str = "",
        result_type: str = "all",
        date_from: date | None = None,
        date_to: date | None = None,
        min_amount: Decimal | None = None,
        max_amount: Decimal | None = None,
        currency: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> SearchResponse:
        if date_from and date_to and date_from > date_to:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="date_from cannot be later than date_to.",
            )
        if min_amount is not None and max_amount is not None and min_amount > max_amount:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="min_amount cannot be greater than max_amount.",
            )

        cleaned_q = q.strip()
        has_filters = any(
            v is not None and v != ""
            for v in (date_from, date_to, min_amount, max_amount, currency)
        )
        if not cleaned_q and not has_filters:
            return SearchResponse(
                query="",
                type=result_type,  # type: ignore[arg-type]
                items=[],
                total=0,
                page=page,
                page_size=page_size,
            )

        rows, total = self.repo.search(
            user_id=user_id,
            query=cleaned_q,
            result_type=result_type,
            date_from=date_from,
            date_to=date_to,
            min_amount=min_amount,
            max_amount=max_amount,
            currency=currency.strip().upper() if currency else None,
            page=page,
            page_size=page_size,
        )
        return SearchResponse(
            query=cleaned_q,
            type=result_type,  # type: ignore[arg-type]
            items=[SearchResultItem(**row) for row in rows],
            total=total,
            page=page,
            page_size=page_size,
        )
