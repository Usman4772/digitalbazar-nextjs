"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import CatalogFilterBar, {
  type CatalogFilters,
} from "../components/catalog-filter-bar";
import LiveProductCard from "../components/live-product-card";
import { PageLoader } from "../components/spinner";
import { Arrow } from "../components/store";
import {
  fetchSalesFeed,
  fetchShops,
  type PublicBusiness,
  type PublicProduct,
} from "../lib/public-api";

type Filters = CatalogFilters;

const blankFilters = (): Filters => ({
  search: "",
  city: "",
  category: "",
  shop: "",
  maxPrice: "",
  sort: "featured",
});

function SalesPageInner() {
  const searchParams = useSearchParams();
  const initial: Filters = useMemo(
    () => ({
      search: searchParams.get("q") ?? "",
      city: searchParams.get("city") ?? "",
      category: searchParams.get("category") ?? "",
      shop: searchParams.get("shop") ?? "",
      maxPrice: searchParams.get("maxPrice") ?? "",
      sort: searchParams.get("sort") ?? "featured",
    }),
    [searchParams],
  );

  const [filters, setFilters] = useState<Filters>(initial);
  const [appliedText, setAppliedText] = useState({
    search: initial.search,
    maxPrice: initial.maxPrice,
  });
  const [items, setItems] = useState<PublicProduct[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shops, setShops] = useState<PublicBusiness[]>([]);
  const seen = useRef<string[]>([]);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRef = useRef(false);

  const applied: Filters = useMemo(
    () => ({
      ...filters,
      search: appliedText.search,
      maxPrice: appliedText.maxPrice,
    }),
    [filters, appliedText],
  );

  const appliedRef = useRef(applied);
  const pageRef = useRef(page);
  const hasMoreRef = useRef(hasMore);
  appliedRef.current = applied;
  pageRef.current = page;
  hasMoreRef.current = hasMore;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAppliedText({
        search: filters.search.trim(),
        maxPrice: filters.maxPrice.trim(),
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters.search, filters.maxPrice]);

  useEffect(() => {
    let cancelled = false;
    fetchShops({ page: 1, limit: 50, category: filters.category || undefined })
      .then((data) => {
        if (!cancelled) setShops(data.items);
      })
      .catch(() => {
        if (!cancelled) setShops([]);
      });
    return () => {
      cancelled = true;
    };
  }, [filters.category]);

  const queryFrom = useCallback((next: Filters, nextPage: number, append: boolean) => {
    const max = next.maxPrice.trim() ? Number(next.maxPrice) : undefined;
    return {
      page: nextPage,
      limit: 24,
      sort: next.sort || "featured",
      search: next.search.trim() || undefined,
      category: next.category || undefined,
      city: next.city || undefined,
      shop: next.shop || undefined,
      maxPrice: Number.isFinite(max) && (max as number) > 0 ? max : undefined,
      excludeIds:
        append && (next.sort || "featured") === "featured"
          ? seen.current.join(",")
          : undefined,
    };
  }, []);

  const load = useCallback(
    async (next: Filters, nextPage: number, append: boolean) => {
      if (append) {
        if (loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }
      try {
        const data = await fetchSalesFeed(queryFrom(next, nextPage, append));
        setItems((prev) => {
          const list = append ? [...prev, ...data.items] : data.items;
          seen.current = list.map((item) => item.id);
          return list;
        });
        setPage(data.page);
        setHasMore(data.hasMore);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load sales");
        if (append) setHasMore(false);
      } finally {
        setLoading(false);
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    },
    [queryFrom],
  );

  useEffect(() => {
    seen.current = [];
    void load(applied, 1, false);
  }, [applied, load]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.some((entry) => entry.isIntersecting);
        if (!hit || !hasMoreRef.current || loadingMoreRef.current) return;
        void load(appliedRef.current, pageRef.current + 1, true);
      },
      { root: null, rootMargin: "320px 0px", threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [load, items.length, hasMore]);

  const patch = (partial: Partial<Filters>) => {
    setFilters((prev) => ({ ...prev, ...partial }));
  };

  const clearFilters = () => {
    const blank = blankFilters();
    setFilters(blank);
    setAppliedText({ search: "", maxPrice: "" });
  };

  const activeCount = [
    applied.search,
    applied.city,
    applied.category,
    applied.shop,
    applied.maxPrice,
    applied.sort !== "featured" ? applied.sort : "",
  ].filter(Boolean).length;

  return (
    <main id="main" className="sj-shop-page">
      <div className="sj-container">
        <nav className="sj-crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span aria-current="page">Sales</span>
        </nav>

        <header className="sj-shop-intro">
          <div>
            <p className="sj-eyebrow">DEALS</p>
            <h1>Sales</h1>
            <p>Discounted listings from every shop — filter, sort, and grab what&apos;s on offer.</p>
          </div>
          <Link className="sj-btn sj-btn-outline" href="/shopping">
            All products <Arrow />
          </Link>
        </header>

        <CatalogFilterBar
          filters={filters}
          shops={shops}
          ariaLabel="Sale filters"
          searchAriaLabel="Search sale products"
          sortAriaLabel="Sort sale products"
          onPatch={patch}
          onClear={clearFilters}
          activeCount={activeCount}
        />

        <div className="sj-shop-toolbar" aria-live="polite">
          <p>
            {loading && !items.length
              ? null
              : `${items.length}${hasMore ? "+" : ""} deal${items.length === 1 ? "" : "s"}`}
            {activeCount ? " · filters on" : ""}
          </p>
        </div>

        {error ? <p className="form-error">{error}</p> : null}

        {loading && !items.length && !error ? <PageLoader variant="block" label="Loading sales…" /> : null}

        {!loading && !error && items.length === 0 ? (
          <div className="sj-empty">
            <h3>No sales right now</h3>
            <p>Try clearing a filter or browse the full marketplace.</p>
            <div className="sj-empty-actions">
              <button type="button" className="sj-btn sj-btn-solid" onClick={clearFilters}>
                Reset filters
              </button>
              <Link className="sj-btn sj-btn-outline" href="/shopping">
                Start shopping
              </Link>
            </div>
          </div>
        ) : (
          <div className="sj-product-grid">
            {items.map((product, index) => (
              <LiveProductCard key={product.id} product={product} index={index % 8} />
            ))}
          </div>
        )}

        {items.length > 0 ? (
          <div ref={sentinelRef} className="sj-shop-more" aria-hidden={!loadingMore}>
            {loadingMore ? <PageLoader variant="inline" label="Loading more…" /> : null}
            {!hasMore && !loadingMore ? (
              <p className="sj-shop-loading-more">You’ve reached the end</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}

export default function SalesPage() {
  return (
    <Suspense
      fallback={
        <main id="main" className="sj-shop-page">
          <PageLoader label="Loading sales…" />
        </main>
      }
    >
      <SalesPageInner />
    </Suspense>
  );
}
