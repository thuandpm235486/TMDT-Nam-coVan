"""Store delivery estimate and carrier choice for each order."""
from alembic import op
import sqlalchemy as sa

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("shipping_weight_grams", sa.Integer(), nullable=True))
    op.add_column("orders", sa.Column("shipping_weight_estimated", sa.Boolean(), nullable=True))
    op.add_column("orders", sa.Column("shipping_eta_min_days", sa.Integer(), nullable=True))
    op.add_column("orders", sa.Column("shipping_eta_max_days", sa.Integer(), nullable=True))
    op.add_column("orders", sa.Column("shipping_carrier", sa.String(20), nullable=True))


def downgrade() -> None:
    for col in ("shipping_carrier", "shipping_eta_max_days", "shipping_eta_min_days", "shipping_weight_estimated", "shipping_weight_grams"):
        op.drop_column("orders", col)
