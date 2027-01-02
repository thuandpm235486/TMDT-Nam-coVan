"""Anonymous storefront session statistics."""
from alembic import op
import sqlalchemy as sa

revision = "0021"
down_revision = "0020"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("store_visits", sa.Column("id", sa.String(36), primary_key=True),
                    sa.Column("channel", sa.String(20), nullable=False),
                    sa.Column("demo", sa.Boolean, nullable=False),
                    sa.Column("converted", sa.Boolean, nullable=False),
                    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))


def downgrade():
    op.drop_table("store_visits")
