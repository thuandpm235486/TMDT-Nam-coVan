"""Add featured selection and project-local product image storage."""
from alembic import op
import sqlalchemy as sa

revision = "0019"
down_revision = "0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("ecom_products", sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.execute("UPDATE ecom_products SET is_featured = true WHERE slug IN ('nam-linh-chi-do-nguyen-tai', 'nam-linh-chi-do-thai-lat', 'tra-tui-loc-nam-linh-chi-do', 'hop-qua-suc-khoe')")
    op.create_table("product_images", sa.Column("id", sa.String(32), primary_key=True),
                    sa.Column("media_type", sa.String(30), nullable=False), sa.Column("data", sa.LargeBinary(), nullable=False),
                    sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
                    sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))


def downgrade() -> None:
    op.drop_table("product_images")
    op.drop_column("ecom_products", "is_featured")
