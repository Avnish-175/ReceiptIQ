from datetime import date
from decimal import Decimal, InvalidOperation
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.ai.categorization.categorizer import ExpenseCategorizer
from app.models.purchase import Purchase, PurchaseItem
from app.models.user_settings import UserSettings
from app.repositories.category_repository import CategoryRepository
from app.repositories.purchase_repository import PurchaseRepository
from app.repositories.receipt_repository import ReceiptRepository
from app.schemas.purchase import (
    PurchaseConvertRequest,
    PurchaseCreateRequest,
    PurchaseUpdateRequest,
)


def _to_decimal(val: object, default: Decimal = Decimal("0.00")) -> Decimal:
    if val is None:
        return default
    try:
        return Decimal(str(val))
    except InvalidOperation:
        return default


class PurchaseService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = PurchaseRepository(db)
        self.category_repo = CategoryRepository(db)
        self.receipt_repo = ReceiptRepository(db)

    def _get_user_currency(self, user_id: int) -> str:
        settings = self.db.scalar(select(UserSettings).where(UserSettings.user_id == user_id))
        return settings.currency.upper() if settings and settings.currency else "INR"

    def _validate_item_categories(self, category_ids: set[int], user_id: int) -> None:
        for cat_id in category_ids:
            if not self.category_repo.get_by_id_for_user(cat_id, user_id):
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Item category {cat_id} not found.",
                )

    def _resolve_category(
        self,
        *,
        user_id: int,
        category_id: int | None,
        merchant_name: str,
        item_descriptions: list[str],
        notes: str | None,
    ) -> tuple[int | None, bool]:
        if category_id is not None:
            cat = self.category_repo.get_by_id_for_user(category_id, user_id)
            if not cat:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
            return cat.id, True

        suggested_name = ExpenseCategorizer.suggest_category_name(
            merchant_name=merchant_name,
            item_descriptions=item_descriptions,
            notes=notes,
        )
        cat = self.category_repo.get_by_name_for_user(suggested_name, user_id)
        return (cat.id if cat else None), False

    def create_purchase(self, user_id: int, payload: PurchaseCreateRequest) -> Purchase:
        item_cat_ids = {i.category_id for i in payload.items if i.category_id is not None}
        if item_cat_ids:
            self._validate_item_categories(item_cat_ids, user_id)

        cat_id, is_manual = self._resolve_category(
            user_id=user_id,
            category_id=payload.category_id,
            merchant_name=payload.merchant_name,
            item_descriptions=[i.item_name for i in payload.items],
            notes=payload.notes,
        )

        currency = payload.currency.strip().upper() if payload.currency else self._get_user_currency(user_id)

        purchase = Purchase(
            user_id=user_id,
            category_id=cat_id,
            merchant_name=payload.merchant_name.strip(),
            purchase_date=payload.purchase_date,
            subtotal=payload.subtotal,
            tax=payload.tax,
            discount_amount=payload.discount_amount,
            total=payload.total,
            currency=currency,
            payment_method=payload.payment_method,
            is_category_manual=is_manual,
            notes=payload.notes,
        )
        items = [
            PurchaseItem(
                item_name=i.item_name.strip(),
                quantity=i.quantity,
                unit_price=i.unit_price,
                total_price=i.total_price,
                category_id=i.category_id or cat_id,
            )
            for i in payload.items
        ]
        return self.repo.create(purchase, items)

    def convert_from_receipt(
        self, receipt_id: int, user_id: int, payload: PurchaseConvertRequest
    ) -> Purchase:
        receipt = self.receipt_repo.get_by_id_for_user(receipt_id, user_id)
        if not receipt:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Receipt not found.")

        if receipt.processing_status != "completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Receipt OCR processing must be completed before creating a purchase.",
            )
        if receipt.review_status != "reviewed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please review and save the receipt before converting it to a purchase.",
            )
        if self.repo.get_by_receipt_id(receipt.id):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A purchase has already been created from this receipt.",
            )

        merchant = (receipt.merchant_name or receipt.original_filename).strip()[:200]
        purchase_date = receipt.receipt_date or date.today()
        raw_items = receipt.extracted_line_items or []
        item_descs = [str(i.get("description", "")) for i in raw_items if i.get("description")]

        cat_id, is_manual = self._resolve_category(
            user_id=user_id,
            category_id=payload.category_id,
            merchant_name=merchant,
            item_descriptions=item_descs,
            notes=payload.notes,
        )

        purchase = Purchase(
            user_id=user_id,
            receipt_id=receipt.id,
            category_id=cat_id,
            merchant_name=merchant,
            purchase_date=purchase_date,
            subtotal=receipt.subtotal or Decimal("0.00"),
            tax=receipt.tax_amount or Decimal("0.00"),
            discount_amount=receipt.discount_amount or Decimal("0.00"),
            total=receipt.total_amount or Decimal("0.00"),
            currency=(receipt.currency or self._get_user_currency(user_id)).upper(),
            payment_method=receipt.payment_method,
            is_category_manual=is_manual,
            notes=payload.notes,
        )

        items = [
            PurchaseItem(
                item_name=str(i.get("description", "Item"))[:255],
                quantity=_to_decimal(i.get("quantity"), Decimal("1.000")),
                unit_price=_to_decimal(i.get("unit_price"), Decimal("0.00")),
                total_price=_to_decimal(i.get("total"), Decimal("0.00")),
                category_id=cat_id,
            )
            for i in raw_items
            if i.get("description")
        ]

        try:
            return self.repo.create(purchase, items)
        except IntegrityError as exc:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A purchase has already been created from this receipt.",
            ) from exc

    def get_purchase(self, purchase_id: int, user_id: int) -> Purchase:
        purchase = self.repo.get_by_id_for_user(purchase_id, user_id)
        if not purchase:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase not found.")
        return purchase

    def list_purchases(self, **kwargs) -> tuple[list[Purchase], int]:
        return self.repo.list_for_user(**kwargs)

    def update_purchase(
        self, purchase_id: int, user_id: int, payload: PurchaseUpdateRequest
    ) -> Purchase:
        purchase = self.get_purchase(purchase_id, user_id)
        data = payload.model_dump(exclude_unset=True)
        items_data = data.pop("items", None)

        if "category_id" in data:
            if data["category_id"] is not None:
                cat = self.category_repo.get_by_id_for_user(data["category_id"], user_id)
                if not cat:
                    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
                purchase.is_category_manual = True
            else:
                purchase.is_category_manual = False

        if "currency" in data and data["currency"]:
            data["currency"] = data["currency"].upper()

        if items_data is not None:
            item_cat_ids = {i["category_id"] for i in items_data if i.get("category_id") is not None}
            if item_cat_ids:
                self._validate_item_categories(item_cat_ids, user_id)

        for field, value in data.items():
            setattr(purchase, field, value)

        if items_data is not None:
            purchase.items.clear()
            self.db.flush()
            for i in items_data:
                purchase.items.append(
                    PurchaseItem(
                        item_name=i["item_name"].strip(),
                        quantity=i["quantity"],
                        unit_price=i["unit_price"],
                        total_price=i["total_price"],
                        category_id=i.get("category_id") or purchase.category_id,
                    )
                )

        self.db.commit()
        return self.get_purchase(purchase.id, user_id)

    def delete_purchase(self, purchase_id: int, user_id: int) -> None:
        purchase = self.get_purchase(purchase_id, user_id)
        self.repo.delete(purchase)
