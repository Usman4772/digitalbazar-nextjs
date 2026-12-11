import { partnerFetch } from "./partner-api";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export type OrderStatus = "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";

export type ShippingAddress = {
  line1: string;
  area: string;
  city: string;
  notes?: string;
  location?: { lat: number; lng: number };
};

export type OrderContact = { fullName: string; phone: string; email?: string };

export type OrderItem = {
  productId: string;
  variantId: string;
  name: string;
  image?: string | null;
  color?: string | null;
  hex?: string | null;
  size: string;
  /** "Size", "Ring size", "Volume"…; null = no options; missing on older orders. */
  optionLabel?: string | null;
  qty: number;
  unitPrice: number;
  listPrice: number;
  lineTotal: number;
};

export type PublicCheckout = {
  id: string;
  shortId?: string;
  duplicate: boolean;
  status: "placed" | "completed" | "cancelled";
  createdAt: string;
  contact: OrderContact;
  shippingAddress: ShippingAddress;
  itemsCount: number;
  subtotal: number;
  deliveryTotal: number;
  total: number;
  payment: { method: string; status: string; amount: number } | null;
  businessOrders: {
    id: string;
    status: OrderStatus;
    business: { name: string; slug: string; logoUrl?: string };
    items: OrderItem[];
    itemsCount: number;
    subtotal: number;
    deliveryFee: number;
    total: number;
  }[];
};

export type ShortItem = {
  productId: string;
  variantId: string;
  name?: string;
  color?: string | null;
  size?: string;
  requested: number;
  available: number;
  reason: "unavailable" | "insufficient_stock";
};

export type CheckoutInput = {
  contact: OrderContact;
  shippingAddress: ShippingAddress;
  items: { productId: string; variantId: string; qty: number }[];
  idempotencyKey: string;
};

export class CheckoutConflictError extends Error {
  constructor(
    message: string,
    public shortItems: ShortItem[],
  ) {
    super(message);
  }
}

async function errorMessage(res: Response) {
  try {
    const data = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) return data.message.join(", ");
    if (data.message) return data.message;
  } catch {
    /* ignore */
  }
  return `Request failed (${res.status})`;
}

export async function placeCheckout(input: CheckoutInput): Promise<PublicCheckout> {
  const partnerToken =
    typeof window !== "undefined" ? localStorage.getItem("sij_partner_token") : null;
  const res = await fetch(`${API_URL}/checkout`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(partnerToken ? { Authorization: `Bearer ${partnerToken}` } : {}),
    },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  if (res.status === 409) {
    const data = (await res.json()) as { message?: string; shortItems?: ShortItem[] };
    throw new CheckoutConflictError(
      data.message ?? "Some items are no longer available",
      data.shortItems ?? [],
    );
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  return res.json() as Promise<PublicCheckout>;
}

export async function fetchCheckout(id: string, phone: string): Promise<PublicCheckout> {
  const res = await fetch(
    `${API_URL}/checkout/${encodeURIComponent(id)}?phone=${encodeURIComponent(phone)}`,
    { cache: "no-store" },
  );
  if (!res.ok) throw new Error(await errorMessage(res));
  return res.json() as Promise<PublicCheckout>;
}

export type OrderTracking = {
  id: string;
  shortId: string;
  status: "placed" | "completed" | "cancelled";
  createdAt?: string;
  itemsCount: number;
  subtotal: number;
  deliveryTotal: number;
  total: number;
  businessOrders: {
    id: string;
    status: OrderStatus;
    statusHistory: { status: OrderStatus; at: string }[];
    business: { name: string; slug: string; logoUrl?: string };
    items: OrderItem[];
    itemsCount: number;
    subtotal: number;
    deliveryFee: number;
    total: number;
  }[];
};

/** Public tracking — no customer phone or address is returned. */
export async function fetchOrderTracking(code: string): Promise<OrderTracking> {
  const res = await fetch(
    `${API_URL}/checkout/track/${encodeURIComponent(code.replace(/^#/, ""))}`,
    { cache: "no-store" },
  );
  if (!res.ok) throw new Error(await errorMessage(res));
  return res.json() as Promise<OrderTracking>;
}

export function checkoutShortId(id: string) {
  return id.slice(-8).toUpperCase();
}

export async function copyText(value: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const field = document.createElement("textarea");
    field.value = value;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "-1000px";
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    return ok;
  } catch {
    return false;
  }
}

/* ---------- Remembered on this device (customers have no login) ---------- */

const ORDERS_KEY = "sij_orders_v1";
const CUSTOMER_KEY = "sij_customer_v1";

export type RememberedOrder = { id: string; phone: string; total: number; at: number };

export function rememberOrder(order: RememberedOrder) {
  try {
    const list = readRememberedOrders().filter((o) => o.id !== order.id);
    localStorage.setItem(ORDERS_KEY, JSON.stringify([order, ...list].slice(0, 20)));
  } catch {
    /* storage full / disabled */
  }
}

export function readRememberedOrders(): RememberedOrder[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(ORDERS_KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed as RememberedOrder[]) : [];
  } catch {
    return [];
  }
}

export type SavedCustomer = {
  fullName: string;
  phone: string;
  email?: string;
  line1: string;
  area: string;
  city: string;
};

export function readSavedCustomer(): SavedCustomer | null {
  try {
    const raw = localStorage.getItem(CUSTOMER_KEY);
    return raw ? (JSON.parse(raw) as SavedCustomer) : null;
  } catch {
    return null;
  }
}

export function saveCustomer(customer: SavedCustomer) {
  try {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer));
  } catch {
    /* ignore */
  }
}

/* ---------- Partner: business orders & analytics ---------- */

export type PartnerOrderItem = OrderItem & {
  discount: { type: string; value: number };
  unitCost: number;
  lineCost: number;
};

/** Pending orders redact phone / street / pin until the partner accepts. */
export type PartnerOrderContact = {
  fullName: string;
  phone: string | null;
  email?: string | null;
};

export type PartnerShippingAddress = {
  line1: string | null;
  area: string | null;
  city: string;
  notes?: string | null;
  location?: { lat: number; lng: number } | null;
};

export type PartnerOrder = {
  id: string;
  checkoutId: string;
  customerId: string;
  businessId: string;
  businessSnapshot: { name: string; slug: string; logoUrl?: string };
  fulfillmentDetailsUnlocked: boolean;
  contact: PartnerOrderContact;
  shippingAddress: PartnerShippingAddress;
  items: PartnerOrderItem[];
  itemsCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  costTotal: number;
  commissionPercent: number;
  platformFee: number;
  profit: number;
  status: OrderStatus;
  nextStatus: OrderStatus | null;
  acceptedAt: string | null;
  statusHistory: { status: OrderStatus; at: string }[];
  createdAt: string;
  updatedAt: string;
};

export type PartnerOrderList = {
  items: PartnerOrder[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
  statusCounts: Partial<Record<OrderStatus, number>>;
};

export function fetchPartnerOrders(query: {
  businessId: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<PartnerOrderList> {
  const params = new URLSearchParams({ businessId: query.businessId });
  if (query.status) params.set("status", query.status);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  return partnerFetch(`/business-orders?${params}`);
}

export function fetchPartnerOrder(id: string): Promise<PartnerOrder> {
  return partnerFetch(`/business-orders/${encodeURIComponent(id)}`);
}

export function advanceOrderStatus(id: string, status: OrderStatus): Promise<PartnerOrder> {
  return partnerFetch(`/business-orders/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}

export type BusinessAnalytics = {
  businessId: string;
  days: number;
  ordersCount: number;
  openOrders: number;
  deliveredOrders: number;
  itemsOrdered: number;
  itemsSold: number;
  revenue: number;
  pendingRevenue: number;
  profit: number;
  deliveryFeesCollected: number;
  commissionPercent: number | null;
  platformFee: number;
  unpaidInvoiceTotal: number;
  unpaidInvoiceCount: number;
  totalClicks?: number;
  statusCounts: Partial<Record<OrderStatus, number>>;
  salesByDay: { date: string; orders: number; items: number; sales: number; delivered: number }[];
  topProducts: { productId: string; name: string; image: string | null; qty: number; sales: number; profit: number }[];
  uniqueCustomers: number;
  repeatCustomers: number;
};

export function fetchBusinessAnalytics(businessId: string, days = 30): Promise<BusinessAnalytics> {
  return partnerFetch(`/analytics/business/${encodeURIComponent(businessId)}?days=${days}`);
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const NEXT_ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirm order",
  shipped: "Mark as shipped",
  delivered: "Mark as delivered",
};
