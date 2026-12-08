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


def _has_fk(fks: list[dict], name: str, constrained_cols: list[str], referred_table: str) -> bool:
    for fk in fks:
        if fk.get("name") == name:
            return True
        if fk.get("constrained_columns") == constrained_cols and fk.get("referred_table") == referred_table:
            return True
    return False


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    # --- warranties ---
    warranty_cols = {c["name"] for c in inspector.get_columns("warranties")}
    warranty_indexes = {idx["name"] for idx in inspector.get_indexes("warranties")}
    warranty_fks = inspector.get_foreign_keys("warranties")

    if "purchase_item_id" not in warranty_cols:
        op.add_column("warranties", sa.Column("purchase_item_id", sa.Integer(), nullable=True))

    if "ix_warranties_purchase_item_id" not in warranty_indexes:
        op.create_index("ix_warranties_purchase_item_id", "warranties", ["purchase_item_id"])

    if not _has_fk(warranty_fks, "fk_warranties_purchase_item_id", ["purchase_item_id"], "purchase_items"):
        op.create_foreign_key(
            "fk_warranties_purchase_item_id",
            "warranties",
            "purchase_items",
            ["purchase_item_id"],
            ["id"],
            ondelete="SET NULL",
        )

    # --- reminders ---
    reminder_cols = {c["name"] for c in inspector.get_columns("reminders")}
    reminder_indexes = {idx["name"] for idx in inspector.get_indexes("reminders")}
    reminder_fks = inspector.get_foreign_keys("reminders")

    if "purchase_id" not in reminder_cols:
        op.add_column("reminders", sa.Column("purchase_id", sa.Integer(), nullable=True))
    if "warranty_id" not in reminder_cols:
        op.add_column("reminders", sa.Column("warranty_id", sa.Integer(), nullable=True))
    if "return_policy_id" not in reminder_cols:
        op.add_column("reminders", sa.Column("return_policy_id", sa.Integer(), nullable=True))
    if "is_auto_generated" not in reminder_cols:
        op.add_column(
            "reminders",
            sa.Column("is_auto_generated", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        )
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

    if "ix_reminders_purchase_id" not in reminder_indexes:
        op.create_index("ix_reminders_purchase_id", "reminders", ["purchase_id"])
    if "ix_reminders_warranty_id" not in reminder_indexes:
        op.create_index("ix_reminders_warranty_id", "reminders", ["warranty_id"])
    if "ix_reminders_return_policy_id" not in reminder_indexes:
        op.create_index("ix_reminders_return_policy_id", "reminders", ["return_policy_id"])
    if "ix_reminders_is_auto_generated" not in reminder_indexes:
        op.create_index("ix_reminders_is_auto_generated", "reminders", ["is_auto_generated"])

    if not _has_fk(reminder_fks, "fk_reminders_purchase_id", ["purchase_id"], "purchases"):
        op.create_foreign_key(
            "fk_reminders_purchase_id",
            "reminders",
            "purchases",
            ["purchase_id"],
            ["id"],
            ondelete="CASCADE",
        )
    if not _has_fk(reminder_fks, "fk_reminders_warranty_id", ["warranty_id"], "warranties"):
        op.create_foreign_key(
            "fk_reminders_warranty_id",
            "reminders",
            "warranties",
            ["warranty_id"],
            ["id"],
            ondelete="CASCADE",
        )
    if not _has_fk(reminder_fks, "fk_reminders_return_policy_id", ["return_policy_id"], "return_policies"):
        op.create_foreign_key(
            "fk_reminders_return_policy_id",
            "reminders",
            "return_policies",
            ["return_policy_id"],
            ["id"],
            ondelete="CASCADE",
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
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    reminder_indexes = {idx["name"] for idx in inspector.get_indexes("reminders")}
    reminder_fk_names = {fk["name"] for fk in inspector.get_foreign_keys("reminders") if fk.get("name")}
    reminder_cols = {c["name"] for c in inspector.get_columns("reminders")}

    for idx_name in (
        "uq_reminders_return_policy_interval",
        "uq_reminders_warranty_interval",
        "ix_reminders_is_auto_generated",
        "ix_reminders_return_policy_id",
        "ix_reminders_warranty_id",
        "ix_reminders_purchase_id",
    ):
        if idx_name in reminder_indexes:
            op.drop_index(idx_name, table_name="reminders")

    for fk_name in (
        "fk_reminders_return_policy_id",
        "fk_reminders_warranty_id",
        "fk_reminders_purchase_id",
    ):
        if fk_name in reminder_fk_names:
            op.drop_constraint(fk_name, "reminders", type_="foreignkey")

    for col_name in (
        "updated_at",
        "created_at",
        "notified_at",
        "notification_status",
        "interval_days",
        "source_type",
        "is_auto_generated",
        "return_policy_id",
        "warranty_id",
        "purchase_id",
    ):
        if col_name in reminder_cols:
            op.drop_column("reminders", col_name)

    warranty_indexes = {idx["name"] for idx in inspector.get_indexes("warranties")}
    warranty_fk_names = {fk["name"] for fk in inspector.get_foreign_keys("warranties") if fk.get("name")}
    warranty_cols = {c["name"] for c in inspector.get_columns("warranties")}

    if "fk_warranties_purchase_item_id" in warranty_fk_names:
        op.drop_constraint("fk_warranties_purchase_item_id", "warranties", type_="foreignkey")
    if "ix_warranties_purchase_item_id" in warranty_indexes:
        op.drop_index("ix_warranties_purchase_item_id", table_name="warranties")
    if "purchase_item_id" in warranty_cols:
        op.drop_column("warranties", "purchase_item_id")
