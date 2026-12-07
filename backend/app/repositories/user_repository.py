from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.user_settings import UserSettings


class UserRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, user_id: int) -> User | None:
        return self.db.scalar(select(User).where(User.id == user_id))

    def get_by_email(self, email: str) -> User | None:
        return self.db.scalar(select(User).where(User.email == email.lower().strip()))

    def create(self, *, name: str, email: str, hashed_password: str) -> User:
        user = User(
            name=name.strip(),
            email=email.lower().strip(),
            hashed_password=hashed_password,
            is_active=True,
        )
        self.db.add(user)
        self.db.flush()

        settings = UserSettings(user_id=user.id, currency="INR")
        self.db.add(settings)
        self.db.commit()
        self.db.refresh(user)
        return user
