"""Limit sales catalog access and repair the local warehouse name."""
from alembic import op
import sqlalchemy as sa

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    conn.execute(sa.text("DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE code = 'sales_cs') AND module = 'ecom' AND action IN ('create', 'update', 'delete')"))
    conn.execute(sa.text("UPDATE warehouses SET name = :name WHERE code = :code AND name = :old_name"),
                 {"name": "Kho Mộc Chi Thảo", "code": "MCT-DEMO", "old_name": "Kho demo local M?c Chi Th?o"})


def downgrade() -> None:
    conn = op.get_bind()
    role_id = conn.execute(sa.text("SELECT id FROM roles WHERE code = 'sales_cs'")).scalar()
    if role_id is not None:
        for action in ("create", "update"):
            conn.execute(sa.text("INSERT INTO role_permissions (role_id, module, action) VALUES (:id, 'ecom', :action)"), {"id": role_id, "action": action})
