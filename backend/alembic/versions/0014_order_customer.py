"""Associate storefront orders with the authenticated customer."""
from alembic import op
import sqlalchemy as sa

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("customer_user_id", sa.Integer(), nullable=True))
    op.create_foreign_key("fk_orders_customer_user_id", "orders", "users", ["customer_user_id"], ["id"], ondelete="SET NULL")
    op.create_index("ix_orders_customer_user_id", "orders", ["customer_user_id"])


def downgrade() -> None:
    op.drop_index("ix_orders_customer_user_id", table_name="orders")
    op.drop_constraint("fk_orders_customer_user_id", "orders", type_="foreignkey")
    op.drop_column("orders", "customer_user_id")
