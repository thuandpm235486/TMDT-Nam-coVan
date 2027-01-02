import type { NavItem } from "./types";

// Thêm trang mới: đổi href từ null sang đường dẫn thật.
export const NAV_ITEMS: readonly NavItem[] = [
  { key: "finance", label: "Báo cáo doanh thu", href: "/admin/revenue", requiredPermission: "finance:view" },
  { key: "dispatch", label: "Phiếu xuất giao", href: "/admin/dispatch", requiredPermission: "warehouse:dispatch" },
  { key: "dashboard", label: "Tổng quan", href: "/admin/dashboard", requiredPermission: null },
  { key: "ecom", label: "Sản phẩm bán hàng", href: "/admin/ecom-products", requiredPermission: "ecom:view" },
  { key: "orders", label: "Đơn hàng", href: "/admin/orders", requiredPermission: "orders:view" },
  { key: "batch", label: "Sản xuất lô", href: "/admin/batches", requiredPermission: "batch:view", hidden: true },
  { key: "warehouse", label: "Kho hàng", href: "/admin/warehouses", requiredPermission: "warehouse:view" },
  { key: "inventory", label: "Tồn kho & Nhập kho", href: "/admin/inventory", requiredPermission: "warehouse:view" },
  { key: "products", label: "Hàng hóa", href: "/admin/products", requiredPermission: "warehouse:view" },
  { key: "hr", label: "Nhân sự", href: "/admin/nhan-su", requiredPermission: "hr:create" },
];

