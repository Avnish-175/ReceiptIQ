from datetime import date
from sqlalchemy import Date, ForeignKey, Index, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class Warranty(Base):
    __tablename__ = "warranties"
    __table_args__ = (
        Index("ix_warranties_user_end_date", "user_id", "end_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    purchase_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("purchases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    duration_months: Mapped[int | None] = mapped_column(Integer, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    user = relationship("User", back_populates="warranties")
    purchase = relationship("Purchase", back_populates="warranties")


class ReturnPolicy(Base):
    __tablename__ = "return_policies"
    __table_args__ = (
        Index("ix_return_policies_user_deadline", "user_id", "return_deadline"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    purchase_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("purchases.id", ondelete="CASCADE"), nullable=False, index=True
    )
    return_deadline: Mapped[date] = mapped_column(Date, nullable=False)
    policy_details: Mapped[str | None] = mapped_column(Text, nullable=True)

    user = relationship("User", back_populates="return_policies")
    purchase = relationship("Purchase", back_populates="return_policies")
