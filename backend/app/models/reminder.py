from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class Reminder(Base):
    __tablename__ = "reminders"
    __table_args__ = (
        Index("ix_reminders_user_date", "user_id", "reminder_date"),
        Index(
            "uq_reminders_warranty_interval",
            "warranty_id",
            "interval_days",
            unique=True,
            postgresql_where=text("warranty_id IS NOT NULL AND is_auto_generated = true"),
        ),
        Index(
            "uq_reminders_return_policy_interval",
            "return_policy_id",
            "interval_days",
            unique=True,
            postgresql_where=text("return_policy_id IS NOT NULL AND is_auto_generated = true"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    purchase_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("purchases.id", ondelete="CASCADE"), nullable=True, index=True
    )
    warranty_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("warranties.id", ondelete="CASCADE"), nullable=True, index=True
    )
    return_policy_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("return_policies.id", ondelete="CASCADE"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    reminder_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_auto_generated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    source_type: Mapped[str | None] = mapped_column(String(32), nullable=True)
    interval_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    notification_status: Mapped[str] = mapped_column(String(32), default="pending", nullable=False)
    notified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    user = relationship("User", back_populates="reminders")
    purchase = relationship("Purchase", back_populates="reminders")
    warranty = relationship("Warranty", back_populates="reminders")
    return_policy = relationship("ReturnPolicy", back_populates="reminders")
