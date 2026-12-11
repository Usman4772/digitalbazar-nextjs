"use client";

import { Drawer, Input, Select } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useState } from "react";
import { categories } from "../catalog";
import { PAKISTAN_CITIES } from "../lib/pakistan-cities";
import type { PublicBusiness } from "../lib/public-api";

export type CatalogFilters = {
  search: string;
  city: string;
  category: string;
  shop: string;
  maxPrice: string;
  sort: string;
};

export const CATALOG_SORT_OPTIONS = [
  { value: "featured", label: "Best match" },
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Most clicked" },
  { value: "low", label: "Price: low to high" },
  { value: "high", label: "Price: high to low" },
  { value: "name", label: "Name A–Z" },
] as const;

const popupContainer = () => document.body;

type Props = {
  filters: CatalogFilters;
  shops: PublicBusiness[];
  ariaLabel: string;
  searchAriaLabel: string;
  sortAriaLabel: string;
  onPatch: (partial: Partial<CatalogFilters>) => void;
  onClear: () => void;
  activeCount: number;
};

/** Field set shared by the desktop bar and the mobile filter sheet. */
function FilterFields({
  filters,
  shops,
  sortAriaLabel,
  onPatch,
}: Pick<Props, "filters" | "shops" | "sortAriaLabel" | "onPatch">) {
  return (
    <>
      <div className="sj-filter-field sj-filter-city">
        <span className="sj-filter-label">City</span>
        <Select
          className="sj-filter-antd"
          showSearch
          allowClear
          placeholder="City"
          value={filters.city || undefined}
          onChange={(city) => onPatch({ city: city ?? "" })}
          options={PAKISTAN_CITIES.map((name) => ({ value: name, label: name }))}
          optionFilterProp="label"
          getPopupContainer={popupContainer}
          aria-label="City"
        />
      </div>

      <div className="sj-filter-field">
        <span className="sj-filter-label">Category</span>
        <Select
          className="sj-filter-antd"
          allowClear
          placeholder="All"
          value={filters.category || undefined}
          onChange={(category) => onPatch({ category: category ?? "", shop: "" })}
          options={categories.map((c) => ({ value: c.slug, label: c.name }))}
          getPopupContainer={popupContainer}
          aria-label="Category"
        />
      </div>

      <div className="sj-filter-field">
        <span className="sj-filter-label">Shop</span>
        <Select
          className="sj-filter-antd"
          showSearch
          allowClear
          placeholder="All shops"
          value={filters.shop || undefined}
          onChange={(shop) => onPatch({ shop: shop ?? "" })}
          options={shops.map((s) => ({ value: s.slug, label: s.name }))}
          optionFilterProp="label"
          getPopupContainer={popupContainer}
          aria-label="Shop"
        />
      </div>

      <div className="sj-filter-field sj-filter-price">
        <span className="sj-filter-label">Max price (PKR)</span>
        <Input
          className="sj-filter-antd"
          type="number"
          inputMode="numeric"
          min={0}
          step={100}
          value={filters.maxPrice}
          onChange={(e) => onPatch({ maxPrice: e.target.value })}
          placeholder="Any"
          aria-label="Maximum price in PKR"
        />
      </div>

      <div className="sj-filter-field">
        <span className="sj-filter-label">Sort</span>
        <Select
          className="sj-filter-antd"
          value={filters.sort || "featured"}
          onChange={(sort) => onPatch({ sort })}
          options={CATALOG_SORT_OPTIONS.map((opt) => ({
            value: opt.value,
            label: opt.label,
          }))}
          getPopupContainer={popupContainer}
          aria-label={sortAriaLabel}
        />
      </div>
    </>
  );
}

const QUICK_SORTS = CATALOG_SORT_OPTIONS.filter((o) => o.value !== "name");

export default function CatalogFilterBar({
  filters,
  shops,
  ariaLabel,
  searchAriaLabel,
  sortAriaLabel,
  onPatch,
  onClear,
  activeCount,
}: Props) {
  const [sheetOpen, setSheetOpen] = useState(false);
  // Filters counted on the "Filters" button (search lives outside the sheet).
  const sheetCount = [
    filters.city,
    filters.category,
    filters.shop,
    filters.maxPrice.trim(),
    filters.sort && filters.sort !== "featured" ? filters.sort : "",
  ].filter(Boolean).length;
  const activeCategory = categories.find((c) => c.slug === filters.category);

  return (
    <>
      {/* Desktop / tablet: full inline filter bar (hidden ≤768px). */}
      <div className="sj-filter-bar" aria-label={ariaLabel}>
        <div className="sj-filter-field">
          <span className="sj-filter-label">Search</span>
          <Input
            className="sj-filter-antd"
            allowClear
            prefix={<SearchOutlined />}
            value={filters.search}
            onChange={(e) => onPatch({ search: e.target.value })}
            placeholder="Product name…"
            aria-label={searchAriaLabel}
          />
        </div>

        <FilterFields
          filters={filters}
          shops={shops}
          sortAriaLabel={sortAriaLabel}
          onPatch={onPatch}
        />

        {activeCount > 0 ? (
          <div className="sj-filter-actions">
            <button type="button" className="sj-filter-clear" onClick={onClear}>
              Clear
            </button>
          </div>
        ) : null}
      </div>

      {/* Mobile: one compact sticky row + quick chips; everything else in a sheet. */}
      <div className="sj-filter-mobile" aria-label={ariaLabel}>
        <div className="sj-filter-mobile-row">
          <Input
            className="sj-filter-mobile-search"
            allowClear
            prefix={<SearchOutlined />}
            value={filters.search}
            onChange={(e) => onPatch({ search: e.target.value })}
            placeholder="Search products…"
            aria-label={searchAriaLabel}
            enterKeyHint="search"
          />
          <button
            type="button"
            className={`sj-filter-mobile-btn${sheetCount ? " has-active" : ""}`}
            onClick={() => setSheetOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
              <circle cx="16" cy="6" r="2" />
              <circle cx="10" cy="12" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
            <span>Filters</span>
            {sheetCount ? <b>{sheetCount}</b> : null}
          </button>
        </div>
        <div className="sj-filter-chips" role="group" aria-label="Quick sort">
          {filters.city ? (
            <button type="button" className="sj-chip is-active is-removable" onClick={() => onPatch({ city: "" })} aria-label={`Remove city filter ${filters.city}`}>
              {filters.city} <span aria-hidden="true">×</span>
            </button>
          ) : null}
          {activeCategory ? (
            <button type="button" className="sj-chip is-active is-removable" onClick={() => onPatch({ category: "", shop: "" })} aria-label={`Remove category filter ${activeCategory.name}`}>
              {activeCategory.name} <span aria-hidden="true">×</span>
            </button>
          ) : null}
          {QUICK_SORTS.map((opt) => {
            const active = (filters.sort || "featured") === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`sj-chip${active ? " is-active" : ""}`}
                aria-pressed={active}
                onClick={() => onPatch({ sort: opt.value })}
              >
                {opt.value === "low" ? "Price ↑" : opt.value === "high" ? "Price ↓" : opt.label}
              </button>
            );
          })}
          {activeCount > 0 ? (
            <button type="button" className="sj-chip is-ghost" onClick={onClear}>
              Clear all
            </button>
          ) : null}
        </div>
      </div>

      <Drawer
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        placement="bottom"
        title="Filters"
        className="sj-filter-sheet"
        rootClassName="sj-filter-sheet-root"
        size="auto"
        destroyOnHidden={false}
        footer={
          <div className="sj-filter-sheet-foot">
            <button
              type="button"
              className="sj-btn sj-btn-outline"
              onClick={onClear}
              disabled={activeCount === 0}
            >
              Clear all
            </button>
            <button type="button" className="sj-btn sj-btn-solid" onClick={() => setSheetOpen(false)}>
              Show results
            </button>
          </div>
        }
      >
        <div className="sj-filter-sheet-grid">
          <FilterFields
            filters={filters}
            shops={shops}
            sortAriaLabel={sortAriaLabel}
            onPatch={onPatch}
          />
        </div>
      </Drawer>
    </>
  );
}
