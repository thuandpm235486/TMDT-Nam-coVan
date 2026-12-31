"""Hang so RBAC theo SRS muc 3.4 / FR-ERP-19."""

# 6 cot cua ma tran phan quyen trong SRS
MODULES = ["ecom", "orders", "batch", "warehouse", "hr", "trace", "finance"]
# FR-ERP-19: Xem/Tao/Sua/Xoa/Duyet/Xuat Excel
ACTIONS = ["view", "create", "update", "delete", "approve", "export"]

# 6 vai tro chuan (code, ten hien thi)
ROLES = [
    ("customer", "Khách hàng"),
    ("super_admin", "Chủ shop"),
    ("warehouse_keeper", "Nhân viên kho"),
    ("sales_cs", "Nhân viên bán hàng"),
    ("accountant_qc", "Nhân viên kế toán"),
]

# ---------------------------------------------------------------------------------------------
# BẢN NHÁP quyền mặc định, suy ra từ ma trận trong SRS (Sơ đồ 6). CHỜ MENTOR XÁC NHẬN.
#   FULL = ô ghi "FULL"  -> cấp đủ 6 hành động
#   VIEW = ô có chữ khác (Xem, Duyệt, Ca/KPI, In QR...) -> tạm cấp mỗi quyền "view"
#   ô "—" -> không có dòng nào
# SRS chưa nói rõ từng ô (ví dụ "Duyệt") ứng với hành động nào, nên chưa đoán thêm.
# Chỉ áp dụng cho vai trò CHƯA có dòng quyền nào trong DB; sửa bảng role_permissions là có hiệu lực.
# ---------------------------------------------------------------------------------------------
FULL = "FULL"
VIEW = "VIEW"

DRAFT_MATRIX: dict[str, dict[str, str]] = {
    "customer": {},
    "super_admin": {m: FULL for m in MODULES},
    "warehouse_keeper": {"ecom": VIEW, "warehouse": FULL},
    "sales_cs": {"ecom": FULL, "warehouse": VIEW},
    "accountant_qc": {"ecom": VIEW, "warehouse": VIEW},
}

# Quyền mặc định của shop: mỗi tác vụ được kiểm tra ở API và giao diện.
ROLE_GRANTS = {
    "warehouse_keeper": {"orders": ["view", "ship"], "warehouse": ["view", "create", "update"]},
    "sales_cs": {"orders": ["view", "create", "update"], "ecom": ["view"], "warehouse": ["view"]},
    "accountant_qc": {"orders": ["view"]},
}

# Tài khoản dev (chỉ tạo khi SEED_DEV_USERS=true): (email, họ tên, role_code)
DEV_USERS = [
    ("kho@mocchithao.example.com", "Nhân viên kho", "warehouse_keeper"),
    ("banhang@mocchithao.example.com", "Nhân viên bán hàng", "sales_cs"),
    ("ketoan@mocchithao.example.com", "Nhân viên kế toán", "accountant_qc"),
]
