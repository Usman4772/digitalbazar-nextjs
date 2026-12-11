import { notifyActiveBusinessChanged } from "./use-active-business";
import type { OptionSchemeId } from "./option-schemes";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

const TOKEN_KEY = "sij_partner_token";
const PARTNER_KEY = "sij_partner";
const BUSINESS_KEY = "sij_active_business";
const OWNED_BUSINESS_IDS_KEY = "sij_partner_business_ids";
/** Keys used before the owner → partner rename; read once and migrated. */
const LEGACY_TOKEN_KEY = "sij_owner_token";
const LEGACY_PARTNER_KEY = "sij_owner";

const SESSION_EVENT = "sij-partner-session";

export function notifyPartnerSessionChanged() {
  if (typeof window === "undefined") return;
  // Invalidate caches so the next read sees fresh localStorage.
  cachedPartnerRaw = undefined;
  cachedBusinessRaw = undefined;
  cachedOwnedRaw = undefined;
  // Drop any of the partner's own products that were already in the bag.
  void import("./cart").then((mod) => mod.purgeOwnBusinessLines());
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function subscribePartnerSession(listener: () => void) {
  if (typeof window === "undefined") return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === TOKEN_KEY ||
      event.key === PARTNER_KEY ||
      event.key === BUSINESS_KEY ||
      event.key === OWNED_BUSINESS_IDS_KEY
    ) {
      listener();
    }
  };
  window.addEventListener(SESSION_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SESSION_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export type BusinessStatus = "pending" | "approved" | "rejected" | "suspended";
export type AccountStatus = BusinessStatus | "none";

export type PartnerBusiness = {
  id: string;
  name: string;
  slug: string;
  city: string;
  logoUrl: string;
  /** Shop-page cover banner; null/undefined = branded gradient fallback. */
  coverUrl?: string | null;
  description: string;
  status: BusinessStatus | string;
  deliveryFee: number;
  commissionPercent?: number | null;
  category: { id: string; name: string; slug: string } | null;
  address?: string;
  location?: { lat: number; lng: number };
};

export type PartnerInfo = {
  id: string;
  name: string;
  phone: string;
  role?: string;
  createdAt?: string;
};

export type PartnerMe = {
  partner: PartnerInfo;
  accountStatus: AccountStatus;
  businesses: PartnerBusiness[];
};

export function isBusinessApproved(status: string | undefined) {
  return status === "approved";
}

export class BusinessAccessError extends Error {
  constructor(
    message: string,
    public code: string,
    public businessStatus?: string,
    public businesses?: { id: string; name: string; status: string }[],
  ) {
    super(message);
    this.name = "BusinessAccessError";
  }
}

export function isBusinessAccessError(err: unknown): err is BusinessAccessError {
  return err instanceof BusinessAccessError;
}

export type DiscountType = "none" | "percent" | "flat";

export type PartnerVariantSize = {
  id: string;
  size: string;
  stock: number;
};

export type PartnerColorVariant = {
  id: string;
  color: string | null;
  hex: string | null;
  images: string[];
  price: number;
  discountType: DiscountType;
  discountValue: number;
  discountEndsAt?: string | null;
  sellingPrice: number;
  costPrice: number;
  sizes: PartnerVariantSize[];
  totalStock: number;
};

export type PartnerProduct = {
  id: string;
  businessId: string;
  partnerId: string;
  name: string;
  description: string;
  /** Category slug; null on older products (business category applies). */
  category?: string | null;
  /** Option scheme id; always set by the API (inferred for older products). */
  optionScheme?: OptionSchemeId;
  /** Storefront label ("Size", "Ring size", "Volume"); null = no options. */
  optionLabel?: string | null;
  /** Partner-entered label for the custom scheme. */
  customOptionLabel?: string | null;
  colorVariants: PartnerColorVariant[];
  coverImage: string | null;
  minPrice: number;
  maxPrice: number;
  totalStock: number;
  stockStatus?: "in_stock" | "low_stock" | "sold_out";
  soldUnits?: number;
  clickCount?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type SizeOption = { value: string; label: string };
export type ColorOption = { name: string; hex: string };

type ApiErrorBody = {
  message?: string | string[];
  code?: string;
  businessStatus?: string;
  businesses?: { id: string; name: string; status: string }[];
};

async function parseError(res: Response): Promise<Error> {
  try {
    const data = (await res.json()) as ApiErrorBody;
    const message = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || `Request failed (${res.status})`;
    if (
      res.status === 403 &&
      typeof data.code === "string" &&
      data.code.startsWith("BUSINESS_")
    ) {
      return new BusinessAccessError(
        message,
        data.code,
        data.businessStatus,
        data.businesses,
      );
    }
    return new Error(message);
  } catch {
    return new Error(`Request failed (${res.status})`);
  }
}

function migrateLegacySession() {
  const legacyToken = localStorage.getItem(LEGACY_TOKEN_KEY);
  if (legacyToken && !localStorage.getItem(TOKEN_KEY)) {
    localStorage.setItem(TOKEN_KEY, legacyToken);
    const legacyPartner = localStorage.getItem(LEGACY_PARTNER_KEY);
    if (legacyPartner) localStorage.setItem(PARTNER_KEY, legacyPartner);
  }
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(LEGACY_PARTNER_KEY);
}

export function getPartnerToken() {
  if (typeof window === "undefined") return null;
  migrateLegacySession();
  return localStorage.getItem(TOKEN_KEY);
}

let cachedPartnerRaw: string | null | undefined;
let cachedPartner: PartnerInfo | null = null;

export function getPartner(): PartnerInfo | null {
  if (typeof window === "undefined") return null;
  migrateLegacySession();
  const raw = localStorage.getItem(PARTNER_KEY);
  if (raw === cachedPartnerRaw) return cachedPartner;
  cachedPartnerRaw = raw;
  if (!raw) {
    cachedPartner = null;
    return null;
  }
  try {
    cachedPartner = JSON.parse(raw) as PartnerInfo;
  } catch {
    cachedPartner = null;
  }
  return cachedPartner;
}

let cachedBusinessRaw: string | null | undefined;
let cachedBusiness: PartnerBusiness | null = null;

export function getActiveBusiness(): PartnerBusiness | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(BUSINESS_KEY);
  if (raw === cachedBusinessRaw) return cachedBusiness;
  cachedBusinessRaw = raw;
  if (!raw) {
    cachedBusiness = null;
    return null;
  }
  try {
    cachedBusiness = JSON.parse(raw) as PartnerBusiness;
  } catch {
    cachedBusiness = null;
  }
  return cachedBusiness;
}

function storeOwnedBusinessIds(businesses: PartnerBusiness[] | undefined, fallback?: PartnerBusiness | null) {
  const ids = [
    ...new Set(
      (businesses?.length ? businesses : fallback ? [fallback] : [])
        .map((b) => b.id)
        .filter(Boolean),
    ),
  ];
  if (ids.length) localStorage.setItem(OWNED_BUSINESS_IDS_KEY, JSON.stringify(ids));
  else localStorage.removeItem(OWNED_BUSINESS_IDS_KEY);
}

export function setPartnerSession(
  token: string,
  partner: PartnerInfo,
  business?: PartnerBusiness | null,
  businesses?: PartnerBusiness[],
) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(PARTNER_KEY, JSON.stringify(partner));
  if (business) {
    localStorage.setItem(BUSINESS_KEY, JSON.stringify(business));
  } else {
    localStorage.removeItem(BUSINESS_KEY);
  }
  storeOwnedBusinessIds(businesses, business);
  notifyPartnerSessionChanged();
}

export function setActiveBusiness(business: PartnerBusiness) {
  localStorage.setItem(BUSINESS_KEY, JSON.stringify(business));
  const owned = getOwnedBusinessIds();
  if (!owned.includes(business.id)) {
    localStorage.setItem(OWNED_BUSINESS_IDS_KEY, JSON.stringify([...owned, business.id]));
  }
  notifyActiveBusinessChanged();
  notifyPartnerSessionChanged();
}

let cachedOwnedRaw: string | null | undefined;
let cachedOwnedIds: string[] = [];

export function getOwnedBusinessIds(): string[] {
  if (typeof window === "undefined") return [];
  migrateLegacySession();
  const raw = localStorage.getItem(OWNED_BUSINESS_IDS_KEY);
  if (raw === cachedOwnedRaw) {
    if (raw) return cachedOwnedIds;
    const active = getActiveBusiness();
    return active?.id ? [active.id] : [];
  }
  cachedOwnedRaw = raw;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      cachedOwnedIds = Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string" && Boolean(id))
        : [];
      return cachedOwnedIds;
    } catch {
      cachedOwnedIds = [];
    }
  } else {
    cachedOwnedIds = [];
  }
  const active = getActiveBusiness();
  return active?.id ? [active.id] : cachedOwnedIds;
}

export function ownsBusiness(businessId: string | null | undefined) {
  if (!businessId) return false;
  return getOwnedBusinessIds().includes(businessId);
}

export function isPartnerLoggedIn() {
  return Boolean(getPartnerToken() && getPartner());
}

export function clearPartnerSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(PARTNER_KEY);
  localStorage.removeItem(BUSINESS_KEY);
  localStorage.removeItem(OWNED_BUSINESS_IDS_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(LEGACY_PARTNER_KEY);
  notifyPartnerSessionChanged();
}

export async function partnerLogin(phone: string, password: string) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone, password }),
  });
  if (!res.ok) throw await parseError(res);
  return res.json() as Promise<{
    accessToken: string;
    partner: PartnerInfo;
    accountStatus: AccountStatus;
    businesses: PartnerBusiness[];
  }>;
}

export async function partnerFetch(path: string, init: RequestInit = {}) {
  const token = getPartnerToken();
  if (!token) throw new Error("Not logged in");

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    clearPartnerSession();
    throw new Error("Session expired. Please log in again.");
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return null;
  return res.json();
}

export function fetchPartnerMe(): Promise<PartnerMe> {
  return partnerFetch("/auth/me");
}

export function fetchMyBusinesses(): Promise<PartnerBusiness[]> {
  return partnerFetch("/auth/me/businesses");
}

/**
 * Overwrite the stored partner and active business with live /auth/me data.
 * Returns the refreshed active business (or null if none is selected / it disappeared).
 */
export function syncSessionFromMe(me: PartnerMe): PartnerBusiness | null {
  localStorage.setItem(PARTNER_KEY, JSON.stringify(me.partner));
  storeOwnedBusinessIds(me.businesses, getActiveBusiness());
  notifyPartnerSessionChanged();
  const current = getActiveBusiness();
  if (!current) return null;
  const fresh = me.businesses.find((b) => b.id === current.id) ?? null;
  if (fresh) {
    setActiveBusiness(fresh);
    return fresh;
  }
  localStorage.removeItem(BUSINESS_KEY);
  notifyActiveBusinessChanged();
  return null;
}

export function updateBusinessSettings(
  businessId: string,
  settings: { deliveryFee?: number },
): Promise<PartnerBusiness> {
  return partnerFetch(`/auth/me/businesses/${businessId}/settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
}

/** Upload or replace the shop-page cover banner (JPG, PNG or WebP, ≤ 5MB). */
export function uploadBusinessCover(
  businessId: string,
  file: File,
): Promise<PartnerBusiness> {
  const form = new FormData();
  form.append("cover", file);
  return partnerFetch(`/auth/me/businesses/${businessId}/cover`, {
    method: "POST",
    body: form,
  });
}

export function removeBusinessCover(businessId: string): Promise<PartnerBusiness> {
  return partnerFetch(`/auth/me/businesses/${businessId}/cover`, {
    method: "DELETE",
  });
}

export function fetchProductSizes(): Promise<SizeOption[]> {
  return partnerFetch("/products/sizes");
}

export function fetchProductColors(): Promise<ColorOption[]> {
  return partnerFetch("/products/colors");
}

export function fetchProducts(businessId: string): Promise<PartnerProduct[]> {
  return partnerFetch(`/products?businessId=${encodeURIComponent(businessId)}`);
}

export function fetchProduct(id: string): Promise<PartnerProduct> {
  return partnerFetch(`/products/${id}`);
}

export function createProduct(form: FormData): Promise<PartnerProduct> {
  // businessId also goes on the query string so the approval guard can
  // read it (multipart fields are not parsed until after guards run).
  const businessId = String(form.get("businessId") ?? "");
  const qs = businessId ? `?businessId=${encodeURIComponent(businessId)}` : "";
  return partnerFetch(`/products${qs}`, { method: "POST", body: form });
}

export function updateProduct(
  id: string,
  form: FormData,
): Promise<PartnerProduct> {
  return partnerFetch(`/products/${id}`, { method: "PATCH", body: form });
}

export function deleteProduct(id: string) {
  return partnerFetch(`/products/${id}`, { method: "DELETE" });
}

export function money(amount: number) {
  return `PKR ${Number(amount).toLocaleString("en-PK")}`;
}
