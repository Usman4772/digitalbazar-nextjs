"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import LiveProductCard from "../../components/live-product-card";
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
    loading: () => <div className="location-picker-fallback">Loading map…</div>,
  },
);

type ProductTab = "all" | "sales";

export default function ShopDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [shop, setShop] = useState<PublicBusiness | null>(null);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [tab, setTab] = useState<ProductTab>("all");
  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRef = useRef(false);
  const pageRef = useRef(page);
  const hasMoreRef = useRef(hasMore);
  const slugRef = useRef(slug);
  const tabRef = useRef(tab);
  pageRef.current = page;
  hasMoreRef.current = hasMore;
  slugRef.current = slug;
  tabRef.current = tab;

  const loadShop = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    setTab("all");
    try {
      const detail = await fetchShop(slug);
      setShop(detail);
      const first = await fetchShopProducts(slug, 1, 20);
      setProducts(first.items);
      setPage(first.page);
      setHasMore(first.hasMore);
      setTotal(first.total);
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
      setLoadingProducts(true);
    } else {
      setLoadingProducts(true);
      setError(null);
    }
    try {
      const data = await fetchShopProducts(currentSlug, nextPage, 20, {
        salesOnly: nextTab === "sales",
      });
      setProducts((prev) => (append ? [...prev, ...data.items] : data.items));
      setPage(data.page);
      setHasMore(data.hasMore);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load products");
      if (append) setHasMore(false);
    } finally {
      loadingMoreRef.current = false;
      setLoadingProducts(false);
    }
  }, []);

  const switchTab = (next: ProductTab) => {
    if (next === tab) return;
    setTab(next);
    setProducts([]);
    setPage(1);
    setHasMore(false);
    void loadProducts(next, 1, false);
  };

  const loadMore = useCallback(async () => {
    void loadProducts(tabRef.current, pageRef.current + 1, true);
  }, [loadProducts]);

  useEffect(() => {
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
  }, [loadMore, products.length, hasMore, tab]);

  if (loading) {
    return (
      <main id="main" className="shop-detail-page">
        <div className="shell explore-status">Loading business…</div>
      </main>
    );
  }

  if (error || !shop) {
    return (
      <main id="main" className="shop-detail-page">
        <div className="shell explore-status">
          <h1>Business unavailable</h1>
          <p>{error ?? "This business could not be found."}</p>
          <Link className="solid-button" href="/shops">
            Back to shops <Arrow />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="shop-detail-page">
      <div className="shell">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link href="/shops">Shops</Link>
          <span>/</span>
          <span aria-current="page">{shop.name}</span>
        </nav>

        <section className="shop-hero">
          {shop.coverUrl ? (
            <div className="shop-cover">
              <Image src={shop.coverUrl} alt="" fill sizes="100vw" />
            </div>
          ) : null}
          <div className="shop-hero-copy">
            <div className="shop-hero-brand">
              <div className="shop-hero-logo-wrap">
                <Image
                  src={shop.logoUrl}
                  alt={`${shop.name} logo`}
                  width={240}
                  height={240}
                  sizes="(max-width: 760px) 96px, 120px"
                  className="shop-hero-logo"
                />
              </div>
              <div className="shop-hero-identity">
                <p className="eyebrow">{shop.city}</p>
                <h1>{shop.name}</h1>
                <p>
                  {shop.category?.name ?? "Independent business"}
                  {typeof shop.productCount === "number"
                    ? ` · ${shop.productCount} ${shop.productCount === 1 ? "product" : "products"}`
                    : ""}
                </p>
              </div>
            </div>
            {shop.description ? <p className="shop-about">{shop.description}</p> : null}
            <div className="shop-meta-row">
              {shop.timing ? <span>Hours: {shop.timing}</span> : null}
              {shop.estimatedDelivery ? (
                <span>Delivery: {shop.estimatedDelivery}</span>
              ) : null}
              {shop.whatsappPhone ? (
                <a
                  href={`https://wa.me/92${shop.whatsappPhone.slice(1)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp {shop.whatsappPhone}
                </a>
              ) : null}
            </div>
          </div>
        </section>

        <ShopLocationCard shop={shop} />

        <section className="sj-biz-products" aria-labelledby="shop-products-title">
          <div className="sj-section-head">
            <div>
              <p className="sj-eyebrow"><i aria-hidden="true" />FROM THIS BUSINESS</p>
              <h2 id="shop-products-title">
                {tab === "sales" ? "Sales" : "Products"} <span>({total})</span>
              </h2>
            </div>
            {shop.deliveryFee !== undefined ? (
              <p className="sj-biz-products-note">
                {shop.deliveryFee > 0 ? `${money(shop.deliveryFee)} delivery per order` : "Free delivery"} · Cash on delivery
              </p>
            ) : null}
          </div>
          <div className="sj-shop-tabs" role="tablist" aria-label="Product filters">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "all"}
              className={`sj-shop-tab${tab === "all" ? " is-active" : ""}`}
              onClick={() => switchTab("all")}
            >
              All
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "sales"}
              className={`sj-shop-tab${tab === "sales" ? " is-active" : ""}`}
              onClick={() => switchTab("sales")}
            >
              Sales
            </button>
          </div>
          <div className="sj-product-grid">
            {products.map((product, index) => (
              <LiveProductCard key={product.id} product={product} index={index} showBusiness={false} />
            ))}
          </div>
          {products.length === 0 && !loadingProducts ? (
            <div className="sj-empty">
              {tab === "sales" ? (
                <>
                  <h3>No sales from this shop</h3>
                  <p>Nothing is discounted right now — browse all products instead.</p>
                  <button type="button" className="sj-btn sj-btn-solid" onClick={() => switchTab("all")}>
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
              {loadingProducts ? (
                <p className="sj-shop-loading-more">Loading more…</p>
              ) : null}
              {!hasMore && !loadingProducts ? (
                <p className="sj-shop-loading-more">You’ve reached the end</p>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

function ShopLocationCard({ shop }: { shop: PublicBusiness }) {
  const location =
    shop.location &&
    Number.isFinite(shop.location.lat) &&
    Number.isFinite(shop.location.lng)
      ? shop.location
      : null;
  const address = shop.address?.trim();

  if (!location && !address) return null;

  const mapsQuery = [address, shop.city].filter(Boolean).join(", ");

  return (
    <section className="shop-location-card" aria-labelledby="shop-location-title">
      <div className="collection-heading">
        <div>
          <p className="eyebrow">FIND US</p>
          <h2 id="shop-location-title">Location</h2>
        </div>
      </div>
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
            <a
              className="solid-button"
              href={googleMapsDirectionsUrl(location.lat, location.lng)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Get Directions <Arrow />
            </a>
            <a
              className="ghost-button"
              href={googleMapsViewUrl(location.lat, location.lng)}
              target="_blank"
              rel="noopener noreferrer"
            >
              View in Google Maps
            </a>
          </>
        ) : mapsQuery ? (
          <a
            className="ghost-button"
            href={googleMapsSearchUrl(mapsQuery)}
            target="_blank"
            rel="noopener noreferrer"
          >
            View in Google Maps
          </a>
        ) : null}
      </div>
    </section>
  );
}
