"""Create the initial incidents table without overwriting an existing local database."""

from alembic import op
import sqlalchemy as sa

revision = "0001_initial_incidents"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if "incidents" not in sa.inspect(bind).get_table_names():
        op.create_table(
            "incidents",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("title", sa.String()),
            sa.Column("status", sa.String(), nullable=False, server_default="DETECTED"),
            sa.Column("severity", sa.String(), nullable=False, server_default="SEV-3"),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("resolved_at", sa.DateTime()),
            sa.Column("evidence", sa.JSON()),
            sa.Column("ai_root_cause", sa.String()),
            sa.Column("confidence_score", sa.Integer()),
            sa.Column("remediation_action", sa.String()),
            sa.Column("requires_human_approval", sa.Boolean(), nullable=False, server_default=sa.false()),
        )
        op.create_index("ix_incidents_id", "incidents", ["id"])
        op.create_index("ix_incidents_title", "incidents", ["title"])
        return

    # The platform existed before Alembic was introduced.  Adopt an existing
    # deployment safely by adding only columns that were part of its pre-Alembic
    # incident schema, then record this baseline revision.
    existing = {column["name"] for column in sa.inspect(bind).get_columns("incidents")}
    columns = {
        "remediation_action": sa.Column("remediation_action", sa.String()),
        "requires_human_approval": sa.Column(
            "requires_human_approval", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
    }
    for name, column in columns.items():
        if name not in existing:
            op.add_column("incidents", column)


def downgrade() -> None:
    # Existing data is intentionally never dropped by this lightweight migration path.
    pass
