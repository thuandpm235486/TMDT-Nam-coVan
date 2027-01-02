"""Split sales, dispatch and accounting access in existing databases."""
from alembic import op
from sqlalchemy import text

revision = "0022"
down_revision = "0021"
branch_labels = None
depends_on = None

OLD = [("warehouse_keeper", "orders", "view"), ("warehouse_keeper", "orders", "ship"),
       ("sales_cs", "warehouse", "view"), ("accountant_qc", "orders", "view")]
NEW = [("warehouse_keeper", "warehouse", "dispatch"), ("accountant_qc", "finance", "view")]


def change(remove, add):
    conn = op.get_bind()
    for role, module, action in remove:
        conn.execute(text("DELETE FROM role_permissions WHERE role_id=(SELECT id FROM roles WHERE code=:role) "
                          "AND module=:module AND action=:action"), dict(role=role, module=module, action=action))
    for role, module, action in add:
        conn.execute(text("INSERT INTO role_permissions(role_id,module,action) SELECT id,:module,:action "
                          "FROM roles WHERE code=:role ON CONFLICT DO NOTHING"), dict(role=role, module=module, action=action))


def upgrade():
    change(OLD, NEW)


def downgrade():
    change(NEW, OLD)
