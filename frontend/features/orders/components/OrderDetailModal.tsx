"use client";

import { useEffect, useRef, useState } from "react";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { useSession } from "@/features/auth/hooks/useSession";
import { apiRequest, errorMessage } from "@/shared/http";
import type { ActionResult, Order, ShippingCarrier } from "../types";

export interface OrderDetailModalProps {
  order: Order;
  canUpdate: boolean;
  canShip: boolean;
  canCancel: boolean;
  onConfirm: (id: number) => Promise<ActionResult>;
  onShip: (id: number, carrier: ShippingCarrier) => Promise<ActionResult>;
  onComplete: (id: number) => Promise<ActionResult>;
  onCancel: (id: number) => Promise<ActionResult>;
  onClose: () => void;
}

export function OrderDetailModal({
  order,
  canUpdate,
  canShip,
  canCancel,
  onConfirm,
  onShip,
  onComplete,
  onCancel,
  onClose,
}: OrderDetailModalProps) {
  const [busy, setBusy] = useState(false);
  const showLots = useSession().user?.permissions.includes("warehouse:view");
  const [carriers, setCarriers] = useState<{ code: ShippingCarrier; label: string }[]>([]);
  const [carrier, setCarrier] = useState<ShippingCarrier | "">("");
  const [carrierError, setCarrierError] = useState("");
  const inFlight = useRef(false);

  useEffect(() => {
    if (!canShip || order.status !== "confirmed") return;
    let active = true;
    apiRequest<{ code: ShippingCarrier; label: string }[]>("GET", "/orders/shipping-carriers")
      .then((data) => { if (active) setCarriers(data); })
      .catch((error) => { if (active) setCarrierError(errorMessage(error)); });
    return () => { active = false; };
  }, [canShip, order.status]);

  async function runAction(fn: (id: number) => Promise<ActionResult>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const result = await fn(order.id);
      if (result.ok) onClose();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal title={`Chi tiết đơn ${order.orderCode}`} onClose={onClose} className="max-w-3xl">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-4">
          <div>
            <div className="text-xs text-slate-500">Khách hàng</div>
            <div className="font-semibold text-slate-900">{order.customerName}</div>
            {order.customerPhone && <div className="text-xs text-slate-500">{order.customerPhone}</div>}
          </div>
          <div>
            <div className="text-xs text-slate-500">Loại đơn</div>
            <div className="font-medium text-slate-900">{order.orderTypeLabel}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Trạng thái</div>
            <Badge variant={order.status === "completed" ? "success" : "brand"}>
              {order.statusLabel}
            </Badge>
          </div>
          <div>
            <div className="text-xs text-slate-500">Tiền sản phẩm</div>
            <div className="font-bold tabular-nums text-slate-900">
              {order.totalAmount.toLocaleString("vi-VN")} đ
            </div>
          </div>
        </div>

        {order.shippingAddress && (
          <div className="text-xs text-slate-600">
            <strong>Địa chỉ giao:</strong> {order.shippingAddress}
          </div>
        )}
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-700">
          <p><strong>Đơn vị vận chuyển:</strong> {order.shippingCarrierLabel ?? "Chưa chọn"}</p>
          {order.shippingWeightGrams !== null && <p className="mt-1"><strong>Khối lượng tính phí:</strong> {(order.shippingWeightGrams / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 3 })} kg {order.shippingWeightEstimated ? "(có quy cách tạm tính 0,5 kg)" : ""}</p>}
          {order.shippingFeeEstimate !== null && <p className="mt-1"><strong>Phí giao dự kiến:</strong> {order.shippingFeeEstimate.toLocaleString("vi-VN")} đ · <strong>Tổng dự kiến:</strong> {(order.totalAmount + order.shippingFeeEstimate).toLocaleString("vi-VN")} đ</p>}
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2">Sản phẩm</th>
                <th className="px-3 py-2 text-right">SL</th>
                <th className="px-3 py-2 text-right">Đơn giá</th>
                <th className="px-3 py-2 text-right">Thành tiền</th>
                {showLots && <th className="px-3 py-2">Phân bổ lô kho (FEFO)</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-900">{item.productName}</div>
                    <div className="font-mono text-slate-500">{item.sku}</div>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {item.quantity.toLocaleString("vi-VN")} {item.unit}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {item.unitPrice.toLocaleString("vi-VN")} đ
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {item.lineTotal.toLocaleString("vi-VN")} đ
                  </td>
                  {showLots && <td className="px-3 py-2">
                    {item.allocations.length === 0 ? (
                      <span className="text-slate-400">Chưa giữ chỗ</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {item.allocations.map((a) => (
                          <span
                            key={a.id}
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px]"
                          >
                            {a.lotCode}: {a.quantity} ({a.status === "issued" ? "Đã xuất" : a.status === "released" ? "Đã hủy" : "Giữ chỗ"})
                          </span>
                        ))}
                      </div>
                    )}
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {order.status === "confirmed" && !canShip && <p role="status" className="rounded-lg border border-copper/30 bg-cream px-3 py-2 text-sm leading-relaxed text-forest-dark">Đơn đã được xác nhận và giữ hàng. Nhân viên kho hoặc chủ shop sẽ thực hiện bước xuất kho giao hàng.</p>}
        {order.status === "pending" && !canUpdate && <p role="status" className="rounded-lg border border-copper/30 bg-cream px-3 py-2 text-sm leading-relaxed text-forest-dark">Đơn đang chờ nhân viên bán hàng hoặc chủ shop xác nhận.</p>}
        {order.status === "shipping" && !canUpdate && <p role="status" className="rounded-lg border border-copper/30 bg-cream px-3 py-2 text-sm leading-relaxed text-forest-dark">Đơn đang giao. Nhân viên bán hàng hoặc chủ shop sẽ xác nhận hoàn thành khi giao xong.</p>}
        {canShip && order.status === "confirmed" && <div className="space-y-2 rounded-lg border border-copper/25 bg-cream p-3 text-sm">
          <label htmlFor="shipping-carrier" className="block font-semibold text-forest-dark">Chọn đơn vị vận chuyển trước khi xuất giao</label>
          <select id="shipping-carrier" value={carrier} disabled={busy || carriers.length === 0} onChange={(event) => setCarrier(event.target.value as ShippingCarrier | "")} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900">
            <option value="">{carrierError ? "Không tải được danh sách" : carriers.length ? "Chọn đơn vị vận chuyển" : "Đang tải…"}</option>
            {carriers.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
          {carrierError ? <p role="alert" className="text-mushroom">{carrierError}. Hãy đóng đơn và thử lại.</p> : <p className="text-xs text-slate-700">Thao tác chỉ ghi nhận hãng trong đơn; chưa tạo vận đơn với hãng.</p>}
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap gap-2">
            {canUpdate && order.status === "pending" && (
              <Button disabled={busy} onClick={() => void runAction(onConfirm)}>
                Xác nhận &amp; Giữ chỗ FEFO
              </Button>
            )}
            {canShip && order.status === "confirmed" && (
              <Button disabled={busy || !carrier} onClick={() => { if (carrier) void runAction((id) => onShip(id, carrier)); }}>
                Xuất kho giao hàng (FEFO)
              </Button>
            )}
            {canUpdate && order.status === "shipping" && (
              <Button disabled={busy} onClick={() => void runAction(onComplete)}>
                Hoàn thành đơn
              </Button>
            )}
            {canCancel && (order.status === "pending" || order.status === "confirmed") && (
              <Button
                variant="secondary"
                className="text-red-600"
                disabled={busy}
                onClick={() => void runAction(onCancel)}
              >
                Hủy đơn
              </Button>
            )}
          </div>
          <Button type="button" variant="secondary" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
}
