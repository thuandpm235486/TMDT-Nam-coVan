"use client";

import { hasPermission } from "@/features/auth/permissions";
import { useSession } from "@/features/auth/hooks/useSession";
import { OrdersView } from "@/features/orders/components/OrdersView";

export default function OrdersPage() {
  const { user } = useSession();
  const permissions = user?.permissions ?? [];
  if (!hasPermission(permissions, "orders", "view")) {
    return <p className="text-gray-500">Bạn không có quyền xem đơn hàng.</p>;
  }
  return (
    <OrdersView
      canCreate={hasPermission(permissions, "orders", "create")}
      canUpdate={hasPermission(permissions, "orders", "update")}
      canShip={hasPermission(permissions, "orders", "ship")}
      canCancel={hasPermission(permissions, "orders", "cancel")}
      canSetPrice={hasPermission(permissions, "ecom", "update")}
      canDelete={hasPermission(permissions, "orders", "delete")}
    />
  );
}
