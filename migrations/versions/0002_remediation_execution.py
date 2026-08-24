"""Add persistent controlled-remediation execution fields."""

from alembic import op
import sqlalchemy as sa

revision = "0002_remediation_execution"
down_revision = "0001_initial_incidents"
branch_labels = None
depends_on = None


def upgrade() -> None:
    existing = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("incidents")}
    if "remediation_status" not in existing:
        op.add_column("incidents", sa.Column("remediation_status", sa.String(), nullable=False, server_default="NONE"))
    if "remediation_output" not in existing:
        op.add_column("incidents", sa.Column("remediation_output", sa.String()))
    if "remediation_error" not in existing:
        op.add_column("incidents", sa.Column("remediation_error", sa.String()))
    if "remediation_executed_at" not in existing:
        op.add_column("incidents", sa.Column("remediation_executed_at", sa.DateTime()))


def downgrade() -> None:
    pass
