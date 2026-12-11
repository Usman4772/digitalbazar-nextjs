"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  customPriceLabel,
  parseCustomPrice,
  priceBands,
  type CustomPrice,
} from "../catalog-filters";
import { fetchCategoryFeed, type PublicProduct } from "../lib/public-api";
import LiveProductCard from "./live-product-card";
import { Spinner } from "./spinner";
import { Arrow, Symbol } from "./store";

export default function CategoryLiveCollection({
  slug,
  name,
}: {
  slug: string;
  name: string;
}) {
  const [items, setItems] = useState<PublicProduct[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState("featured");
  const [price, setPrice] = useState("all");
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [custom, setCustom] = useState<CustomPrice | null>(null);
  const [minDraft, setMinDraft] = useState("");
  const [maxDraft, setMaxDraft] = useState("");
  const [priceError, setPriceError] = useState<string | null>(null);
  const toggleButton = useRef<HTMLButtonElement>(null);
  const seen = useRef<string[]>([]);
  const priceHelpId = `price-help-${slug}`;
  const priceErrorId = `price-error-${slug}`;

  const priceBounds = () => {
    if (custom) {
      return {
        minPrice: custom.min ?? undefined,
        maxPrice: custom.max ?? undefined,
      };
    }
    const band = priceBands.find((row) => row.value === price) ?? priceBands[0];
    if (band.value === "all") return {};
    return {
      minPrice: band.min === 0 ? undefined : band.min,
      maxPrice: Number.isFinite(band.max) ? band.max : undefined,
    };
  };

  const load = useCallback(
    async (nextPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else {
        setLoading(true);
        setError(null);
      }
      try {
        const bounds = priceBounds();
        const data = await fetchCategoryFeed(slug, {
          page: nextPage,
          limit: 24,
          sort,
          search: search || undefined,
          excludeIds:
            append && sort === "featured" ? seen.current.join(",") : undefined,
          ...bounds,
        });
        setItems((prev) => {
          const next = append ? [...prev, ...data.items] : data.items;
          seen.current = next.map((item) => item.id);
          return next;
        });
        setPage(data.page);
        setHasMore(data.hasMore);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load products");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug, sort, search, price, custom],
  );

  useEffect(() => {
    seen.current = [];
    void load(1, false);
  }, [load]);

  const choosePreset = (value: string) => {
    setPrice(value);
    setCustom(null);
    setMinDraft("");
    setMaxDraft("");
    setPriceError(null);
  };

  const applyCustomPrice = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = parseCustomPrice(minDraft, maxDraft);
    setPriceError(result.error);
    if (result.error) return;
    setCustom(result.range);
    setPrice(result.range ? "custom" : "all");
  };

  const clear = () => {
    setDraftSearch("");
    setSearch("");
    choosePreset("all");
  };

  const close = () => {
    setFiltersOpen(false);
    toggleButton.current?.focus();
  };

  const selected = price !== "all" ? 1 : 0;

  return (
    <section
      id="collection"
      className="collection editorial-collection"
      aria-labelledby="collection-title"
    >
      <div className="collection-heading">
        <div>
          <p className="eyebrow">LIVE FROM THE BAZAAR</p>
          <h2 id="collection-title">
            Explore {name.toLowerCase()}
            <span>({items.length}{hasMore ? "+" : ""})</span>
          </h2>
        </div>
        <p>Real shops · Sampled across approved sellers</p>
      </div>

      <button
        ref={toggleButton}
        className="mobile-filter-toggle"
        aria-expanded={filtersOpen}
        aria-controls="world-filters"
        onClick={() => setFiltersOpen(!filtersOpen)}
      >
        <span>
          ☷ &nbsp; Filters {selected > 0 && <b>{selected}</b>}
        </span>
        <span>{filtersOpen ? "Hide −" : "Show +"}</span>
      </button>

      <div className="catalog-layout">
        <div
          id="world-filters"
          className="filter-panel"
          data-open={filtersOpen}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              close();
            }
          }}
        >
          <div className="filter-overflow">
            <aside className="filter-sidebar" aria-label="Filter this collection">
              <div className="filter-title">
                <h3>
                  Filters <span>{selected > 0 ? selected : ""}</span>
                </h3>
                <button type="button" onClick={clear}>
                  Clear all
                </button>
              </div>

              <fieldset className="filter-group">
                <legend>Price range</legend>
                {priceBands.map((band) => (
                  <label
                    key={band.value}
                    className={`filter-option ${price === band.value ? "selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name={`price-${slug}`}
                      value={band.value}
                      checked={price === band.value}
                      onChange={() => choosePreset(band.value)}
                    />
                    <span>{band.label}</span>
                  </label>
                ))}
              </fieldset>

              <form
                className={`custom-price ${custom ? "is-applied" : ""}`}
                onSubmit={applyCustomPrice}
                noValidate
                aria-label="Custom price range"
              >
                <h4>Set your own budget</h4>
                <p id={priceHelpId}>
                  Enter either or both amounts in PKR, then apply.
                </p>
                <div className="custom-price-fields">
                  <label>
                    Min (PKR)
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="No minimum"
                      value={minDraft}
                      aria-invalid={Boolean(priceError)}
                      aria-describedby={`${priceHelpId}${priceError ? ` ${priceErrorId}` : ""}`}
                      onChange={(event) => {
                        setMinDraft(event.target.value);
                        setPriceError(null);
                      }}
                    />
                  </label>
                  <span aria-hidden="true">–</span>
                  <label>
                    Max (PKR)
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="No maximum"
                      value={maxDraft}
                      aria-invalid={Boolean(priceError)}
                      aria-describedby={`${priceHelpId}${priceError ? ` ${priceErrorId}` : ""}`}
                      onChange={(event) => {
                        setMaxDraft(event.target.value);
                        setPriceError(null);
                      }}
                    />
                  </label>
                </div>
                {priceError ? (
                  <p className="price-error" id={priceErrorId} role="alert">
                    {priceError}
                  </p>
                ) : null}
                <div className="price-actions">
                  <button className="apply-price" type="submit">
                    Apply price
                  </button>
                  <button
                    className="clear-price"
                    type="button"
                    onClick={() => choosePreset("all")}
                  >
                    Clear price
                  </button>
                </div>
                {custom ? (
                  <p className="custom-price-applied">
                    Applied: {customPriceLabel(custom)}
                  </p>
                ) : null}
              </form>

              <div className="filter-bottom">
                <p>
                  <strong>{items.length}</strong> live find
                  {items.length === 1 ? "" : "s"}
                </p>
                <button
                  className="solid-button mobile-filter-apply"
                  type="button"
                  onClick={close}
                >
                  Show finds <Arrow />
                </button>
              </div>
            </aside>
          </div>
        </div>

        <div className="catalog-results">
          <div className="results-toolbar">
            <label className="editorial-search">
              <Symbol name="search" />
              <input
                type="search"
                aria-label={`Search ${name.toLowerCase()} collection`}
                value={draftSearch}
                onChange={(event) => setDraftSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") setSearch(draftSearch.trim());
                }}
                placeholder={`Search ${name.toLowerCase()}…`}
              />
            </label>
            <label className="editorial-sort">
              Sort by
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option value="featured">Curated mix</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
                <option value="name">Name: A to Z</option>
                <option value="newest">Newest</option>
              </select>
            </label>
          </div>

          <p className="editorial-count" aria-live="polite">
            {loading
              ? <><Spinner size="sm" /> Loading live finds…</>
              : `${items.length} live find${items.length === 1 ? "" : "s"}${selected > 0 || search ? " matching your filters" : ""}`}
          </p>

          {(selected > 0 || search) && (
            <div className="active-filters" aria-label="Active filters">
              {price !== "all" && (
                <button
                  type="button"
                  onClick={() => choosePreset("all")}
                  aria-label="Remove price filter"
                >
                  {custom
                    ? customPriceLabel(custom)
                    : priceBands.find((band) => band.value === price)?.label}
                  <Symbol name="close" />
                </button>
              )}
              {search ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setDraftSearch("");
                  }}
                  aria-label="Clear search"
                >
                  “{search}”
                  <Symbol name="close" />
                </button>
              ) : null}
            </div>
          )}

          {error ? <p className="form-error">{error}</p> : null}

          <div className="sj-product-grid">
            {items.map((product, index) => (
              <LiveProductCard key={product.id} product={product} index={index} />
            ))}
          </div>

          {!loading && items.length === 0 ? (
            <div className="empty">
              <h3>Let’s widen the search.</h3>
              <p>No live products yet for these filters. Try another price range.</p>
              <button className="solid-button" type="button" onClick={clear}>
                Reset filters <Arrow />
              </button>
            </div>
          ) : null}

          {hasMore ? (
            <div className="shops-more">
              <button
                type="button"
                className="solid-button"
                disabled={loadingMore}
                onClick={() => void load(page + 1, true)}
              >
                {loadingMore ? <><Spinner size="sm" /> Loading…</> : <>Load more <Arrow /></>}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
