const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export type PublicBusiness = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string;
  city: string;
  description?: string;
  category?: { id: string; name: string; slug: string } | null;
  whatsappPhone?: string;
  coverUrl?: string;
  timing?: string;
  socialLinks?: Record<string, string>;
  returnPolicy?: string;
  deliveryAreas?: string[];
  estimatedDelivery?: string;
  productCount?: number;
  address?: string;
  location?: { lat: number; lng: number };
  deliveryFee?: number;
};

export type PublicBusinessRef = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string;
  city: string;
};

export type PublicColorSwatch = {
  id: string;
  color: string | null;
  hex: string | null;
  inStock: boolean;
};

export type PublicQuickAdd = {
  colorVariantId: string;
  variantId: string;
  color: string | null;
  size: string;
  optionLabel?: string | null;
};

export type PublicProduct = {
  id: string;
  name: string;
  description: string;
  images: string[];
  /** List price of the cheapest color (before discount). */
  price: number;
  /** Lowest customer price across colors. */
  sellingPrice: number;
  minPrice: number;
  maxPrice: number;
  hasDiscount: boolean;
  /** ISO timestamp when the soonest active discount ends, if any. */
  discountEndsAt?: string | null;
  totalStock: number;
  inStock: boolean;
  colors: PublicColorSwatch[];
  quickAdd: PublicQuickAdd | null;
  /** Option scheme id ("letter", "shoe", "ring", "volume", "none", …). */
  optionScheme?: string;
  /** Label for the option picker ("Size", "Ring size", "Volume"); null = no options. */
  optionLabel?: string | null;
  business: PublicBusinessRef;
};

export type PublicVariantSize = {
  id: string;
  size: string;
  stock: number;
  inStock: boolean;
};

export type PublicColorVariant = {
  id: string;
  color: string | null;
  hex: string | null;
  images: string[];
  price: number;
  discountType: string;
  discountValue: number;
  discountEndsAt?: string | null;
  sellingPrice: number;
  inStock: boolean;
  sizes: PublicVariantSize[];
};

export type PublicProductDetail = Omit<PublicProduct, "business"> & {
  colorVariants: PublicColorVariant[];
  business: PublicBusinessRef & {
    deliveryFee: number;
    whatsappPhone?: string;
    estimatedDelivery?: string;
    returnPolicy?: string;
  };
  related: PublicProduct[];
};

export type CartLineInput = { productId: string; variantId: string; qty: number };

export type ValidatedCartLine = {
  productId: string;
  variantId: string;
  qty: number;
  ok: boolean;
  reason: null | "unavailable" | "sold_out" | "insufficient_stock";
  availableStock: number;
  businessId?: string;
  name?: string;
  image?: string | null;
  color?: string | null;
  hex?: string | null;
  size?: string;
  optionLabel?: string | null;
  listPrice?: number;
  unitPrice?: number;
  lineTotal?: number;
};

export type ValidatedCartBusiness = PublicBusinessRef & {
  deliveryFee: number;
  itemsCount: number;
  subtotal: number;
  total: number;
};

export type ValidatedCart = {
  items: ValidatedCartLine[];
  businesses: ValidatedCartBusiness[];
  itemsCount: number;
  subtotal: number;
  deliveryTotal: number;
  total: number;
  ok: boolean;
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

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<T>;
}

export function fetchReels(limit = 24, excludeIds: string[] = []) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (excludeIds.length) params.set("excludeIds", excludeIds.join(","));
  return getJson<{ items: PublicProduct[] }>(`/feed/reels?${params}`);
}

export type ShoppingFeedQuery = {
  limit?: number;
  page?: number;
  sort?: string;
  search?: string;
  category?: string;
  city?: string;
  shop?: string;
  minPrice?: number;
  maxPrice?: number;
  excludeIds?: string;
};

export function fetchShoppingFeed(query: ShoppingFeedQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const qs = params.toString();
  return getJson<{
    items: PublicProduct[];
    page: number;
    hasMore: boolean;
    meta?: { storeCount?: number; sort?: string };
  }>(`/feed/shopping${qs ? `?${qs}` : ""}`);
}

/** Discounted listings only — same filters/mix as shopping. */
export function fetchSalesFeed(query: ShoppingFeedQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const qs = params.toString();
  return getJson<{
    items: PublicProduct[];
    page: number;
    hasMore: boolean;
    meta?: { storeCount?: number; sort?: string };
  }>(`/feed/sales${qs ? `?${qs}` : ""}`);
}

/** Fire-and-forget public click (detail open or successful quick-add). */
export function recordProductClick(productId: string) {
  return fetch(`${API_URL}/catalog/products/${encodeURIComponent(productId)}/click`, {
    method: "POST",
    cache: "no-store",
  }).catch(() => undefined);
}

export function fetchCategoryFeed(
  slug: string,
  query: Record<string, string | number | undefined> = {},
) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const qs = params.toString();
  return getJson<{
    category: { id: string; name: string; slug: string };
    items: PublicProduct[];
    page: number;
    hasMore: boolean;
  }>(`/feed/category/${slug}${qs ? `?${qs}` : ""}`);
}

export function fetchShops(query: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  return getJson<{
    items: PublicBusiness[];
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  }>(`/shops?${params}`);
}

export function fetchShop(slug: string) {
  return getJson<PublicBusiness>(`/shops/${slug}`);
}

export function fetchShopProducts(
  slug: string,
  page = 1,
  limit = 20,
  options?: { salesOnly?: boolean },
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (options?.salesOnly) params.set("sales", "1");
  return getJson<{
    items: PublicProduct[];
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  }>(`/shops/${slug}/products?${params}`);
}

export function fetchProductDetail(id: string) {
  return getJson<PublicProductDetail>(`/catalog/products/${id}`);
}

export async function validateCart(items: CartLineInput[]): Promise<ValidatedCart> {
  const res = await fetch(`${API_URL}/catalog/cart/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json() as Promise<ValidatedCart>;
}

export function priceLabel(product: Pick<PublicProduct, "minPrice" | "maxPrice">) {
  return product.minPrice === product.maxPrice
    ? money(product.minPrice)
    : `From ${money(product.minPrice)}`;
}

export function money(amount: number) {
  return `PKR ${Number(amount).toLocaleString("en-PK")}`;
}
