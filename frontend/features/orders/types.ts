export type ActionResult = { ok: true } | { ok: false; error: string };

export type OrderType = "b2c" | "b2b";
export type OrderStatus = "pending" | "confirmed" | "shipping" | "completed" | "cancelled";
export type ShippingCarrier = "ghn" | "ghtk";

export interface OrderLotAllocationDto {
  id: number;
  lot_id: number;
  lot_code: string;
  quantity: string | number;
  status: string;
}

export interface OrderItemDto {
  id: number;
  product_id: number;
  sku: string;
  product_name: string;
  unit: string;
  quantity: string | number;
  unit_price: string | number;
  line_total: string | number;
  position: number;
  allocations: OrderLotAllocationDto[];
}

export interface OrderDto {
  id: number;
  order_code: string;
  order_type: OrderType;
  order_type_label: string;
  status: OrderStatus;
  status_label: string;
  customer_name: string;
  customer_phone: string | null;
  shipping_address: string | null;
  shipping_fee_estimate: string | number | null;
  shipping_weight_grams: number | null;
  shipping_weight_estimated: boolean | null;
  shipping_eta_min_days: number | null;
  shipping_eta_max_days: number | null;
  shipping_carrier: ShippingCarrier | null;
  shipping_carrier_label: string | null;
  total_amount: string | number;
  note: string | null;
  created_by_id: number;
  confirmed_by_id: number | null;
  confirmed_at: string | null;
  shipped_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItemDto[];
}

export interface OrderLotAllocation {
  id: number;
  lotId: number;
  lotCode: string;
  quantity: number;
  status: string;
}

export interface OrderItem {
  id: number;
  productId: number;
  sku: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  position: number;
  allocations: OrderLotAllocation[];
}

export interface Order {
  id: number;
  orderCode: string;
  orderType: OrderType;
  orderTypeLabel: string;
  status: OrderStatus;
  statusLabel: string;
  customerName: string;
  customerPhone: string | null;
  shippingAddress: string | null;
  shippingFeeEstimate: number | null;
  shippingWeightGrams: number | null;
  shippingWeightEstimated: boolean | null;
  shippingEtaMinDays: number | null;
  shippingEtaMaxDays: number | null;
  shippingCarrier: ShippingCarrier | null;
  shippingCarrierLabel: string | null;
  totalAmount: number;
  note: string | null;
  createdById: number;
  confirmedById: number | null;
  confirmedAt: string | null;
  shippedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface OrderProductOptionDto {
  id: number;
  sku: string;
  name: string;
  unit: string;
  available_quantity: string | number | null;
}

export interface OrderProductOption {
  id: number;
  sku: string;
  name: string;
  unit: string;
  availableQuantity: number | null;
}

export interface OrderPriceTier {
  minQty: number;
  tier1: number;
}

export interface OrderProductPrice {
  retailPrice: number;
  b2bTiers: OrderPriceTier[];
}

export interface OrderCreateInput {
  orderType: OrderType;
  customerName: string;
  customerPhone: string | null;
  shippingAddress: string | null;
  note: string | null;
  items: { productId: number; quantity: number; unitPrice: number }[];
}
