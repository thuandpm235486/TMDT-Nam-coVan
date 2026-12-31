"""Store the delivery choice and the estimated fee at checkout."""
from alembic import op
import sqlalchemy as sa

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("shipping_method", sa.String(20), nullable=True))
    op.add_column("orders", sa.Column("shipping_fee_estimate", sa.Numeric(14, 2), nullable=True))


def downgrade() -> None:
    op.drop_column("orders", "shipping_fee_estimate")
    op.drop_column("orders", "shipping_method")
