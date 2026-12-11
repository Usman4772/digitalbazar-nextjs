"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import LiveProductCard from "../../components/live-product-card";
import { PageLoader } from "../../components/spinner";
import { Arrow } from "../../components/store";
import {
  googleMapsDirectionsUrl,
  googleMapsSearchUrl,
  googleMapsViewUrl,
} from "../../lib/geocode";
import {
  fetchShop,
  fetchShopProducts,
  money,
  type PublicBusiness,
  type PublicProduct,
} from "../../lib/public-api";

const BusinessLocationMap = dynamic(
  () => import("../../components/business-location-map"),
  {
    ssr: false,
    loading: () => (
      <div className="location-picker-fallback">
        <PageLoader variant="inline" label="Loading map…" />
      </div>
    ),
  },
);

type ShopTab = "products" | "sales" | "about" | "location";
type ProductTab = Extract<ShopTab, "products" | "sales">;

function waLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("92")) return `https://wa.me/${digits}`;
  if (digits.startsWith("0")) return `https://wa.me/92${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

function validLocation(shop: PublicBusiness) {
  return shop.location &&
    Number.isFinite(shop.location.lat) &&
    Number.isFinite(shop.location.lng)
    ? shop.location
    : null;
}

/** Social link keys come from partner settings; show a friendly label. */
function socialLabel(key: string) {
  const k = key.toLowerCase();
  if (k.includes("insta")) return "Instagram";
  if (k.includes("face")) return "Facebook";
  if (k.includes("tiktok")) return "TikTok";
  if (k.includes("you")) return "YouTube";
  if (k === "x" || k.includes("twitter")) return "X";
  if (k.includes("web") || k.includes("site")) return "Website";
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function Icon({ name }: { name: "back" | "share" | "wa" | "pin" | "check" | "clock" | "truck" | "return" | "globe" | "store" }) {
  const paths: Record<typeof name, React.ReactNode> = {
    back: <path d="M15 5l-7 7 7 7" />,
    share: <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4" /></>,
    wa: <><path d="M4 20l1.2-3.8A8 8 0 1 1 8 19.1L4 20Z" /><path d="M9.2 8.6c.3 2.8 2.8 5.3 5.6 5.7l1-1.1-1.7-.9-.8.8c-1-.4-2.2-1.5-2.6-2.6l.8-.8-.9-1.7-1.4.6Z" /></>,
    pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
    check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
    truck: <><path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></>,
    return: <><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></>,
    globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17" /></>,
    store: <><path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 11.5V20h13v-8.5" /></>,
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export default function ShopDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug;

  const [shop, setShop] = useState<PublicBusiness | null>(null);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [allTotal, setAllTotal] = useState<number | null>(null);
  const [salesTotal, setSalesTotal] = useState<number | null>(null);
  const [tab, setTab] = useState<ShopTab>("products");
  const [productTab, setProductTab] = useState<ProductTab>("products");
  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [aboutOpen, setAboutOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRef = useRef(false);
  const pageRef = useRef(page);
  const hasMoreRef = useRef(hasMore);
  const slugRef = useRef(slug);
  const productTabRef = useRef(productTab);
  pageRef.current = page;
  hasMoreRef.current = hasMore;
  slugRef.current = slug;
  productTabRef.current = productTab;

  const loadShop = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    setTab("products");
    setProductTab("products");
    try {
      const detail = await fetchShop(slug);
      setShop(detail);
      const [first, sales] = await Promise.all([
        fetchShopProducts(slug, 1, 20),
        // Only the count is needed here; the Sales tab loads its own pages.
        fetchShopProducts(slug, 1, 1, { salesOnly: true }).catch(() => null),
      ]);
      setProducts(first.items);
      setPage(first.page);
      setHasMore(first.hasMore);
      setTotal(first.total);
      setAllTotal(first.total);
      setSalesTotal(sales ? sales.total : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Business not found");
      setShop(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  const loadProducts = useCallback(async (nextTab: ProductTab, nextPage: number, append: boolean) => {
    const currentSlug = slugRef.current;
    if (!currentSlug) return;
    if (append) {
      if (loadingMoreRef.current || !hasMoreRef.current) return;
      loadingMoreRef.current = true;
    } else {
      setError(null);
    }
    setLoadingProducts(true);
    try {
      const data = await fetchShopProducts(currentSlug, nextPage, 20, {
        salesOnly: nextTab === "sales",
      });
      setProducts((prev) => (append ? [...prev, ...data.items] : data.items));
      setPage(data.page);
      setHasMore(data.hasMore);
      setTotal(data.total);
      if (nextTab === "sales") setSalesTotal(data.total);
      else setAllTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load products");
      if (append) setHasMore(false);
    } finally {
      loadingMoreRef.current = false;
      setLoadingProducts(false);
    }
  }, []);

  const switchTab = (next: ShopTab) => {
    if (next === tab) return;
    setTab(next);
    if ((next === "products" || next === "sales") && next !== productTab) {
      setProductTab(next);
      setProducts([]);
      setPage(1);
      setHasMore(false);
      void loadProducts(next, 1, false);
    }
    // Keep the tab bar in view when switching from further down the page.
    const bar = tabsRef.current;
    if (bar && bar.getBoundingClientRect().top < 0) {
      bar.scrollIntoView({ block: "start" });
    }
  };

  const loadMore = useCallback(async () => {
    void loadProducts(productTabRef.current, pageRef.current + 1, true);
  }, [loadProducts]);

  const showingProducts = tab === "products" || tab === "sales";

  useEffect(() => {
    if (!showingProducts) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        void loadMore();
      },
      { root: null, rootMargin: "320px 0px", threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore, products.length, hasMore, tab, showingProducts]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 2200);
    return () => window.clearTimeout(t);
  }, [notice]);

  async function share() {
    if (!shop) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: shop.name, text: shop.description || `${shop.name} on Sab aik jaga`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNotice("Shop link copied");
    } catch {
      // Share sheet dismissed — nothing to do.
    }
  }

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/shops");
  }

  if (loading) {
    return (
      <main id="main" className="sd-page">
        <PageLoader label="Loading shop…" />
      </main>
    );
  }

  if (error && !shop) {
    return (
      <main id="main" className="sd-page">
        <div className="shell explore-status">
          <h1>Business unavailable</h1>
          <p>{error}</p>
          <Link className="solid-button" href="/shops">
            Back to shops <Arrow />
          </Link>
        </div>
      </main>
    );
  }
  if (!shop) return null;

  const location = validLocation(shop);
  const address = shop.address?.trim();
  const mapsQuery = [address, shop.city].filter(Boolean).join(", ");
  const hasLocationTab = Boolean(location || address);
  const productCount = allTotal ?? shop.productCount ?? null;
  const socials = Object.entries(shop.socialLinks ?? {}).filter(([, url]) => typeof url === "string" && url.trim());
  const deliveryLabel =
    shop.deliveryFee === undefined || shop.deliveryFee === null
      ? null
      : shop.deliveryFee > 0
        ? money(shop.deliveryFee)
        : "Free";
  const directionsHref = location
    ? googleMapsDirectionsUrl(location.lat, location.lng)
    : mapsQuery
      ? googleMapsSearchUrl(mapsQuery)
      : null;
  const initial = shop.name.trim().charAt(0).toUpperCase() || "S";

  const tabs: { key: ShopTab; label: string; count?: number | null }[] = [
    { key: "products", label: "Products", count: productCount },
    { key: "sales", label: "Sales", count: salesTotal },
    { key: "about", label: "About" },
    ...(hasLocationTab ? [{ key: "location" as const, label: "Location" }] : []),
  ];

  return (
    <main id="main" className="sd-page">
      <section className="sd-cover" aria-label={`${shop.name} cover`}>
        {shop.coverUrl ? (
          <Image src={shop.coverUrl} alt="" fill priority sizes="100vw" className="sd-cover-img" />
        ) : (
          <div className="sd-cover-fallback" aria-hidden="true" />
        )}
        <div className="sd-cover-shade" aria-hidden="true" />
        <div className="sd-cover-bar">
          <button type="button" className="sd-round" onClick={goBack} aria-label="Go back">
            <Icon name="back" />
          </button>
          <button type="button" className="sd-round" onClick={() => void share()} aria-label="Share this shop">
            <Icon name="share" />
          </button>
        </div>
      </section>

      <div className="sd-container">
        <header className="sd-head">
          <div className="sd-logo">
            {shop.logoUrl ? (
              <Image src={shop.logoUrl} alt={`${shop.name} logo`} width={192} height={192} sizes="96px" />
            ) : (
              <span aria-hidden="true">{initial}</span>
            )}
          </div>
          <div className="sd-identity">
            <h1>
              {shop.name}
              <span className="sd-verified" title="Verified business" aria-label="Verified business">
                <Icon name="check" />
              </span>
            </h1>
            <p className="sd-handle">
              <span>@{shop.slug}</span>
              <span aria-hidden="true">·</span>
              <span>{shop.city}</span>
              {shop.category?.name ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{shop.category.name}</span>
                </>
              ) : null}
            </p>
          </div>

          <dl className="sd-stats">
            {productCount !== null ? (
              <div>
                <dt>Products</dt>
                <dd>{productCount}</dd>
              </div>
            ) : null}
            {salesTotal !== null ? (
              <div>
                <dt>On sale</dt>
                <dd>{salesTotal}</dd>
              </div>
            ) : null}
            {deliveryLabel ? (
              <div>
                <dt>Delivery</dt>
                <dd>{deliveryLabel}</dd>
              </div>
            ) : null}
            {shop.estimatedDelivery ? (
              <div>
                <dt>Arrives</dt>
                <dd>{shop.estimatedDelivery}</dd>
              </div>
            ) : null}
          </dl>

          {shop.description ? (
            <div className={`sd-desc${aboutOpen ? " is-open" : ""}`}>
              <p>{shop.description}</p>
              {shop.description.length > 140 ? (
                <button type="button" onClick={() => setAboutOpen((v) => !v)}>
                  {aboutOpen ? "Show less" : "More"}
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="sd-actions">
            {shop.whatsappPhone ? (
              <a className="sd-action is-primary" href={waLink(shop.whatsappPhone)} target="_blank" rel="noopener noreferrer">
                <Icon name="wa" /> WhatsApp
              </a>
            ) : null}
            {directionsHref ? (
              <a
                className={`sd-action${shop.whatsappPhone ? "" : " is-primary"}`}
                href={directionsHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="pin" /> Directions
              </a>
            ) : null}
            <button type="button" className="sd-action is-icon" onClick={() => void share()} aria-label="Share this shop">
              <Icon name="share" />
              <span className="sd-action-label">Share</span>
            </button>
          </div>
        </header>
      </div>

      <div className="sd-tabs-wrap" ref={tabsRef}>
        <div className="sd-container">
          <div className="sd-tabs" role="tablist" aria-label={`${shop.name} sections`}>
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                id={`sd-tab-${t.key}`}
                aria-controls="sd-panel"
                aria-selected={tab === t.key}
                className={`sd-tab${tab === t.key ? " is-active" : ""}`}
                onClick={() => switchTab(t.key)}
              >
                {t.label}
                {typeof t.count === "number" ? <small>{t.count}</small> : null}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="sd-container">
        <section id="sd-panel" className="sd-panel" role="tabpanel" aria-labelledby={`sd-tab-${tab}`}>
          {showingProducts ? (
            <>
              {tab === "sales" && products.length > 0 ? (
                <p className="sd-panel-note">Discounted items from {shop.name} — prices drop until the sale ends.</p>
              ) : null}
              {error ? <p className="form-error">{error}</p> : null}
              <div className="sj-product-grid">
                {products.map((product, index) => (
                  <LiveProductCard key={product.id} product={product} index={index} showBusiness={false} />
                ))}
              </div>
              {products.length === 0 && loadingProducts ? (
                <PageLoader variant="block" label={tab === "sales" ? "Loading sales…" : "Loading products…"} />
              ) : null}
              {products.length === 0 && !loadingProducts ? (
                <div className="sj-empty">
                  {tab === "sales" ? (
                    <>
                      <h3>No sales from this shop</h3>
                      <p>Nothing is discounted right now — browse all products instead.</p>
                      <button type="button" className="sj-btn sj-btn-solid" onClick={() => switchTab("products")}>
                        View all products
                      </button>
                    </>
                  ) : (
                    <>
                      <h3>No products listed yet.</h3>
                      <p>Check back soon — this business is approved and getting ready.</p>
                    </>
                  )}
                </div>
              ) : null}
              {products.length > 0 ? (
                <div ref={sentinelRef} className="sj-shop-more" aria-hidden={!loadingProducts}>
                  {loadingProducts ? <PageLoader variant="inline" label="Loading more…" /> : null}
                  {!hasMore && !loadingProducts ? (
                    <p className="sj-shop-loading-more">You’ve reached the end · {total} item{total === 1 ? "" : "s"}</p>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}

          {tab === "about" ? (
            <div className="sd-about">
              {shop.description ? (
                <div className="sd-card">
                  <h2>About {shop.name}</h2>
                  <p className="sd-about-text">{shop.description}</p>
                </div>
              ) : null}
              <div className="sd-card">
                <h2>Shopping info</h2>
                <ul className="sd-info-list">
                  {shop.timing ? (
                    <li><Icon name="clock" /><span><b>Hours</b>{shop.timing}</span></li>
                  ) : null}
                  {deliveryLabel ? (
                    <li><Icon name="truck" /><span><b>Delivery fee</b>{shop.deliveryFee && shop.deliveryFee > 0 ? `${money(shop.deliveryFee)} per order` : "Free delivery"}</span></li>
                  ) : null}
                  {shop.estimatedDelivery ? (
                    <li><Icon name="clock" /><span><b>Estimated delivery</b>{shop.estimatedDelivery}</span></li>
                  ) : null}
                  {shop.deliveryAreas && shop.deliveryAreas.length > 0 ? (
                    <li><Icon name="pin" /><span><b>Delivers to</b>{shop.deliveryAreas.join(", ")}</span></li>
                  ) : null}
                  <li><Icon name="store" /><span><b>Payment</b>Cash on delivery</span></li>
                  {shop.returnPolicy ? (
                    <li><Icon name="return" /><span><b>Returns</b>{shop.returnPolicy}</span></li>
                  ) : null}
                  {address || shop.city ? (
                    <li><Icon name="pin" /><span><b>Address</b>{[address, shop.city].filter(Boolean).join(", ")}</span></li>
                  ) : null}
                  {shop.whatsappPhone ? (
                    <li><Icon name="wa" /><span><b>WhatsApp</b><a href={waLink(shop.whatsappPhone)} target="_blank" rel="noopener noreferrer">{shop.whatsappPhone}</a></span></li>
                  ) : null}
                </ul>
              </div>
              {socials.length > 0 ? (
                <div className="sd-card">
                  <h2>Find us online</h2>
                  <div className="sd-socials">
                    {socials.map(([key, url]) => (
                      <a key={key} href={url.startsWith("http") ? url : `https://${url}`} target="_blank" rel="noopener noreferrer">
                        <Icon name="globe" /> {socialLabel(key)}
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {tab === "location" ? (
            <div className="sd-card sd-location">
              {address ? <p className="shop-location-address">{address}</p> : null}
              <p className="shop-location-city">{shop.city}</p>
              {location ? (
                <BusinessLocationMap
                  name={shop.name}
                  address={address}
                  city={shop.city}
                  lat={location.lat}
                  lng={location.lng}
                />
              ) : null}
              <div className="shop-location-actions">
                {location ? (
                  <>
                    <a className="solid-button" href={googleMapsDirectionsUrl(location.lat, location.lng)} target="_blank" rel="noopener noreferrer">
                      Get Directions <Arrow />
                    </a>
                    <a className="ghost-button" href={googleMapsViewUrl(location.lat, location.lng)} target="_blank" rel="noopener noreferrer">
                      View in Google Maps
                    </a>
                  </>
                ) : mapsQuery ? (
                  <a className="ghost-button" href={googleMapsSearchUrl(mapsQuery)} target="_blank" rel="noopener noreferrer">
                    View in Google Maps
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <div className={`toast ${notice ? "shown" : ""}`} role="status">
        <span>{notice}</span>
      </div>
    </main>
  );
}
