const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const TOKEN_KEY = "sij_admin_token";

export type PendingBusiness = {
  id: string;
  name: string;
  slug: string;
  city: string;
  logoUrl: string;
  description: string;
  status: string;
  createdAt?: string;
  category: { id: string; name: string; slug: string } | null;
  partner: { id: string; name: string; phone: string } | null;
};

export type AdminBusiness = PendingBusiness & {
  deliveryFee: number;
  commissionPercent: number | null;
  commissionSetAt?: string | null;
  platformFeeInRange: number;
  unpaidInvoiceTotal: number;
  unpaidInvoiceCount: number;
  rangeDays: number;
};

export type AdminOverview = {
  days: number;
  ordersBooked: number;
  deliveredOrders: number;
  partnerGmv: number;
  platformEarnings: number;
  amountReceivable: number;
  unpaidInvoiceCount: number;
  shopCounts: Partial<Record<string, number>>;
};

export type AdminInvoice = {
  id: string;
  periodKey: string;
  periodStart: string;
  periodEnd: string;
  orderCount: number;
  orderSubtotal: number;
  commissionPercent: number;
  platformFeeTotal: number;
  status: "open" | "paid" | "overdue";
  paidAt: string | null;
  generatedAt: string;
  business: {
    id: string;
    name: string;
    slug: string;
    city: string;
    logoUrl?: string;
    status: string;
    commissionPercent: number | null;
  } | null;
  partner: { id: string; name: string; phone: string } | null;
};

async function readError(res: Response) {
  try {
    const data = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) return data.message.join(", ");
    if (data.message) return data.message;
  } catch {
    /* ignore */
  }
  return `Request failed (${res.status})`;
}

export function getAdminToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setAdminToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAdminToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function adminLogin(phone: string, password: string) {
  const res = await fetch(`${API_URL}/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone, password }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<{ accessToken: string; role: string }>;
}

async function adminFetch(path: string, init: RequestInit = {}) {
  const token = getAdminToken();
  if (!token) throw new Error("Not logged in");

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    clearAdminToken();
    throw new Error("Session expired. Please log in again.");
  }

  if (!res.ok) throw new Error(await readError(res));
  if (res.status === 204) return null;
  return res.json();
}

export function fetchAdminOverview(days = 30): Promise<AdminOverview> {
  return adminFetch(`/admin/overview?days=${days}`);
}

export function fetchPendingBusinesses(): Promise<PendingBusiness[]> {
  return adminFetch("/admin/businesses/pending");
}

export type AdminPaged<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

export function fetchAdminBusinesses(query?: {
  status?: string;
  q?: string;
  days?: number;
  page?: number;
  limit?: number;
}): Promise<AdminPaged<AdminBusiness>> {
  const params = new URLSearchParams();
  if (query?.status) params.set("status", query.status);
  if (query?.q) params.set("q", query.q);
  if (query?.days) params.set("days", String(query.days));
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));
  const qs = params.toString();
  return adminFetch(`/admin/businesses${qs ? `?${qs}` : ""}`);
}

export function approveBusiness(id: string, commissionPercent: number) {
  return adminFetch(`/admin/businesses/${id}/approve`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ commissionPercent }),
  });
}

export function rejectBusiness(id: string) {
  return adminFetch(`/admin/businesses/${id}/reject`, { method: "PATCH" });
}

export function setBusinessCommission(id: string, commissionPercent: number) {
  return adminFetch(`/admin/businesses/${id}/commission`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ commissionPercent }),
  });
}

export function suspendBusiness(id: string) {
  return adminFetch(`/admin/businesses/${id}/suspend`, { method: "PATCH" });
}

export function reinstateBusiness(id: string) {
  return adminFetch(`/admin/businesses/${id}/reinstate`, { method: "PATCH" });
}

export function fetchAdminInvoices(query?: {
  status?: string;
  periodKey?: string;
  q?: string;
  page?: number;
  limit?: number;
}): Promise<AdminPaged<AdminInvoice>> {
  const params = new URLSearchParams();
  if (query?.status) params.set("status", query.status);
  if (query?.periodKey) params.set("periodKey", query.periodKey);
  if (query?.q) params.set("q", query.q);
  if (query?.page) params.set("page", String(query.page));
  if (query?.limit) params.set("limit", String(query.limit));
  const qs = params.toString();
  return adminFetch(`/admin/invoices${qs ? `?${qs}` : ""}`);
}

export function generateInvoices(periodKey?: string) {
  return adminFetch("/admin/invoices/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(periodKey ? { periodKey } : {}),
  }) as Promise<{ periodKey: string; created: number; updated: number; skipped: number }>;
}

export function markInvoicePaid(id: string): Promise<AdminInvoice> {
  return adminFetch(`/admin/invoices/${id}/paid`, { method: "PATCH" });
}

export function markInvoiceUnpaid(id: string): Promise<AdminInvoice> {
  return adminFetch(`/admin/invoices/${id}/unpaid`, { method: "PATCH" });
}

export function money(value: number) {
  return `Rs ${Math.round(value).toLocaleString("en-PK")}`;
}
