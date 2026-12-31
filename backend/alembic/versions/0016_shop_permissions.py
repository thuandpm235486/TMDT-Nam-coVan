"""Separate order permissions and repair corrupted shop account labels."""
from alembic import op
import sqlalchemy as sa

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None

GRANTS = {
    "warehouse_keeper": {"orders": ("view", "ship"), "warehouse": ("view", "create", "update")},
    "sales_cs": {"orders": ("view", "create", "update"), "ecom": ("view", "create", "update"), "warehouse": ("view",)},
    "accountant_qc": {"orders": ("view",)},
}


def upgrade() -> None:
    conn = op.get_bind()
    for role_code, grants in GRANTS.items():
        role_id = conn.execute(sa.text("SELECT id FROM roles WHERE code = :code"), {"code": role_code}).scalar()
        if role_id is None:
            continue
        conn.execute(sa.text("DELETE FROM role_permissions WHERE role_id = :id"), {"id": role_id})
        for module, actions in grants.items():
            for action in actions:
                conn.execute(sa.text("INSERT INTO role_permissions (role_id, module, action) VALUES (:id, :module, :action)"),
                             {"id": role_id, "module": module, "action": action})
    labels = {"super_admin": "Chủ shop", "warehouse_keeper": "Nhân viên kho",
              "sales_cs": "Nhân viên bán hàng", "accountant_qc": "Nhân viên kế toán"}
    for code, label in labels.items():
        conn.execute(sa.text("UPDATE roles SET name = :name WHERE code = :code AND name LIKE '%?%'"), {"name": label, "code": code})
    names = {"admin@mocchithao.example.com": "Chủ shop", "kho@mocchithao.example.com": "Nhân viên kho",
             "banhang@mocchithao.example.com": "Nhân viên bán hàng", "ketoan@mocchithao.example.com": "Nhân viên kế toán"}
    for email, name in names.items():
        conn.execute(sa.text("UPDATE users SET full_name = :name WHERE email = :email AND full_name LIKE '%?%'"), {"name": name, "email": email})


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(sa.text("DELETE FROM role_permissions WHERE module = 'orders' AND role_id IN (SELECT id FROM roles WHERE code IN ('warehouse_keeper', 'sales_cs', 'accountant_qc'))"))
