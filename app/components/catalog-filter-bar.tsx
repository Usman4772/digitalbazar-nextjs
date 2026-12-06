"use client";

import { Input, Select } from "antd";
import { SearchOutlined } from "@ant-design/icons";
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
  return (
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

      {activeCount > 0 ? (
        <div className="sj-filter-actions">
          <button type="button" className="sj-filter-clear" onClick={onClear}>
            Clear
          </button>
        </div>
      ) : null}
    </div>
  );
}
