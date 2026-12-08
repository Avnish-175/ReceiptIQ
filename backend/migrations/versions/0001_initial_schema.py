"""Initial Phase 1-3 schema (users, receipts, purchases, categories, warranties, return policies, reminders).

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-08
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "users" not in existing_tables:
        op.create_table(
            "users",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("name", sa.String(length=120), nullable=False),
            sa.Column("email", sa.String(length=255), nullable=False),
            sa.Column("hashed_password", sa.String(length=255), nullable=False),
            sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_users_email", "users", ["email"], unique=True)

    if "user_settings" not in existing_tables:
        op.create_table(
            "user_settings",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("currency", sa.String(length=10), server_default="INR", nullable=False),
            sa.Column("notification_preferences", sa.JSON(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_user_settings_user_id", "user_settings", ["user_id"], unique=True)

    if "categories" not in existing_tables:
        op.create_table(
            "categories",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=True),
            sa.Column("name", sa.String(length=80), nullable=False),
            sa.Column("color", sa.String(length=20), server_default="#6366f1", nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("user_id", "name", name="uq_categories_user_name"),
        )
        op.create_index("ix_categories_user_id", "categories", ["user_id"], unique=False)

    if "receipts" not in existing_tables:
        op.create_table(
            "receipts",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("original_filename", sa.String(length=255), nullable=False),
            sa.Column("stored_filename", sa.String(length=255), nullable=False),
            sa.Column("stored_file_path", sa.String(length=512), nullable=False),
            sa.Column("mime_type", sa.String(length=100), nullable=False),
            sa.Column("file_type", sa.String(length=50), nullable=False),
            sa.Column("file_size", sa.Integer(), nullable=False),
            sa.Column("file_hash", sa.String(length=64), nullable=True),
            sa.Column("processing_status", sa.String(length=40), server_default="pending", nullable=False),
            sa.Column("review_status", sa.String(length=40), server_default="needs_review", nullable=False),
            sa.Column("processing_error", sa.Text(), nullable=True),
            sa.Column("raw_ocr_text", sa.Text(), nullable=True),
            sa.Column("ocr_metadata", sa.JSON(), nullable=True),
            sa.Column("overall_confidence", sa.Numeric(precision=5, scale=4), nullable=True),
            sa.Column("merchant_name", sa.String(length=200), nullable=True),
            sa.Column("merchant_address", sa.Text(), nullable=True),
            sa.Column("merchant_phone", sa.String(length=40), nullable=True),
            sa.Column("receipt_date", sa.Date(), nullable=True),
            sa.Column("receipt_time", sa.Time(), nullable=True),
            sa.Column("invoice_number", sa.String(length=100), nullable=True),
            sa.Column("subtotal", sa.Numeric(precision=12, scale=2), nullable=True),
            sa.Column("tax_amount", sa.Numeric(precision=12, scale=2), nullable=True),
            sa.Column("discount_amount", sa.Numeric(precision=12, scale=2), nullable=True),
            sa.Column("total_amount", sa.Numeric(precision=12, scale=2), nullable=True),
            sa.Column("currency", sa.String(length=10), nullable=True),
            sa.Column("payment_method", sa.String(length=50), nullable=True),
            sa.Column("extracted_line_items", sa.JSON(), nullable=True),
            sa.Column("uncertain_fields", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("stored_filename"),
            sa.UniqueConstraint("stored_file_path"),
        )
        op.create_index("ix_receipts_user_id", "receipts", ["user_id"], unique=False)
        op.create_index("ix_receipts_processing_status", "receipts", ["processing_status"], unique=False)
        op.create_index("ix_receipts_review_status", "receipts", ["review_status"], unique=False)
        op.create_index("ix_receipts_merchant_name", "receipts", ["merchant_name"], unique=False)
        op.create_index("ix_receipts_receipt_date", "receipts", ["receipt_date"], unique=False)
        op.create_index("ix_receipts_user_created", "receipts", ["user_id", "created_at"], unique=False)
        op.create_index("ix_receipts_user_hash", "receipts", ["user_id", "file_hash"], unique=False)

    if "processing_jobs" not in existing_tables:
        op.create_table(
            "processing_jobs",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("receipt_id", sa.Integer(), nullable=False),
            sa.Column("job_type", sa.String(length=50), server_default="ocr_extraction", nullable=False),
            sa.Column("status", sa.String(length=40), server_default="pending", nullable=False),
            sa.Column("attempt_count", sa.Integer(), server_default="0", nullable=False),
            sa.Column("error_message", sa.Text(), nullable=True),
            sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["receipt_id"], ["receipts.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_processing_jobs_user_id", "processing_jobs", ["user_id"], unique=False)
        op.create_index("ix_processing_jobs_receipt_id", "processing_jobs", ["receipt_id"], unique=False)
        op.create_index("ix_processing_jobs_status", "processing_jobs", ["status"], unique=False)

    if "purchases" not in existing_tables:
        op.create_table(
            "purchases",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("receipt_id", sa.Integer(), nullable=True),
            sa.Column("category_id", sa.Integer(), nullable=True),
            sa.Column("merchant_name", sa.String(length=200), nullable=False),
            sa.Column("purchase_date", sa.Date(), nullable=False),
            sa.Column("subtotal", sa.Numeric(precision=12, scale=2), server_default="0.00", nullable=False),
            sa.Column("tax", sa.Numeric(precision=12, scale=2), server_default="0.00", nullable=False),
            sa.Column("discount_amount", sa.Numeric(precision=12, scale=2), server_default="0.00", nullable=False),
            sa.Column("total", sa.Numeric(precision=12, scale=2), server_default="0.00", nullable=False),
            sa.Column("currency", sa.String(length=10), server_default="INR", nullable=False),
            sa.Column("payment_method", sa.String(length=50), nullable=True),
            sa.Column("is_category_manual", sa.Boolean(), server_default=sa.text("false"), nullable=False),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["category_id"], ["categories.id"], ondelete="SET NULL"),
            sa.ForeignKeyConstraint(["receipt_id"], ["receipts.id"], ondelete="SET NULL"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("receipt_id", name="uq_purchases_receipt_id"),
        )
        op.create_index("ix_purchases_user_id", "purchases", ["user_id"], unique=False)
        op.create_index("ix_purchases_receipt_id", "purchases", ["receipt_id"], unique=False)
        op.create_index("ix_purchases_category_id", "purchases", ["category_id"], unique=False)
        op.create_index("ix_purchases_merchant_name", "purchases", ["merchant_name"], unique=False)
        op.create_index("ix_purchases_payment_method", "purchases", ["payment_method"], unique=False)
        op.create_index("ix_purchases_user_date", "purchases", ["user_id", "purchase_date"], unique=False)

    if "purchase_items" not in existing_tables:
        op.create_table(
            "purchase_items",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("purchase_id", sa.Integer(), nullable=False),
            sa.Column("item_name", sa.String(length=255), nullable=False),
            sa.Column("quantity", sa.Numeric(precision=10, scale=3), server_default="1.000", nullable=False),
            sa.Column("unit_price", sa.Numeric(precision=12, scale=2), server_default="0.00", nullable=False),
            sa.Column("total_price", sa.Numeric(precision=12, scale=2), server_default="0.00", nullable=False),
            sa.Column("category_id", sa.Integer(), nullable=True),
            sa.ForeignKeyConstraint(["category_id"], ["categories.id"], ondelete="SET NULL"),
            sa.ForeignKeyConstraint(["purchase_id"], ["purchases.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_purchase_items_purchase_id", "purchase_items", ["purchase_id"], unique=False)
        op.create_index("ix_purchase_items_category_id", "purchase_items", ["category_id"], unique=False)

    if "warranties" not in existing_tables:
        op.create_table(
            "warranties",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("purchase_id", sa.Integer(), nullable=False),
            sa.Column("start_date", sa.Date(), nullable=False),
            sa.Column("end_date", sa.Date(), nullable=False),
            sa.Column("duration_months", sa.Integer(), nullable=True),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.ForeignKeyConstraint(["purchase_id"], ["purchases.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_warranties_user_id", "warranties", ["user_id"], unique=False)
        op.create_index("ix_warranties_purchase_id", "warranties", ["purchase_id"], unique=False)
        op.create_index("ix_warranties_user_end_date", "warranties", ["user_id", "end_date"], unique=False)

    if "return_policies" not in existing_tables:
        op.create_table(
            "return_policies",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("purchase_id", sa.Integer(), nullable=False),
            sa.Column("return_deadline", sa.Date(), nullable=False),
            sa.Column("policy_details", sa.Text(), nullable=True),
            sa.ForeignKeyConstraint(["purchase_id"], ["purchases.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_return_policies_user_id", "return_policies", ["user_id"], unique=False)
        op.create_index("ix_return_policies_purchase_id", "return_policies", ["purchase_id"], unique=False)
        op.create_index(
            "ix_return_policies_user_deadline", "return_policies", ["user_id", "return_deadline"], unique=False
        )

    if "reminders" not in existing_tables:
        op.create_table(
            "reminders",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("description", sa.Text(), nullable=True),
            sa.Column("reminder_date", sa.DateTime(timezone=True), nullable=False),
            sa.Column("is_completed", sa.Boolean(), server_default=sa.text("false"), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_reminders_user_id", "reminders", ["user_id"], unique=False)
        op.create_index("ix_reminders_user_date", "reminders", ["user_id", "reminder_date"], unique=False)


def downgrade() -> None:
    op.drop_table("reminders")
    op.drop_table("return_policies")
    op.drop_table("warranties")
    op.drop_table("purchase_items")
    op.drop_table("purchases")
    op.drop_table("processing_jobs")
    op.drop_table("receipts")
    op.drop_table("categories")
    op.drop_table("user_settings")
    op.drop_table("users")
