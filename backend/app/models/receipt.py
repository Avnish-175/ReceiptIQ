from datetime import date, datetime, time, timezone
from decimal import Decimal
from typing import Any
from sqlalchemy import Date, DateTime, ForeignKey, Index, Integer, JSON, Numeric, String, Text, Time
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class Receipt(Base):
    __tablename__ = "receipts"
    __table_args__ = (
        Index("ix_receipts_user_created", "user_id", "created_at"),
        Index("ix_receipts_user_hash", "user_id", "file_hash"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    stored_file_path: Mapped[str] = mapped_column(String(512), nullable=False, unique=True)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_type: Mapped[str] = mapped_column(String(50), nullable=False)
    file_size: Mapped[int] = mapped_column(Integer, nullable=False)
    file_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)

    processing_status: Mapped[str] = mapped_column(String(40), default="pending", nullable=False, index=True)
    review_status: Mapped[str] = mapped_column(String(40), default="needs_review", nullable=False, index=True)
    processing_error: Mapped[str | None] = mapped_column(Text, nullable=True)

    # OCR & Extraction
    raw_ocr_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    ocr_metadata: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    overall_confidence: Mapped[Decimal | None] = mapped_column(Numeric(5, 4), nullable=True)

    merchant_name: Mapped[str | None] = mapped_column(String(200), nullable=True, index=True)
    merchant_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    merchant_phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    receipt_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    receipt_time: Mapped[time | None] = mapped_column(Time, nullable=True)
    invoice_number: Mapped[str | None] = mapped_column(String(100), nullable=True)

    subtotal: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    tax_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    discount_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    total_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    currency: Mapped[str | None] = mapped_column(String(10), nullable=True)
    payment_method: Mapped[str | None] = mapped_column(String(50), nullable=True)

    extracted_line_items: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON, nullable=True)
    uncertain_fields: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    user = relationship("User", back_populates="receipts")
    purchase = relationship("Purchase", back_populates="receipt", uselist=False)
    processing_jobs = relationship("ProcessingJob", back_populates="receipt", cascade="all, delete-orphan")
