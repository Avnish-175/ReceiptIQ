import calendar
from datetime import date
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.purchase import PurchaseItem
from app.models.warranty import Warranty
from app.repositories.purchase_repository import PurchaseRepository
from app.repositories.warranty_repository import WarrantyRepository
from app.schemas.warranty import WarrantyCreateRequest, WarrantyResponse, WarrantyUpdateRequest
from app.services.reminder_service import ReminderService


def _add_months(start: date, months: int) -> date:
    total_months = (start.month - 1) + months
    year = start.year + total_months // 12
    month = (total_months % 12) + 1
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, min(start.day, last_day))


def _calculate_duration_months(start: date, end: date) -> int | None:
    months = (end.year - start.year) * 12 + (end.month - start.month)
    if end.day < start.day:
        months -= 1
    return max(months, 0) if months >= 0 else None


def serialize_warranty(warranty: Warranty) -> WarrantyResponse:
    today = date.today()
    remaining_days = (warranty.end_date - today).days
    if remaining_days < 0:
        w_status = "expired"
    elif remaining_days <= 30:
        w_status = "expiring_soon"
    else:
        w_status = "active"

    resp = WarrantyResponse.model_validate(warranty)
    resp.merchant_name = warranty.purchase.merchant_name if warranty.purchase else None
    resp.item_name = warranty.purchase_item.item_name if warranty.purchase_item else None
    resp.remaining_days = remaining_days
    resp.status = w_status
    return resp


class WarrantyService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = WarrantyRepository(db)
        self.purchase_repo = PurchaseRepository(db)
        self.reminder_service = ReminderService(db)

    def _validate_purchase_and_item(
        self, *, user_id: int, purchase_id: int, purchase_item_id: int | None
    ) -> tuple[str, str | None]:
        purchase = self.purchase_repo.get_by_id_for_user(purchase_id, user_id)
        if not purchase:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase not found.")

        item_name: str | None = None
        if purchase_item_id is not None:
            item = self.db.scalar(
                select(PurchaseItem).where(
                    PurchaseItem.id == purchase_item_id,
                    PurchaseItem.purchase_id == purchase.id,
                )
            )
            if not item:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Purchase item not found for this purchase.",
                )
            item_name = item.item_name
        return purchase.merchant_name, item_name

    def create_warranty(self, user_id: int, payload: WarrantyCreateRequest) -> Warranty:
        merchant_name, item_name = self._validate_purchase_and_item(
            user_id=user_id,
            purchase_id=payload.purchase_id,
            purchase_item_id=payload.purchase_item_id,
        )

        end_date = payload.end_date
        duration_months = payload.duration_months
        if end_date is None and duration_months is not None:
            end_date = _add_months(payload.start_date, duration_months)
        elif end_date is not None and duration_months is None:
            duration_months = _calculate_duration_months(payload.start_date, end_date)

        assert end_date is not None
        if end_date < payload.start_date:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="end_date cannot be earlier than start_date.",
            )

        warranty = Warranty(
            user_id=user_id,
            purchase_id=payload.purchase_id,
            purchase_item_id=payload.purchase_item_id,
            start_date=payload.start_date,
            end_date=end_date,
            duration_months=duration_months,
            notes=payload.notes,
        )
        try:
            self.db.add(warranty)
            self.db.flush()
            self.reminder_service.sync_warranty_reminders(warranty, merchant_name, item_name)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return self.get_warranty(warranty.id, user_id)

    def get_warranty(self, warranty_id: int, user_id: int) -> Warranty:
        warranty = self.repo.get_by_id_for_user(warranty_id, user_id)
        if not warranty:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warranty not found.")
        return warranty

    def list_warranties(
        self,
        *,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
        status_filter: str = "all",
        search: str | None = None,
        purchase_id: int | None = None,
    ) -> tuple[list[Warranty], int]:
        return self.repo.list_for_user(
            user_id=user_id,
            page=page,
            page_size=page_size,
            status_filter=status_filter,
            search=search,
            purchase_id=purchase_id,
        )

    def update_warranty(
        self, warranty_id: int, user_id: int, payload: WarrantyUpdateRequest
    ) -> Warranty:
        warranty = self.get_warranty(warranty_id, user_id)
        data = payload.model_dump(exclude_unset=True)

        next_item_id = data.get("purchase_item_id", warranty.purchase_item_id)
        merchant_name, item_name = self._validate_purchase_and_item(
            user_id=user_id,
            purchase_id=warranty.purchase_id,
            purchase_item_id=next_item_id,
        )

        next_start = data.get("start_date", warranty.start_date)
        next_end = data.get("end_date", warranty.end_date)
        next_duration = data.get("duration_months", warranty.duration_months)

        if "duration_months" in data and "end_date" not in data and next_duration is not None:
            next_end = _add_months(next_start, next_duration)
        elif ("end_date" in data or "start_date" in data) and "duration_months" not in data:
            next_duration = _calculate_duration_months(next_start, next_end)

        if next_end < next_start:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="end_date cannot be earlier than start_date.",
            )

        old_end_date = warranty.end_date
        warranty.purchase_item_id = next_item_id
        warranty.start_date = next_start
        warranty.end_date = next_end
        warranty.duration_months = next_duration
        if "notes" in data:
            warranty.notes = data["notes"]

        try:
            self.db.flush()
            if old_end_date != warranty.end_date or "purchase_item_id" in data:
                self.reminder_service.sync_warranty_reminders(warranty, merchant_name, item_name)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return self.get_warranty(warranty.id, user_id)

    def delete_warranty(self, warranty_id: int, user_id: int) -> None:
        warranty = self.get_warranty(warranty_id, user_id)
        self.db.delete(warranty)
        self.db.commit()
