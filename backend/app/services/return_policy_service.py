from datetime import date
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.warranty import ReturnPolicy
from app.repositories.purchase_repository import PurchaseRepository
from app.repositories.return_policy_repository import ReturnPolicyRepository
from app.schemas.warranty import ReturnPolicyCreateRequest, ReturnPolicyResponse, ReturnPolicyUpdateRequest
from app.services.reminder_service import ReminderService


def serialize_return_policy(policy: ReturnPolicy) -> ReturnPolicyResponse:
    today = date.today()
    remaining_days = (policy.return_deadline - today).days
    if remaining_days < 0:
        p_status = "expired"
    elif remaining_days <= 7:
        p_status = "expiring_soon"
    else:
        p_status = "upcoming"

    resp = ReturnPolicyResponse.model_validate(policy)
    resp.merchant_name = policy.purchase.merchant_name if policy.purchase else None
    resp.purchase_date = policy.purchase.purchase_date if policy.purchase else None
    resp.remaining_days = remaining_days
    resp.status = p_status
    return resp


class ReturnPolicyService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = ReturnPolicyRepository(db)
        self.purchase_repo = PurchaseRepository(db)
        self.reminder_service = ReminderService(db)

    def create_policy(self, user_id: int, payload: ReturnPolicyCreateRequest) -> ReturnPolicy:
        purchase = self.purchase_repo.get_by_id_for_user(payload.purchase_id, user_id)
        if not purchase:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase not found.")

        if payload.return_deadline < purchase.purchase_date:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="return_deadline cannot be earlier than purchase_date.",
            )

        policy = ReturnPolicy(
            user_id=user_id,
            purchase_id=payload.purchase_id,
            return_deadline=payload.return_deadline,
            policy_details=payload.policy_details,
        )
        try:
            self.db.add(policy)
            self.db.flush()
            self.reminder_service.sync_return_policy_reminders(policy, purchase.merchant_name)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return self.get_policy(policy.id, user_id)

    def get_policy(self, policy_id: int, user_id: int) -> ReturnPolicy:
        policy = self.repo.get_by_id_for_user(policy_id, user_id)
        if not policy:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Return policy not found.")
        return policy

    def list_policies(
        self,
        *,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
        status_filter: str = "all",
        search: str | None = None,
        purchase_id: int | None = None,
    ) -> tuple[list[ReturnPolicy], int]:
        return self.repo.list_for_user(
            user_id=user_id,
            page=page,
            page_size=page_size,
            status_filter=status_filter,
            search=search,
            purchase_id=purchase_id,
        )

    def update_policy(
        self, policy_id: int, user_id: int, payload: ReturnPolicyUpdateRequest
    ) -> ReturnPolicy:
        policy = self.get_policy(policy_id, user_id)
        data = payload.model_dump(exclude_unset=True)

        next_deadline = data.get("return_deadline", policy.return_deadline)
        if policy.purchase and next_deadline < policy.purchase.purchase_date:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="return_deadline cannot be earlier than purchase_date.",
            )

        old_deadline = policy.return_deadline
        if "return_deadline" in data:
            policy.return_deadline = data["return_deadline"]
        if "policy_details" in data:
            policy.policy_details = data["policy_details"]

        try:
            self.db.flush()
            if old_deadline != policy.return_deadline:
                merchant_name = policy.purchase.merchant_name if policy.purchase else "Purchase"
                self.reminder_service.sync_return_policy_reminders(policy, merchant_name)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return self.get_policy(policy.id, user_id)

    def delete_policy(self, policy_id: int, user_id: int) -> None:
        policy = self.get_policy(policy_id, user_id)
        self.db.delete(policy)
        self.db.commit()
