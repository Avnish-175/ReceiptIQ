from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.ai.categorization.categorizer import DEFAULT_CATEGORIES
from app.models.category import Category


class CategoryRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def ensure_default_categories(self) -> None:
        existing_system = set(
            self.db.scalars(select(Category.name).where(Category.user_id.is_(None))).all()
        )
        missing = [
            Category(user_id=None, name=name, color=color)
            for name, color in DEFAULT_CATEGORIES
            if name not in existing_system
        ]
        if missing:
            self.db.add_all(missing)
            self.db.commit()

    def list_for_user(self, user_id: int) -> list[Category]:
        self.ensure_default_categories()
        return list(
            self.db.scalars(
                select(Category)
                .where(or_(Category.user_id.is_(None), Category.user_id == user_id))
                .order_by(Category.user_id.is_not(None), Category.name.asc())
            ).all()
        )

    def get_by_id_for_user(self, category_id: int, user_id: int) -> Category | None:
        return self.db.scalar(
            select(Category).where(
                Category.id == category_id,
                or_(Category.user_id.is_(None), Category.user_id == user_id),
            )
        )

    def get_by_name_for_user(self, name: str, user_id: int) -> Category | None:
        self.ensure_default_categories()
        return self.db.scalar(
            select(Category)
            .where(
                Category.name == name,
                or_(Category.user_id == user_id, Category.user_id.is_(None)),
            )
            .order_by(Category.user_id.is_(None))
        )

    def create_for_user(self, user_id: int, name: str, color: str) -> Category:
        category = Category(user_id=user_id, name=name.strip(), color=color)
        self.db.add(category)
        self.db.commit()
        self.db.refresh(category)
        return category
