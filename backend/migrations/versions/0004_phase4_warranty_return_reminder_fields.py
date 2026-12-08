"""Phase 4: warranty purchase_item_id and reminder source/notification fields.

Revision ID: 0004_phase4_warranties_reminders
Revises: 0001_initial_schema
Create Date: 2026-12-08
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = "0004_phase4_warranties_reminders"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    warranty_cols = {c["name"] for c in inspector.get_columns("warranties")}
    if "purchase_item_id" not in warranty_cols:
        op.add_column(
            "warranties",
            sa.Column("purchase_item_id", sa.Integer(), nullable=True),
        )
        op.create_index("ix_warranties_purchase_item_id", "warranties", ["purchase_item_id"])
        op.create_foreign_key(
            "fk_warranties_purchase_item_id",
            "warranties",
            "purchase_items",
            ["purchase_item_id"],
            ["id"],
            ondelete="SET NULL",
        )

    reminder_cols = {c["name"] for c in inspector.get_columns("reminders")}
    reminder_indexes = {idx["name"] for idx in inspector.get_indexes("reminders")}

    if "purchase_id" not in reminder_cols:
        op.add_column("reminders", sa.Column("purchase_id", sa.Integer(), nullable=True))
        op.create_index("ix_reminders_purchase_id", "reminders", ["purchase_id"])
        op.create_foreign_key(
            "fk_reminders_purchase_id",
            "reminders",
            "purchases",
            ["purchase_id"],
            ["id"],
            ondelete="CASCADE",
        )

    if "warranty_id" not in reminder_cols:
        op.add_column("reminders", sa.Column("warranty_id", sa.Integer(), nullable=True))
        op.create_index("ix_reminders_warranty_id", "reminders", ["warranty_id"])
        op.create_foreign_key(
            "fk_reminders_warranty_id",
            "reminders",
            "warranties",
            ["warranty_id"],
            ["id"],
            ondelete="CASCADE",
        )

    if "return_policy_id" not in reminder_cols:
        op.add_column("reminders", sa.Column("return_policy_id", sa.Integer(), nullable=True))
        op.create_index("ix_reminders_return_policy_id", "reminders", ["return_policy_id"])
        op.create_foreign_key(
            "fk_reminders_return_policy_id",
            "reminders",
            "return_policies",
            ["return_policy_id"],
            ["id"],
            ondelete="CASCADE",
        )

    if "is_auto_generated" not in reminder_cols:
        op.add_column(
            "reminders",
            sa.Column("is_auto_generated", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        )
        op.create_index("ix_reminders_is_auto_generated", "reminders", ["is_auto_generated"])

    if "source_type" not in reminder_cols:
        op.add_column("reminders", sa.Column("source_type", sa.String(length=32), nullable=True))
    if "interval_days" not in reminder_cols:
        op.add_column("reminders", sa.Column("interval_days", sa.Integer(), nullable=True))
    if "notification_status" not in reminder_cols:
        op.add_column(
            "reminders",
            sa.Column("notification_status", sa.String(length=32), server_default="pending", nullable=False),
        )
    if "notified_at" not in reminder_cols:
        op.add_column("reminders", sa.Column("notified_at", sa.DateTime(timezone=True), nullable=True))
    if "created_at" not in reminder_cols:
        op.add_column(
            "reminders",
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )
    if "updated_at" not in reminder_cols:
        op.add_column(
            "reminders",
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )

    if "uq_reminders_warranty_interval" not in reminder_indexes:
        op.create_index(
            "uq_reminders_warranty_interval",
            "reminders",
            ["warranty_id", "interval_days"],
            unique=True,
            postgresql_where=sa.text("warranty_id IS NOT NULL AND is_auto_generated = true"),
        )
    if "uq_reminders_return_policy_interval" not in reminder_indexes:
        op.create_index(
            "uq_reminders_return_policy_interval",
            "reminders",
            ["return_policy_id", "interval_days"],
            unique=True,
            postgresql_where=sa.text("return_policy_id IS NOT NULL AND is_auto_generated = true"),
        )


def downgrade() -> None:
    op.drop_index("uq_reminders_return_policy_interval", table_name="reminders")
    op.drop_index("uq_reminders_warranty_interval", table_name="reminders")

    op.drop_constraint("fk_reminders_return_policy_id", "reminders", type_="foreignkey")
    op.drop_constraint("fk_reminders_warranty_id", "reminders", type_="foreignkey")
    op.drop_constraint("fk_reminders_purchase_id", "reminders", type_="foreignkey")

    op.drop_index("ix_reminders_is_auto_generated", table_name="reminders")
    op.drop_index("ix_reminders_return_policy_id", table_name="reminders")
    op.drop_index("ix_reminders_warranty_id", table_name="reminders")
    op.drop_index("ix_reminders_purchase_id", table_name="reminders")

    op.drop_column("reminders", "updated_at")
    op.drop_column("reminders", "created_at")
    op.drop_column("reminders", "notified_at")
    op.drop_column("reminders", "notification_status")
    op.drop_column("reminders", "interval_days")
    op.drop_column("reminders", "source_type")
    op.drop_column("reminders", "is_auto_generated")
    op.drop_column("reminders", "return_policy_id")
    op.drop_column("reminders", "warranty_id")
    op.drop_column("reminders", "purchase_id")

    op.drop_constraint("fk_warranties_purchase_item_id", "warranties", type_="foreignkey")
    op.drop_index("ix_warranties_purchase_item_id", table_name="warranties")
    op.drop_column("warranties", "purchase_item_id")
