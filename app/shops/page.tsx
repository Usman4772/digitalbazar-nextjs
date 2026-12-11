"use client";

import { Select } from "antd";
import Image from "next/image";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { categories, image } from "../catalog";
import { PageLoader, Spinner } from "../components/spinner";
import { Arrow } from "../components/store";
import { PAKISTAN_CITIES } from "../lib/pakistan-cities";
import {
  fetchShops,
  type PublicBusiness,
} from "../lib/public-api";

type ShopsFilters = { q: string; city: string; category: string };

const TILE_TONES = [
  { bg: "#F4DFD4", accent: "#C56A4A" },
  { bg: "#DCE9DE", accent: "#4F7A5A" },
  { bg: "#E8E0F0", accent: "#6B5B8A" },
  { bg: "#DCE8F2", accent: "#4A6F8F" },
  { bg: "#EFE6D8", accent: "#8A6B45" },
  { bg: "#F3DFE6", accent: "#A85A72" },
  { bg: "#E4EAD8", accent: "#6A7A48" },
  { bg: "#E7E2DC", accent: "#6F655A" },
] as const;

function categoryArt(slug?: string | null) {
  const match = categories.find((c) => c.slug === slug);
  return match ? image(match.photo) : image(categories[0].photo);
}

function tileSpan(index: number) {
  // Asymmetric bento rhythm: wide lead tiles, then compact neighbors.
  const pattern = ["wide", "tall", "base", "base", "wide", "base", "tall", "base"] as const;
  return pattern[index % pattern.length];
}

function ShopsDirectory({ initial }: { initial: ShopsFilters }) {
  const [items, setItems] = useState<PublicBusiness[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState(initial.category);
  const [city, setCity] = useState(initial.city);
  const [search, setSearch] = useState(initial.q);
  const [draftSearch, setDraftSearch] = useState(initial.q);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const filterKey = `${category}|${city}|${search}`;
  const loading = loadedKey !== filterKey || loadingMore;

  const cityOptions = useMemo(
    () => [
      { value: "", label: "All cities" },
      ...PAKISTAN_CITIES.map((name) => ({ value: name, label: name })),
    ],
    [],
  );

  const request = useCallback(
    (nextPage: number) =>
      fetchShops({
        page: nextPage,
        limit: 20,
        category: category || undefined,
        city: city || undefined,
        search: search || undefined,
      }),
    [category, city, search],
  );

  useEffect(() => {
    let cancelled = false;
    request(1)
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setPage(data.page);
        setHasMore(data.hasMore);
        setTotal(data.total);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not load shops");
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(filterKey);
      });
    return () => {
      cancelled = true;
    };
  }, [request, filterKey]);

  const loadMore = async () => {
    setLoadingMore(true);
    setError(null);
    try {
      const data = await request(page + 1);
      setItems((prev) => [...prev, ...data.items]);
      setPage(data.page);
      setHasMore(data.hasMore);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load shops");
    } finally {
      setLoadingMore(false);
    }
  };

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(draftSearch.trim());
  };

  return (
    <main id="main" className="shops-page">
      <div className="shell shops-shell">
        <header className="shops-hero">
          <h1>
            What&apos;s your <em>shop?</em>
          </h1>
        </header>

        <form className="shops-searchbar" onSubmit={onSearch} role="search">
          <label className="shops-search-field">
            <span className="sj-sr">Search shops</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={draftSearch}
              onChange={(event) => setDraftSearch(event.target.value)}
              placeholder="Shop or product…"
              aria-label="Search shops"
            />
          </label>
          <div className="shops-search-city">
            <Select
              className="shops-city-select"
              showSearch
              allowClear
              placeholder="All cities"
              value={city || undefined}
              options={cityOptions.filter((o) => o.value)}
              optionFilterProp="label"
              getPopupContainer={() => document.body}
              onChange={(value) => setCity(value ?? "")}
              aria-label="City"
            />
          </div>
          <button type="submit" className="shops-search-submit" aria-label="Search">
            <svg className="shops-search-submit-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <span className="shops-search-submit-label">Search</span>
          </button>
        </form>

        <div className="shops-tabs" role="tablist" aria-label="Shop categories">
          <button
            type="button"
            role="tab"
            aria-selected={category === ""}
            className={`shops-tab${category === "" ? " is-active" : ""}`}
            onClick={() => setCategory("")}
          >
            All
          </button>
          {categories.map((item) => (
            <button
              key={item.slug}
              type="button"
              role="tab"
              aria-selected={category === item.slug}
              className={`shops-tab${category === item.slug ? " is-active" : ""}`}
              onClick={() => setCategory(item.slug)}
            >
              {item.name}
            </button>
          ))}
        </div>

        <p className="shops-count" aria-live="polite">
          {loadedKey !== filterKey
            ? <><Spinner size="sm" /> Finding shops…</>
            : `${total} shop${total === 1 ? "" : "s"}`}
          {category || city || search ? " matching your filters" : ""}
        </p>

        {error ? <p className="form-error">{error}</p> : null}

        <div className="shops-bento">
          {items.map((shop, index) => {
            const tone = TILE_TONES[index % TILE_TONES.length];
            const span = tileSpan(index);
            const art = categoryArt(shop.category?.slug);
            const productLabel =
              typeof shop.productCount === "number"
                ? `${shop.productCount} product${shop.productCount === 1 ? "" : "s"}`
                : null;
            const deliveryLabel =
              shop.deliveryFee === 0
                ? "Free delivery"
                : shop.deliveryFee != null
                  ? `Delivery PKR ${shop.deliveryFee}`
                  : shop.city;

            return (
              <Link
                key={shop.id}
                href={`/shop/${shop.slug}`}
                className={`shop-tile shop-tile-${span}${shop.coverUrl ? " has-cover" : ""}`}
                style={
                  {
                    "--tile-bg": tone.bg,
                    "--tile-accent": tone.accent,
                    animationDelay: `${Math.min(index, 9) * 45}ms`,
                  } as CSSProperties
                }
              >
                <div className="shop-tile-top">
                  <div className="shop-tile-logo">
                    {shop.logoUrl ? (
                      <Image src={shop.logoUrl} alt="" width={56} height={56} />
                    ) : (
                      <span>{shop.name.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="shop-tile-copy">
                    <h2>{shop.name}</h2>
                    <p>
                      {shop.city}
                      {shop.category ? ` · ${shop.category.name}` : ""}
                    </p>
                  </div>
                </div>

                {shop.coverUrl ? (
                  <div className="shop-tile-cover" aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={shop.coverUrl} alt="" loading="lazy" />
                  </div>
                ) : (
                  <div className="shop-tile-art" aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={art} alt="" />
                  </div>
                )}

                <div className="shop-tile-meta">
                  {productLabel ? <span>{productLabel}</span> : null}
                  {deliveryLabel ? <span>{deliveryLabel}</span> : null}
                </div>
              </Link>
            );
          })}
        </div>

        {!loading && items.length === 0 ? (
          <div className="empty shops-empty">
            <h3>No shops found.</h3>
            <p>Try another city or category, or check back after more shops are approved.</p>
            <Link className="solid-button" href="/register-business">
              Register your business <Arrow />
            </Link>
          </div>
        ) : null}

        {hasMore ? (
          <div className="shops-more">
            <button
              type="button"
              className="solid-button"
              disabled={loading}
              onClick={() => void loadMore()}
            >
              {loading ? <><Spinner size="sm" /> Loading…</> : <>Load more shops <Arrow /></>}
            </button>
          </div>
        ) : null}
      </div>
    </main>
  );
}

function ShopsFromUrl() {
  const params = useSearchParams();
  const initial: ShopsFilters = {
    q: params.get("q") ?? params.get("search") ?? "",
    city: params.get("city") ?? "",
    category: params.get("category") ?? "",
  };
  return <ShopsDirectory key={`${initial.q}|${initial.city}|${initial.category}`} initial={initial} />;
}

export default function ShopsPage() {
  return (
    <Suspense fallback={<main id="main" className="shops-page" aria-busy="true"><PageLoader label="Loading shops…" /></main>}>
      <ShopsFromUrl />
    </Suspense>
  );
}
