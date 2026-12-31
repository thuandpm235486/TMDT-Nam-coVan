"""Repair known corrupted local stock notes."""
from alembic import op
import sqlalchemy as sa

revision = "0018"
down_revision = "0017"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    for table in ("inventory_lots", "stock_movements"):
        conn.execute(sa.text(f"UPDATE {table} SET note = :new_note WHERE note = :old_note"),
                     {"new_note": "Tồn kho giả lập cho môi trường local", "old_note": "T?n kho gi? l?p cho m?i tr??ng local"})


def downgrade() -> None:
    # Corrected text is kept on downgrade.
    pass
