"use client";

import { DatePicker, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchCategories, type Category } from "../lib/api";
import {
  categoryRule,
  effectiveOptionScheme,
  NO_OPTION_VALUE,
  normalizeOptionValue,
  OPTION_SCHEMES,
  optionLabelFor,
  type OptionSchemeId,
} from "../lib/option-schemes";
import {
  createProduct,
  fetchProductColors,
  getActiveBusiness,
  money,
  updateProduct,
  type ColorOption,
  type DiscountType,
  type PartnerProduct,
} from "../lib/partner-api";
import { PartnerConfirm } from "./partner-confirm";
import { PIcon } from "./partner-icons";
import { Spinner } from "./spinner";

type SizeDraft = { size: string; enabled: boolean; stock: number; id?: string };

type VariantDraft = {
  key: string;
  id?: string;
  color: string;
  hex: string;
  /** For the 2nd+ color: mirror the previous color's price/discount/cost/sizes. */
  sameAsPrevious: boolean;
  price: string;
  costPrice: string;
  discountType: DiscountType;
  discountValue: string;
  discountEndsAt: string | null;
  sizes: SizeDraft[];
  existingImages: string[];
  newFiles: File[];
};

type VariantFieldErrors = {
  color?: string;
  price?: string;
  costPrice?: string;
  discount?: string;
  sizes?: string;
  images?: string;
};

type FieldErrors = {
  name?: string;
  description?: string;
  variants?: Record<string, VariantFieldErrors>;
};

type Props = {
  businessId: string;
  initial?: PartnerProduct | null;
  onSaved: (product: PartnerProduct) => void;
  onCancel?: () => void;
  cancelHref?: string;
};

const MAX_IMAGES = 5;
const FALLBACK_COLORS: ColorOption[] = [
  { name: "Black", hex: "#1F1F1F" },
  { name: "White", hex: "#F7F5F0" },
  { name: "Beige", hex: "#D9C7A7" },
  { name: "Maroon", hex: "#6E1F2B" },
  { name: "Navy", hex: "#1F2A44" },
  { name: "Sage", hex: "#9CAF88" },
];

let keySeq = 0;
const nextKey = () => `v${Date.now().toString(36)}${(keySeq += 1)}`;


const FALLBACK_CATEGORIES: Category[] = [
  { _id: "clothing", name: "Clothing", slug: "clothing" },
  { _id: "shoes", name: "Shoes", slug: "shoes" },
  { _id: "handbags", name: "Handbags", slug: "handbags" },
  { _id: "accessories", name: "Accessories", slug: "accessories" },
  { _id: "perfumes", name: "Perfumes", slug: "perfumes" },
  { _id: "gifts", name: "Gifts", slug: "gifts" },
  { _id: "jewelry", name: "Jewelry", slug: "jewelry" },
  { _id: "furniture", name: "Furniture & home", slug: "furniture" },
  { _id: "audio", name: "Tech & audio", slug: "audio" },
];

/** Short names on the scheme switch. */
const SCHEME_BUTTON: Record<OptionSchemeId, string> = {
  none: "No size",
  letter: "S – XXL",
  waist: "Waist 28–40",
  shoe: "Adult EU/UK",
  "shoe-kids": "Kids EU/UK",
  ring: "Ring size",
  bangle: "Bangle size",
  volume: "Volume (ml)",
  custom: "Custom",
};

/** All option values offered for a scheme: presets, then the partner's own. */
function optionValues(scheme: OptionSchemeId, customValues: string[]): string[] {
  if (scheme === "none") return [NO_OPTION_VALUE];
  const preset = OPTION_SCHEMES[scheme].values;
  const lower = new Set(preset.map((v) => v.toLowerCase()));
  return [...preset, ...customValues.filter((v) => !lower.has(v.toLowerCase()))];
}

/** Rebuild a colour's option rows for a value list, keeping ticks/stock/ids that still match. */
function sizesFor(values: string[], scheme: OptionSchemeId, rows: SizeDraft[] = []): SizeDraft[] {
  if (scheme === "none") {
    const standard = rows.find((r) => r.size === NO_OPTION_VALUE);
    const on = rows.filter((r) => r.enabled);
    return [
      {
        size: NO_OPTION_VALUE,
        enabled: true,
        stock: standard?.stock ?? on.reduce((sum, r) => sum + r.stock, 0),
        id: standard?.id ?? (on.length === 1 ? on[0].id : undefined),
      },
    ];
  }
  return values.map((value) => {
    const row = rows.find((r) => r.size !== NO_OPTION_VALUE && r.size.toLowerCase() === value.toLowerCase());
    return row ? { ...row, size: value } : { size: value, enabled: false, stock: 0 };
  });
}

/** Custom values = saved values that are not presets of the scheme. */
function initialCustomValues(initial: PartnerProduct | null | undefined, scheme: OptionSchemeId) {
  if (!initial || scheme === "none") return [];
  const preset = new Set(OPTION_SCHEMES[scheme].values.map((v) => v.toLowerCase()));
  const out: string[] = [];
  for (const v of initial.colorVariants) {
    for (const row of v.sizes) {
      if (!preset.has(row.size.toLowerCase()) && !out.some((o) => o.toLowerCase() === row.size.toLowerCase())) {
        out.push(row.size);
      }
    }
  }
  return out;
}

function initialOptions(initial: PartnerProduct | null | undefined, businessCategory: string | null) {
  const category = initial?.category ?? businessCategory ?? "";
  const scheme: OptionSchemeId = initial
    ? (initial.optionScheme ?? effectiveOptionScheme(initial))
    : categoryRule(category || null).defaultScheme;
  const customValues = initialCustomValues(initial, scheme);
  return { category, scheme, customValues, customLabel: initial?.customOptionLabel ?? "" };
}

function emptyVariant(sizes: SizeDraft[] = sizesFor([...OPTION_SCHEMES.letter.values], "letter")): VariantDraft {
  return {
    key: nextKey(),
    color: "",
    hex: "#1F1F1F",
    sameAsPrevious: false,
    price: "",
    costPrice: "",
    discountType: "none",
    discountValue: "0",
    discountEndsAt: null,
    sizes,
    existingImages: [],
    newFiles: [],
  };
}

/** Copy the commercial fields (not images / color) from one draft. */
function commercialOf(v: VariantDraft) {
  return {
    price: v.price,
    costPrice: v.costPrice,
    discountType: v.discountType,
    discountValue: v.discountValue,
    discountEndsAt: v.discountEndsAt,
    sizes: v.sizes.map((s) => ({ size: s.size, enabled: s.enabled, stock: s.stock })),
  };
}

function sameCommercial(a: VariantDraft, b: VariantDraft) {
  return JSON.stringify(commercialOf(a)) === JSON.stringify(commercialOf(b));
}

function buildDrafts(
  initial: PartnerProduct | null | undefined,
  scheme: OptionSchemeId,
  values: string[],
): VariantDraft[] {
  if (!initial?.colorVariants.length) return [emptyVariant(sizesFor(values, scheme))];
  const drafts = initial.colorVariants.map<VariantDraft>((v) => ({
    key: nextKey(),
    id: v.id,
    color: v.color ?? "",
    hex: v.hex ?? "#1F1F1F",
    sameAsPrevious: false,
    price: String(v.price),
    costPrice: String(v.costPrice),
    discountType: v.discountType,
    discountValue: String(v.discountValue ?? 0),
    discountEndsAt: v.discountEndsAt ?? null,
    sizes: sizesFor(
      values,
      scheme,
      v.sizes.map((row) => ({ size: row.size, enabled: true, stock: row.stock, id: row.id })),
    ),
    existingImages: v.images,
    newFiles: [],
  }));
  return drafts.map((d, i) =>
    i > 0 ? { ...d, sameAsPrevious: sameCommercial(d, drafts[i - 1]) } : d,
  );
}

/** Resolve the effective commercial values, following "same as previous". */
function resolveVariants(drafts: VariantDraft[]): VariantDraft[] {
  const out: VariantDraft[] = [];
  drafts.forEach((d, i) => {
    if (i > 0 && d.sameAsPrevious) {
      const prev = out[i - 1];
      out.push({
        ...d,
        ...commercialOf(prev),
        sizes: commercialOf(prev).sizes.map((s) => ({
          ...s,
          id: d.sizes.find((own) => own.size === s.size)?.id,
        })),
      });
    } else {
      out.push(d);
    }
  });
  return out;
}

function sellingPreview(v: VariantDraft) {
  const base = Number(v.price) || 0;
  const value = Number(v.discountValue) || 0;
  if (v.discountType === "percent") {
    return Math.max(0, Math.round(base - (base * value) / 100));
  }
  if (v.discountType === "flat") return Math.max(0, Math.round(base - value));
  return base;
}

function variantCompleteness(v: VariantDraft, hasColors: boolean) {
  const issues: string[] = [];
  if (hasColors && !v.color.trim()) issues.push("color");
  if (v.price === "" || Number(v.price) < 0) issues.push("price");
  if (v.costPrice === "" || Number(v.costPrice) < 0) issues.push("cost");
  if (!v.sizes.some((s) => s.enabled)) issues.push("sizes");
  if (v.existingImages.length + v.newFiles.length < 1) issues.push("photos");
  return issues;
}


const STOCK_MAX = 99999;
const SIZE_NAMES: Record<string, string> = {
  XS: "Extra small",
  S: "Small",
  M: "Medium",
  L: "Large",
  XL: "Extra large",
  XXL: "2X large",
};
/** Small helper text under an option chip. */
function optionHint(scheme: OptionSchemeId, value: string, compact = false): string {
  if (value === "Adjustable") return "Fits most";
  switch (scheme) {
    case "letter":
      return value === "Free size" ? "One size" : (SIZE_NAMES[value] ?? "Your size");
    case "shoe":
    case "shoe-kids": {
      const [eu, uk] = value.split("/");
      if (!uk) return value;
      return compact ? "EU / UK" : `EU ${eu} · UK ${uk}`;
    }
    case "waist":
      return `${value}" waist`;
    case "ring": {
      // Pakistani/Indian scale: inside circumference ≈ size + 40 mm.
      const n = Number(value);
      return Number.isFinite(n) ? `Ø ${((n + 40) / Math.PI).toFixed(1)} mm` : "Ring";
    }
    case "bangle":
      return "Bangle";
    case "volume":
      return "Bottle";
    default:
      return "Option";
  }
}

const ISSUE_TEXT: Record<string, string> = {
  color: "a color name",
  duplicate: "a unique color name",
  price: "a selling price",
  cost: "your cost",
  discount: "a valid discount",
  sizes: "at least one size",
  photos: "a photo",
};

function discountIssue(v: VariantDraft) {
  if (v.discountType === "none") return null;
  const value = Number(v.discountValue) || 0;
  if (v.discountType === "percent" && value > 100) return "Percent off can't be over 100.";
  if (v.discountType === "flat" && value > (Number(v.price) || 0)) return "Discount can't be more than the price.";
  if (v.discountEndsAt && new Date(v.discountEndsAt).getTime() <= Date.now()) {
    return "“Offer until” must be in the future.";
  }
  return null;
}

function digits(value: string, max = 9) {
  return value.replace(/[^\d]/g, "").slice(0, max);
}

function SectionHead({ n, title, sub, right }: { n: number | string; title: ReactNode; sub?: string; right?: ReactNode }) {
  return (
    <div className="npf-sec-head">
      <span className="npf-step">{n}</span>
      <div>
        <h2>{title}</h2>
        {sub ? <p>{sub}</p> : null}
      </div>
      {right ? <div className="npf-sec-right">{right}</div> : null}
    </div>
  );
}

function ImagesField({
  variant,
  label,
  onChange,
  error,
}: {
  variant: VariantDraft;
  label: string;
  onChange: (patch: Partial<VariantDraft>) => void;
  error?: string;
}) {
  const previews = useMemo(
    () => variant.newFiles.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [variant.newFiles],
  );
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);
  const used = variant.existingImages.length + variant.newFiles.length;
  const remaining = MAX_IMAGES - used;
  const tiles = [
    ...variant.existingImages.map((url) => ({
      key: url,
      url,
      remove: () => onChange({ existingImages: variant.existingImages.filter((u) => u !== url) }),
    })),
    ...previews.map(({ file, url }, index) => ({
      key: `${file.name}-${file.size}-${index}`,
      url,
      remove: () => onChange({ newFiles: variant.newFiles.filter((_, i) => i !== index) }),
    })),
  ];

  return (
    <div className="npf-photos">
      <div className="npf-photo-grid">
        {tiles.map((t, i) => (
          <div key={t.key} className={`npf-photo${i === 0 ? " is-cover" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={t.url} alt={`${label} photo ${i + 1}`} />
            {i === 0 ? <em>Cover</em> : null}
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={t.remove}>
              <PIcon name="x" size={13} />
            </button>
          </div>
        ))}
        {remaining > 0 ? (
          <label className={`npf-photo-add${used === 0 ? " is-empty" : ""}${error && used === 0 ? " has-error" : ""}`}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                if (picked.length) {
                  onChange({
                    newFiles: [...variant.newFiles, ...picked].slice(0, MAX_IMAGES - variant.existingImages.length),
                  });
                }
                e.target.value = "";
              }}
            />
            <PIcon name="upload" size={20} />
            <strong>{used === 0 ? `Add photos of ${label}` : "Add more"}</strong>
            <span>{used === 0 ? `JPEG, PNG or WebP · up to ${MAX_IMAGES}` : `${remaining} left`}</span>
          </label>
        ) : null}
      </div>
      {error ? <span className="npf-err">{error}</span> : null}
      <p className="npf-hint">
        {used}/{MAX_IMAGES} photos · the first one is the cover shoppers see in the shop grid.
      </p>
    </div>
  );
}

function PriceFields({
  v,
  disabled,
  onPatch,
  errors,
}: {
  v: VariantDraft;
  disabled?: boolean;
  onPatch: (change: Partial<VariantDraft>) => void;
  errors?: Pick<VariantFieldErrors, "price" | "costPrice" | "discount">;
}) {
  const pays = sellingPreview(v);
  const cost = Number(v.costPrice) || 0;
  const profit = pays - cost;
  const hasPrice = v.price !== "";
  const issue = discountIssue(v);
  return (
    <div className="npf-price">
      <div className="npf-row-2">
        <div className="npf-field">
          <label htmlFor={`price-${v.key}`}>
            Selling price <i className="npf-req">*</i>
          </label>
          <div className={`pp-input${errors?.price ? " has-error" : ""}`}>
            <span className="affix">PKR</span>
            <input
              id={`price-${v.key}`}
              inputMode="numeric"
              placeholder="e.g. 2500"
              value={v.price}
              disabled={disabled}
              onChange={(e) => onPatch({ price: digits(e.target.value) })}
            />
          </div>
          {errors?.price ? <span className="npf-err">{errors.price}</span> : <span className="npf-hint">What shoppers pay before any discount.</span>}
        </div>
        <div className="npf-field">
          <label htmlFor={`cost-${v.key}`}>
            Your cost <i className="npf-req">*</i>
            <span className="npf-private">
              <PIcon name="lock" size={11} /> Private
            </span>
          </label>
          <div className={`pp-input${errors?.costPrice ? " has-error" : ""}`}>
            <span className="affix">PKR</span>
            <input
              id={`cost-${v.key}`}
              inputMode="numeric"
              placeholder="e.g. 1400"
              value={v.costPrice}
              disabled={disabled}
              onChange={(e) => onPatch({ costPrice: digits(e.target.value) })}
            />
          </div>
          {errors?.costPrice ? (
            <span className="npf-err">{errors.costPrice}</span>
          ) : (
            <span className="npf-hint">Only you see this. Used to work out profit.</span>
          )}
        </div>
      </div>

      <div className="npf-field">
        <label>Discount</label>
        <div className="npf-disc">
          <div className="pp-seg" role="radiogroup" aria-label="Discount type">
            {(
              [
                ["none", "No discount"],
                ["percent", "% off"],
                ["flat", "PKR off"],
              ] as [DiscountType, string][]
            ).map(([value, text]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={v.discountType === value}
                className={v.discountType === value ? "is-active" : undefined}
                disabled={disabled}
                onClick={() =>
                  onPatch({
                    discountType: value,
                    ...(value === "none" ? { discountValue: "0", discountEndsAt: null } : {}),
                  })
                }
              >
                {text}
              </button>
            ))}
          </div>
          {v.discountType !== "none" ? (
            <>
              <div className={`pp-input npf-disc-val${(errors?.discount || (issue && !issue.startsWith("“"))) ? " has-error" : ""}`}>
                <input
                  aria-label="Discount value"
                  inputMode="numeric"
                  value={v.discountValue === "0" ? "" : v.discountValue}
                  placeholder="0"
                  disabled={disabled}
                  onChange={(e) => onPatch({ discountValue: digits(e.target.value, v.discountType === "percent" ? 3 : 9) || "0" })}
                />
                <span className="affix is-end">{v.discountType === "percent" ? "%" : "PKR"}</span>
              </div>
              <DatePicker
                className="npf-until"
                showTime={{ format: "HH:mm" }}
                format="DD MMM YYYY, HH:mm"
                allowClear
                disabled={disabled}
                value={v.discountEndsAt ? dayjs(v.discountEndsAt) : null}
                disabledDate={(current: Dayjs) => !!current && current.isBefore(dayjs().startOf("day"))}
                onChange={(value) => onPatch({ discountEndsAt: value ? value.toISOString() : null })}
                placeholder="Offer until (optional)"
              />
            </>
          ) : null}
        </div>
        {errors?.discount || issue ? (
          <span className="npf-err">{errors?.discount || issue}</span>
        ) : v.discountType !== "none" ? (
          <span className="npf-hint">Leave “Offer until” empty to keep the sale on until you turn it off.</span>
        ) : null}
      </div>

      <div className={`npf-pay${hasPrice ? "" : " is-empty"}`}>
        <div>
          <span>Customer pays</span>
          <strong>{hasPrice ? money(pays) : "—"}</strong>
          {hasPrice && pays < (Number(v.price) || 0) ? <s>{money(Number(v.price) || 0)}</s> : null}
        </div>
        <div>
          <span>Your profit per item</span>
          <strong className={hasPrice && v.costPrice !== "" ? (profit < 0 ? "is-neg" : "is-pos") : undefined}>
            {hasPrice && v.costPrice !== "" ? money(profit) : "—"}
          </strong>
          {hasPrice && v.costPrice !== "" && pays > 0 ? <small>{Math.round((profit / pays) * 100)}% margin</small> : null}
        </div>
      </div>
    </div>
  );
}

function SizesFields({
  v,
  scheme,
  noun,
  onToggle,
  onStock,
  error,
}: {
  v: VariantDraft;
  scheme: OptionSchemeId;
  /** Lower-case option name, e.g. "size", "ring size", "volume". */
  noun: string;
  onToggle: (size: string, checked: boolean) => void;
  onStock: (size: string, stock: number) => void;
  error?: string;
}) {
  const [bulk, setBulk] = useState("");
  const on = v.sizes.filter((s) => s.enabled);
  const total = on.reduce((sum, s) => sum + s.stock, 0);

  if (scheme === "none") {
    const row = v.sizes[0];
    return (
      <div className="npf-sizes">
        {error ? <span className="npf-err">{error}</span> : null}
        <div className="npf-stock">
          <div className="npf-stock-row">
            <span className="npf-stock-size is-plain">Quantity in stock</span>
            <div className="npf-qty">
              <button type="button" aria-label="One fewer" disabled={!row || row.stock <= 0} onClick={() => row && onStock(row.size, row.stock - 1)}>
                <PIcon name="minus" size={14} />
              </button>
              <input
                inputMode="numeric"
                aria-label="Stock"
                value={row?.stock ?? 0}
                onChange={(e) => row && onStock(row.size, Math.min(STOCK_MAX, Number(digits(e.target.value, 5)) || 0))}
                onFocus={(e) => e.target.select()}
              />
              <button type="button" aria-label="One more" disabled={!row || row.stock >= STOCK_MAX} onClick={() => row && onStock(row.size, row.stock + 1)}>
                <PIcon name="plus" size={14} />
              </button>
            </div>
            {row && row.stock > 0 ? <span className="pp-pill is-ok">Selling</span> : <span className="pp-pill is-out">0 = sold out</span>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="npf-sizes">
      <div className="npf-substep">
        <b>1</b> Which {noun}s do you sell? <i className="npf-req">*</i>
      </div>
      {v.sizes.length === 0 ? (
        <p className="npf-sizes-empty">Add your own {noun} values in Basics above, then tick them here.</p>
      ) : (
        <div className="npf-chips">
          {v.sizes.map((s) => (
            <label key={s.size} className={`npf-chip${s.enabled ? " is-on" : ""}${s.size.length > 6 ? " is-wide" : ""}`}>
              <input type="checkbox" checked={s.enabled} onChange={(e) => onToggle(s.size, e.target.checked)} />
              <span className="npf-box" aria-hidden>
                <PIcon name="check" size={12} />
              </span>
              <span className="npf-chip-text">
                <strong>{s.size}</strong>
                <small>{optionHint(scheme, s.size, true)}</small>
              </span>
            </label>
          ))}
        </div>
      )}

      <div className="npf-substep">
        <b>2</b> How many of each do you have?
      </div>
      {error ? <span className="npf-err">{error}</span> : null}
      {on.length === 0 ? (
        <p className="npf-sizes-empty">Tick at least one {noun} above to set its stock.</p>
      ) : (
        <div className="npf-stock">
          <div className="npf-stock-bulk">
            <span>Set all to</span>
            <div className="pp-input npf-bulk-in">
              <input inputMode="numeric" aria-label={`Stock for all ${noun}s`} placeholder="0" value={bulk} onChange={(e) => setBulk(digits(e.target.value, 5))} />
            </div>
            <button
              type="button"
              className="pp-btn pp-btn-secondary pp-btn-sm"
              disabled={bulk === ""}
              onClick={() => {
                const n = Math.min(STOCK_MAX, Number(bulk) || 0);
                on.forEach((s) => onStock(s.size, n));
                setBulk("");
              }}
            >
              Apply
            </button>
          </div>
          {on.map((s) => (
            <div key={s.size} className="npf-stock-row">
              <span className="npf-stock-size">
                <strong>{s.size}</strong>
                <small>{optionHint(scheme, s.size, true)}</small>
              </span>
              <div className="npf-qty">
                <button type="button" aria-label={`One fewer ${s.size}`} disabled={s.stock <= 0} onClick={() => onStock(s.size, s.stock - 1)}>
                  <PIcon name="minus" size={14} />
                </button>
                <input
                  inputMode="numeric"
                  aria-label={`Stock for ${noun} ${s.size}`}
                  value={s.stock}
                  onChange={(e) => onStock(s.size, Math.min(STOCK_MAX, Number(digits(e.target.value, 5)) || 0))}
                  onFocus={(e) => e.target.select()}
                />
                <button type="button" aria-label={`One more ${s.size}`} disabled={s.stock >= STOCK_MAX} onClick={() => onStock(s.size, s.stock + 1)}>
                  <PIcon name="plus" size={14} />
                </button>
              </div>
              {s.stock > 0 ? <span className="pp-pill is-ok">Selling</span> : <span className="pp-pill is-out">0 = sold out</span>}
            </div>
          ))}
          <div className="npf-stock-total">
            <span>Total in stock</span>
            <strong className="pp-num">{total.toLocaleString("en-PK")}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

function OptionSchemeField({
  category,
  scheme,
  values,
  customValues,
  customLabel,
  onScheme,
  onAddCustom,
  onRemoveCustom,
  onCustomLabel,
}: {
  category: string;
  scheme: OptionSchemeId;
  values: string[];
  customValues: string[];
  customLabel: string;
  onScheme: (scheme: OptionSchemeId) => void;
  onAddCustom: (value: string) => void;
  onRemoveCustom: (value: string) => void;
  onCustomLabel: (label: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const rule = categoryRule(category || null);
  const choices = rule.schemes.includes(scheme) ? rule.schemes : [scheme, ...rule.schemes];
  const def = OPTION_SCHEMES[scheme];
  const noun = (optionLabelFor(scheme, customLabel) ?? "option").toLowerCase();

  function add() {
    const value = normalizeOptionValue(scheme, draft);
    if (!value) {
      setError(`“${draft.trim()}” doesn’t look like a ${noun} for ${def.name}.`);
      return;
    }
    if (values.some((v) => v.toLowerCase() === value.toLowerCase())) {
      setError(`${value} is already in the list.`);
      return;
    }
    onAddCustom(value);
    setDraft("");
    setError("");
  }

  return (
    <div className="npf-field npf-scheme">
      <label id="npf-scheme-label">Sizes / options</label>
      <div className="pp-seg" role="radiogroup" aria-labelledby="npf-scheme-label">
        {choices.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={scheme === id}
            className={scheme === id ? "is-active" : undefined}
            onClick={() => onScheme(id)}
          >
            {SCHEME_BUTTON[id]}
            {id === rule.defaultScheme && category ? <i>default</i> : null}
          </button>
        ))}
      </div>
      <span className="npf-hint">{def.hint}</span>

      {scheme === "custom" ? (
        <div className="npf-field npf-scheme-label">
          <label htmlFor="npf-opt-label">What shoppers choose</label>
          <div className="pp-input">
            <input
              id="npf-opt-label"
              maxLength={20}
              placeholder="e.g. Storage, Pack, Length"
              value={customLabel}
              onChange={(e) => onCustomLabel(e.target.value)}
            />
          </div>
          <span className="npf-hint">Shown on your product page, e.g. “Storage: 128GB”. Leave empty for “Option”.</span>
        </div>
      ) : null}

      {scheme !== "none" ? (
        <div className="npf-scheme-add">
          <div className={`pp-input${error ? " has-error" : ""}`}>
            <input
              aria-label={`Add your own ${noun}`}
              placeholder={def.customPlaceholder ? `Add your own — ${def.customPlaceholder}` : "Add your own"}
              value={draft}
              maxLength={20}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (draft.trim()) add();
                }
              }}
            />
          </div>
          <button type="button" className="pp-btn pp-btn-secondary pp-btn-sm" disabled={!draft.trim()} onClick={add}>
            <PIcon name="plus" size={14} /> Add
          </button>
        </div>
      ) : null}
      {error ? <span className="npf-err">{error}</span> : null}
      {scheme !== "none" && customValues.length ? (
        <div className="npf-scheme-tags">
          {customValues.map((value) => (
            <span key={value} className="npf-scheme-tag">
              {value}
              <button type="button" aria-label={`Remove ${value}`} onClick={() => onRemoveCustom(value)}>
                <PIcon name="x" size={11} />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ProductForm({ businessId, initial, onSaved, onCancel, cancelHref }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [hasColors, setHasColors] = useState(
    Boolean(initial?.colorVariants.some((v) => v.color)),
  );
  const [init] = useState(() => {
    const options = initialOptions(initial, getActiveBusiness()?.category?.slug ?? null);
    const drafts = buildDrafts(initial, options.scheme, optionValues(options.scheme, options.customValues));
    return { ...options, drafts };
  });
  const [category, setCategory] = useState(init.category);
  const [categories, setCategories] = useState<Category[]>(FALLBACK_CATEGORIES);
  const [scheme, setScheme] = useState<OptionSchemeId>(init.scheme);
  const [customValues, setCustomValues] = useState<string[]>(init.customValues);
  const [customLabel, setCustomLabel] = useState(init.customLabel);
  const [drafts, setDrafts] = useState<VariantDraft[]>(init.drafts);
  const [activeKey, setActiveKey] = useState(() => init.drafts[0]?.key ?? "");
  const [palette, setPalette] = useState<ColorOption[]>(FALLBACK_COLORS);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmSingle, setConfirmSingle] = useState(false);
  const [removeIndex, setRemoveIndex] = useState<number | null>(null);

  useEffect(() => {
    fetchProductColors()
      .then((colors) => colors.length && setPalette(colors))
      .catch(() => undefined);
    fetchCategories()
      .then((list) => list.length && setCategories(list))
      .catch(() => undefined);
  }, []);

  const values = optionValues(scheme, customValues);
  const optionLabel = optionLabelFor(scheme, customLabel);
  const optionNoun = (optionLabel ?? "size").toLowerCase();
  const optionsTitle = scheme === "none" ? "Stock" : `${optionLabel}s & stock`;
  const issueText = (key: string) => (key === "sizes" ? `at least one ${optionNoun}` : ISSUE_TEXT[key]);

  /** Switch the option list for every colour, keeping matching ticks and stock. */
  function applyScheme(next: OptionSchemeId, nextCustom: string[]) {
    const nextValues = optionValues(next, nextCustom);
    setScheme(next);
    setCustomValues(nextCustom);
    setDrafts((prev) => prev.map((d) => ({ ...d, sizes: sizesFor(nextValues, next, d.sizes) })));
    setErrors((prev) => (prev.variants ? { ...prev, variants: undefined } : prev));
  }

  /** Custom values that still fit another scheme (e.g. 3XL stays for letter sizes). */
  function keepCustomFor(next: OptionSchemeId) {
    if (next === "none") return [];
    const preset = new Set(OPTION_SCHEMES[next].values.map((v) => v.toLowerCase()));
    return customValues
      .map((v) => normalizeOptionValue(next, v))
      .filter((v): v is string => Boolean(v) && !preset.has(String(v).toLowerCase()));
  }

  function changeScheme(next: OptionSchemeId) {
    if (next === scheme) return;
    applyScheme(next, keepCustomFor(next));
  }

  function changeCategory(slug: string) {
    setCategory(slug);
    const rule = categoryRule(slug);
    // New products follow the category; edits only switch when the old scheme doesn't fit.
    const next = !initial || !rule.schemes.includes(scheme) ? rule.defaultScheme : scheme;
    if (next !== scheme) applyScheme(next, keepCustomFor(next));
  }

  function addCustomValue(value: string) {
    const nextCustom = [...customValues, value];
    const nextValues = optionValues(scheme, nextCustom);
    setCustomValues(nextCustom);
    setDrafts((prev) =>
      prev.map((d, i) => ({
        ...d,
        sizes: sizesFor(nextValues, scheme, d.sizes).map((row) =>
          i === activeIndex && row.size === value ? { ...row, enabled: true, stock: Math.max(1, row.stock) } : row,
        ),
      })),
    );
  }

  function removeCustomValue(value: string) {
    const nextCustom = customValues.filter((v) => v !== value);
    const nextValues = optionValues(scheme, nextCustom);
    setCustomValues(nextCustom);
    setDrafts((prev) => prev.map((d) => ({ ...d, sizes: sizesFor(nextValues, scheme, d.sizes) })));
  }

  const visible = hasColors ? drafts : drafts.slice(0, 1);
  const resolved = useMemo(() => resolveVariants(visible), [visible]);
  const activeIndex = Math.max(
    0,
    visible.findIndex((d) => d.key === activeKey),
  );
  const activeDraft = visible[activeIndex] ?? visible[0];
  const activeEffective = resolved[activeIndex] ?? resolved[0];

  function patch(index: number, change: Partial<VariantDraft>) {
    setDrafts((prev) => prev.map((d, i) => (i === index ? { ...d, ...change } : d)));
    setErrors((prev) => {
      if (!prev.variants) return prev;
      const key = visible[index]?.key;
      if (!key || !prev.variants[key]) return prev;
      const next = { ...prev.variants };
      delete next[key];
      return { ...prev, variants: next };
    });
  }

  function setSameAsPrevious(index: number, checked: boolean) {
    setDrafts((prev) => {
      const effective = resolveVariants(prev);
      return prev.map((d, i) => {
        if (i !== index) return d;
        return checked
          ? { ...d, sameAsPrevious: true }
          : {
              ...d,
              ...commercialOf(effective[i]),
              sizes: effective[i].sizes.map((s) => ({
                ...s,
                id: d.sizes.find((own) => own.size === s.size)?.id,
              })),
              sameAsPrevious: false,
            };
      });
    });
  }

  function addColor() {
    const used = new Set(drafts.map((d) => d.color.toLowerCase()));
    const suggestion = palette.find((c) => !used.has(c.name.toLowerCase()));
    const last = resolveVariants(drafts)[drafts.length - 1];
    const next = {
      ...emptyVariant(),
      ...commercialOf(last),
      color: suggestion?.name ?? "",
      hex: suggestion?.hex ?? "#1F1F1F",
      sameAsPrevious: true,
    };
    setDrafts((prev) => [...prev, next]);
    setActiveKey(next.key);
    if (!hasColors) setHasColors(true);
  }

  function removeColor(index: number) {
    const effective = resolveVariants(drafts);
    const next = drafts
      .map((d, i) =>
        i === index + 1 && d.sameAsPrevious
          ? { ...d, ...commercialOf(effective[i]), sameAsPrevious: index > 0 }
          : d,
      )
      .filter((_, i) => i !== index);
    const blank = emptyVariant(sizesFor(values, scheme));
    const focus = next[Math.max(0, index - 1)] ?? next[0] ?? blank;
    setDrafts(next.length ? next : [blank]);
    setActiveKey(focus.key);
  }

  function toggleSize(index: number, size: string, checked: boolean) {
    setDrafts((prev) =>
      prev.map((d, i) =>
        i === index
          ? {
              ...d,
              sizes: d.sizes.map((s) =>
                s.size === size
                  ? { ...s, enabled: checked, stock: checked ? Math.max(s.stock, 1) : 0 }
                  : s,
              ),
            }
          : d,
      ),
    );
  }

  function setStock(index: number, size: string, stock: number | null) {
    setDrafts((prev) =>
      prev.map((d, i) =>
        i === index
          ? {
              ...d,
              sizes: d.sizes.map((s) =>
                s.size === size ? { ...s, stock: Math.max(0, Number(stock) || 0) } : s,
              ),
            }
          : d,
      ),
    );
  }

  function validate(): FieldErrors {
    const next: FieldErrors = { variants: {} };
    const trimmedName = name.trim();
    if (trimmedName.length < 2) next.name = "Give your product a short name (at least 2 characters).";
    if (description.trim().length < 1) {
      next.description = "Add a short description so shoppers know what this is.";
    }

    const names = new Set<string>();
    for (const [i, v] of resolved.entries()) {
      const label = hasColors ? v.color.trim() || `Color ${i + 1}` : "this product";
      const key = visible[i].key;
      const ve: VariantFieldErrors = {};
      if (hasColors) {
        if (!v.color.trim()) {
          ve.color = `Pick or type a name for color ${i + 1}.`;
        } else {
          const colorKey = v.color.trim().toLowerCase();
          if (names.has(colorKey)) {
            ve.color = `"${v.color}" is already used. Each color needs a unique name.`;
          }
          names.add(colorKey);
        }
      }
      if (v.price === "" || Number(v.price) < 0) {
        ve.price = `Enter a selling price for ${label}.`;
      }
      if (v.costPrice === "" || Number(v.costPrice) < 0) {
        ve.costPrice = `Enter your cost for ${label} (private, for profit only).`;
      }
      if (v.discountType === "percent" && Number(v.discountValue) > 100) {
        ve.discount = `Percent discount for ${label} can't be over 100.`;
      } else if (v.discountType === "flat" && Number(v.discountValue) > Number(v.price)) {
        ve.discount = `Flat discount for ${label} can't exceed the price.`;
      } else if (
        v.discountType !== "none" &&
        v.discountEndsAt &&
        new Date(v.discountEndsAt).getTime() <= Date.now()
      ) {
        ve.discount = `“Offer until” for ${label} must be in the future.`;
      }
      if (!v.sizes.some((s) => s.enabled)) {
        ve.sizes = `Turn on at least one ${optionNoun} for ${label}.`;
      }
      const images = v.existingImages.length + v.newFiles.length;
      if (images < 1) ve.images = `Add at least one photo for ${label}.`;
      else if (images > MAX_IMAGES) ve.images = `Maximum ${MAX_IMAGES} photos for ${label}.`;

      if (Object.keys(ve).length > 0) next.variants![key] = ve;
    }

    if (next.variants && Object.keys(next.variants).length === 0) delete next.variants;
    return next;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError("");
    const nextErrors = validate();
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.description || nextErrors.variants) {
      const firstBadKey = nextErrors.variants ? Object.keys(nextErrors.variants)[0] : null;
      if (firstBadKey) setActiveKey(firstBadKey);
      return;
    }

    const variants = resolved;
    const form = new FormData();
    if (!initial) form.append("businessId", businessId);
    form.append("name", name.trim());
    form.append("description", description.trim());
    if (category) form.append("category", category);
    form.append("optionScheme", scheme);
    if (scheme === "custom") form.append("optionLabel", customLabel.trim());
    form.append(
      "colorVariants",
      JSON.stringify(
        variants.map((v) => ({
          ...(v.id ? { _id: v.id } : {}),
          color: hasColors ? v.color.trim() : null,
          hex: hasColors ? v.hex : null,
          price: Number(v.price) || 0,
          costPrice: Number(v.costPrice) || 0,
          discountType: v.discountType,
          discountValue: v.discountType === "none" ? 0 : Number(v.discountValue) || 0,
          discountEndsAt:
            v.discountType === "none" ? null : v.discountEndsAt,
          keepImages: v.existingImages,
          newImageCount: v.newFiles.length,
          sizes: v.sizes
            .filter((s) => s.enabled)
            .map((s) => ({ ...(s.id ? { _id: s.id } : {}), size: s.size, stock: s.stock })),
        })),
      ),
    );
    variants.forEach((v, i) =>
      v.newFiles.forEach((file) => form.append(`variantImages_${i}`, file)),
    );

    setSubmitting(true);
    try {
      const product = initial
        ? await updateProduct(initial.id, form)
        : await createProduct(form);
      onSaved(product);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSubmitting(false);
    }
  }


  const totalStock = resolved.reduce(
    (sum, v) => sum + v.sizes.filter((s) => s.enabled).reduce((s2, r) => s2 + r.stock, 0),
    0,
  );

  const seenNames = new Map<string, number>();
  const issuesByIndex = resolved.map((v) => {
    const list = variantCompleteness(v, hasColors);
    if (hasColors && v.color.trim()) {
      const k = v.color.trim().toLowerCase();
      seenNames.set(k, (seenNames.get(k) ?? 0) + 1);
    }
    if (discountIssue(v)) list.push("discount");
    return list;
  });
  if (hasColors) {
    resolved.forEach((v, i) => {
      const k = v.color.trim().toLowerCase();
      if (k && (seenNames.get(k) ?? 0) > 1 && resolved.findIndex((o) => o.color.trim().toLowerCase() === k) !== i) {
        issuesByIndex[i].push("duplicate");
      }
    });
  }
  const nameOk = name.trim().length >= 2;
  const descOk = description.trim().length >= 1;
  const single = issuesByIndex[0] ?? [];
  const checklist: { label: string; ok: boolean; need?: string }[] = [
    { label: "Product name", ok: nameOk, need: "a product name" },
    { label: "Description", ok: descOk, need: "a description" },
    ...(hasColors
      ? visible.map((d, i) => ({
          label: d.color.trim() || `Color ${i + 1}`,
          ok: issuesByIndex[i].length === 0,
          need: issuesByIndex[i].length ? `${issueText(issuesByIndex[i][0])} for ${d.color.trim() || `color ${i + 1}`}` : undefined,
        }))
      : [
          { label: "Photos", ok: !single.includes("photos"), need: "at least one photo" },
          {
            label: "Price & cost",
            ok: !single.some((x) => x === "price" || x === "cost" || x === "discount"),
            need: issueText(single.find((x) => x === "price" || x === "cost" || x === "discount") ?? "price"),
          },
          { label: optionsTitle, ok: !single.includes("sizes"), need: issueText("sizes") },
        ]),
  ];
  const missing = checklist.filter((c) => !c.ok);
  const complete = missing.length === 0;
  const doneCount = checklist.length - missing.length;

  const locked = hasColors && activeIndex > 0 && Boolean(activeDraft?.sameAsPrevious);
  const label = hasColors ? activeDraft?.color.trim() || `Color ${activeIndex + 1}` : "this product";
  const prevLabel = activeIndex > 0 ? visible[activeIndex - 1]?.color.trim() || `Color ${activeIndex}` : "";
  const activeVariantErrors = activeDraft ? errors.variants?.[activeDraft.key] : undefined;
  const firstVariantErrors = errors.variants?.[visible[0]?.key ?? ""];
  const first = resolved[0];
  const firstPays = first ? sellingPreview(first) : 0;

  function chooseColors(multi: boolean) {
    if (multi === hasColors) return;
    if (multi) {
      setHasColors(true);
      setDrafts((prev) =>
        prev[0].color
          ? prev
          : [{ ...prev[0], color: palette[0]?.name ?? "Black", hex: palette[0]?.hex ?? "#1F1F1F" }, ...prev.slice(1)],
      );
      return;
    }
    if (drafts.length > 1) {
      setConfirmSingle(true);
      return;
    }
    setHasColors(false);
  }

  const cancelControl = cancelHref ? (
    <Link href={cancelHref} className="pp-btn pp-btn-ghost">
      Cancel
    </Link>
  ) : onCancel ? (
    <button type="button" className="pp-btn pp-btn-ghost" onClick={onCancel}>
      Cancel
    </button>
  ) : null;

  const editor = activeDraft && activeEffective ? (
    <>
      <div className="npf-block">
        <h3>
          Photos <i className="npf-req">*</i>
        </h3>
        <ImagesField
          variant={activeDraft}
          label={label}
          error={activeVariantErrors?.images}
          onChange={(change) => patch(activeIndex, change)}
        />
      </div>
      {locked ? null : (
        <>
          <div className="npf-block">
            <h3>Price</h3>
            <PriceFields
              v={activeEffective}
              errors={activeVariantErrors}
              onPatch={(change) => patch(activeIndex, change)}
            />
          </div>
          <div className="npf-block">
            <h3>
              {optionsTitle} <i className="npf-req">*</i>
            </h3>
            <SizesFields
              v={activeEffective}
              scheme={scheme}
              noun={optionNoun}
              error={activeVariantErrors?.sizes}
              onToggle={(size, checked) => toggleSize(activeIndex, size, checked)}
              onStock={(size, stock) => setStock(activeIndex, size, stock)}
            />
          </div>
        </>
      )}
    </>
  ) : null;

  return (
    <form className="npf" onSubmit={onSubmit} noValidate>
      <div className="npf-layout">
        <div className="npf-main">
          <section className="pp-card npf-sec">
            <SectionHead n={1} title="Basics" sub="What shoppers read first on your listing." />
            <div className="npf-field">
              <label htmlFor="npf-name">
                Product name <i className="npf-req">*</i>
              </label>
              <div className={`pp-input${errors.name ? " has-error" : ""}`}>
                <input
                  id="npf-name"
                  value={name}
                  maxLength={80}
                  placeholder="e.g. Embroidered lawn kurta"
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                  }}
                />
                <span className="npf-count">{name.length}/80</span>
              </div>
              {errors.name ? <span className="npf-err">{errors.name}</span> : null}
            </div>
            <div className="npf-field">
              <label htmlFor="npf-desc">
                Description <i className="npf-req">*</i>
              </label>
              <textarea
                id="npf-desc"
                className={`pp-textarea${errors.description ? " has-error" : ""}`}
                rows={4}
                maxLength={600}
                value={description}
                placeholder="Fabric, fit, work, care — what a shopper would ask you at the stall."
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errors.description) setErrors((p) => ({ ...p, description: undefined }));
                }}
              />
              <span className="npf-hint npf-hint-row">
                {errors.description ? <span className="npf-err">{errors.description}</span> : <span>Short and specific works best.</span>}
                <span>{description.length}/600</span>
              </span>
            </div>
            <div className="npf-field">
              <label htmlFor="npf-category">Category</label>
              <Select
                id="npf-category"
                className="npf-category"
                value={category || undefined}
                placeholder="Choose a category"
                options={categories.map((c) => ({ value: c.slug, label: c.name }))}
                onChange={(slug: string) => changeCategory(slug)}
              />
              <span className="npf-hint">Sets the size type below — you can still change it.</span>
            </div>
            <OptionSchemeField
              category={category}
              scheme={scheme}
              values={values}
              customValues={customValues}
              customLabel={customLabel}
              onScheme={changeScheme}
              onAddCustom={addCustomValue}
              onRemoveCustom={removeCustomValue}
              onCustomLabel={setCustomLabel}
            />
          </section>

          <section className="pp-card npf-sec">
            <SectionHead n={2} title="Colors" sub="Does this product come in more than one color?" />
            <div className="npf-radios" role="radiogroup" aria-label="Colors">
              <button type="button" role="radio" aria-checked={!hasColors} className={`npf-radio${!hasColors ? " is-on" : ""}`} onClick={() => chooseColors(false)}>
                <span className="npf-dot" aria-hidden />
                <span>
                  <strong>One color</strong>
                  <small>One set of photos, one price, one stock list.</small>
                </span>
                <span className="npf-radio-art" aria-hidden>
                  <i style={{ background: "#3f3a32" }} />
                </span>
              </button>
              <button type="button" role="radio" aria-checked={hasColors} className={`npf-radio${hasColors ? " is-on" : ""}`} onClick={() => chooseColors(true)}>
                <span className="npf-dot" aria-hidden />
                <span>
                  <strong>Multiple colors</strong>
                  <small>Each color gets its own photos. Price and sizes can match the previous color.</small>
                </span>
                <span className="npf-radio-art" aria-hidden>
                  <i style={{ background: "#6E1F2B" }} />
                  <i style={{ background: "#D9C7A7" }} />
                  <i style={{ background: "#1F2A44" }} />
                </span>
              </button>
            </div>
          </section>

          {!hasColors && activeDraft && activeEffective ? (
            <>
              <section className="pp-card npf-sec">
                <SectionHead
                  n={3}
                  title={
                    <>
                      Photos <i className="npf-req">*</i>
                    </>
                  }
                  sub="Up to 5. Clear, well-lit photos sell faster."
                />
                <ImagesField
                  variant={visible[0]}
                  label="this product"
                  error={firstVariantErrors?.images}
                  onChange={(change) => patch(0, change)}
                />
              </section>
              <section className="pp-card npf-sec">
                <SectionHead n={4} title="Price" sub="Set what shoppers pay and what it costs you." />
                <PriceFields
                  v={resolved[0]}
                  errors={firstVariantErrors}
                  onPatch={(change) => patch(0, change)}
                />
              </section>
              <section className="pp-card npf-sec">
                <SectionHead
                  n={5}
                  title={
                    <>
                      {optionsTitle} <i className="npf-req">*</i>
                    </>
                  }
                  sub={
                    scheme === "none"
                      ? "How many do you have? Shoppers pick colour and quantity only."
                      : `Tick the ${optionNoun}s you sell, then set how many of each you have.`
                  }
                />
                <SizesFields
                  v={resolved[0]}
                  scheme={scheme}
                  noun={optionNoun}
                  error={firstVariantErrors?.sizes}
                  onToggle={(size, checked) => toggleSize(0, size, checked)}
                  onStock={(size, stock) => setStock(0, size, stock)}
                />
              </section>
            </>
          ) : null}

          {hasColors ? (
            <section className="pp-card npf-sec">
              <SectionHead
                n={3}
                title="Colors, photos, price & stock"
                sub="Pick a color on the left to edit it. Each color needs its own photos."
              />
              <div className="npf-multi">
                <aside className="npf-clist" aria-label="Colors">
                  <ul>
                    {visible.map((d, i) => {
                      const issues = issuesByIndex[i];
                      const ev = resolved[i];
                      const stock = ev.sizes.filter((s) => s.enabled).reduce((a, s) => a + s.stock, 0);
                      return (
                        <li key={d.key}>
                          <button type="button" className={d.key === activeDraft?.key ? "is-active" : undefined} onClick={() => setActiveKey(d.key)}>
                            <span className="pp-swatch" style={{ background: d.hex, width: 22, height: 22 }} />
                            <span className="pp-cell" style={{ flex: 1 }}>
                              <strong>{d.color.trim() || `Color ${i + 1}`}</strong>
                              <small>
                                {ev.price !== "" ? money(sellingPreview(ev)) : "No price"} · {stock} in stock
                                {i > 0 && d.sameAsPrevious ? " · same as above" : ""}
                              </small>
                            </span>
                            {issues.length ? (
                              <span className="pp-pill is-warn no-dot">Needs {issues[0] === "duplicate" ? "new name" : issues[0] === "sizes" ? optionNoun : issues[0]}</span>
                            ) : (
                              <span className="pp-pill is-ok no-dot">Ready</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <button type="button" className="npf-add-color" onClick={addColor}>
                    <PIcon name="plus" size={15} /> Add another color
                  </button>
                </aside>

                {activeDraft ? (
                  <div className="npf-editor">
                    <div className="npf-editor-head">
                      <span className="pp-swatch" style={{ background: activeDraft.hex, width: 26, height: 26 }} />
                      <div>
                        <h3>{label}</h3>
                        <span className="pp-small">
                          Color {activeIndex + 1} of {visible.length}
                        </span>
                      </div>
                      {visible.length > 1 ? (
                        <button type="button" className="pp-btn pp-btn-ghost pp-btn-sm npf-remove" onClick={() => setRemoveIndex(activeIndex)}>
                          <PIcon name="trash" size={14} /> Remove color
                        </button>
                      ) : null}
                    </div>

                    <div className="npf-block">
                      <div className="npf-field">
                        <label htmlFor="npf-color">
                          Color name <i className="npf-req">*</i>
                        </label>
                        <div className="npf-color-row">
                          <div className={`pp-input${activeVariantErrors?.color ? " has-error" : ""}`} style={{ maxWidth: 260 }}>
                            <input
                              id="npf-color"
                              value={activeDraft.color}
                              maxLength={40}
                              placeholder="e.g. Maroon"
                              onChange={(e) => patch(activeIndex, { color: e.target.value })}
                            />
                          </div>
                          <label className="npf-hex" title="Custom color">
                            <input type="color" value={activeDraft.hex} onChange={(e) => patch(activeIndex, { hex: e.target.value.toUpperCase() })} />
                            <span className="pp-swatch" style={{ background: activeDraft.hex, width: 20, height: 20 }} />
                            <span className="pp-mono">{activeDraft.hex.toUpperCase()}</span>
                          </label>
                        </div>
                        {activeVariantErrors?.color ? <span className="npf-err">{activeVariantErrors.color}</span> : null}
                        <div className="npf-palette">
                          {palette.map((c) => (
                            <button
                              key={c.name}
                              type="button"
                              className={activeDraft.color.trim().toLowerCase() === c.name.toLowerCase() ? "is-on" : undefined}
                              onClick={() => patch(activeIndex, { color: c.name, hex: c.hex })}
                            >
                              <span className="pp-swatch" style={{ background: c.hex }} />
                              {c.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {activeIndex > 0 ? (
                      <div className={`npf-same${activeDraft.sameAsPrevious ? " is-on" : ""}`}>
                        <label>
                          <input type="checkbox" checked={activeDraft.sameAsPrevious} onChange={(e) => setSameAsPrevious(activeIndex, e.target.checked)} />
                          <span className="npf-box" aria-hidden>
                            <PIcon name="check" size={12} />
                          </span>
                          <span>
                            <strong>Same price, discount, cost and sizes as {prevLabel}</strong>
                            <small>
                              {activeDraft.sameAsPrevious
                                ? "Untick to set a different price or stock for this color."
                                : `Tick to copy ${prevLabel} again.`}
                            </small>
                          </span>
                        </label>
                        {activeDraft.sameAsPrevious && activeEffective ? (
                          <dl className="npf-mirror">
                            <div>
                              <dt>Customer pays</dt>
                              <dd>{activeEffective.price !== "" ? money(sellingPreview(activeEffective)) : "—"}</dd>
                            </div>
                            <div>
                              <dt>Your cost</dt>
                              <dd>{activeEffective.costPrice !== "" ? money(Number(activeEffective.costPrice) || 0) : "—"}</dd>
                            </div>
                            <div>
                              <dt>Discount</dt>
                              <dd>
                                {activeEffective.discountType === "none"
                                  ? "None"
                                  : activeEffective.discountType === "percent"
                                    ? `${activeEffective.discountValue}% off`
                                    : `${money(Number(activeEffective.discountValue) || 0)} off`}
                              </dd>
                            </div>
                            <div>
                              <dt>{scheme === "none" ? "Stock" : `${optionLabel}s`}</dt>
                              <dd>
                                {scheme === "none"
                                  ? `${activeEffective.sizes[0]?.stock ?? 0} in stock`
                                  : activeEffective.sizes.filter((s) => s.enabled).map((s) => `${s.size}·${s.stock}`).join("  ") || "None yet"}
                              </dd>
                            </div>
                          </dl>
                        ) : null}
                      </div>
                    ) : null}

                    {editor}
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="npf-side">
          <div className="pp-card npf-preview">
            <span className="npf-side-label">Shop preview</span>
            <PreviewCover draft={visible[0]} />
            <div className="npf-preview-body">
              <strong>{name.trim() || "Product name"}</strong>
              <span className="npf-preview-price">
                {first && first.price !== "" ? money(firstPays) : "PKR —"}
                {first && first.price !== "" && firstPays < (Number(first.price) || 0) ? <s>{money(Number(first.price) || 0)}</s> : null}
              </span>
              {hasColors ? (
                <span className="npf-preview-dots">
                  {visible.map((d) => (
                    <span key={d.key} className="pp-swatch" style={{ background: d.hex, width: 12, height: 12 }} title={d.color} />
                  ))}
                </span>
              ) : null}
              <small>
                {hasColors ? `${visible.length} ${visible.length === 1 ? "color" : "colors"} · ` : ""}
                {totalStock} in stock
              </small>
            </div>
          </div>
          <div className="pp-card npf-check">
            <div className="npf-check-head">
              <span className="npf-side-label">Ready to {initial ? "save" : "publish"}</span>
              <b>
                {doneCount}/{checklist.length}
              </b>
            </div>
            <div className="npf-meter">
              <i style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
            </div>
            <ul>
              {checklist.map((c, i) => (
                <li key={`${c.label}-${i}`} className={c.ok ? "is-ok" : undefined}>
                  <span className="npf-check-ico">{c.ok ? <PIcon name="check" size={11} /> : null}</span>
                  {c.label}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {submitError ? <p className="pp-alert is-error">{submitError}</p> : null}

      <div className="npf-foot">
        <div className="npf-foot-text">
          <strong>
            {hasColors ? `${visible.length} ${visible.length === 1 ? "color" : "colors"} · ` : ""}
            {totalStock} in stock
          </strong>
          <span className={complete ? "is-ok" : undefined}>
            {complete ? "Everything looks good." : `Still needed: ${missing[0].need ?? missing[0].label}`}
          </span>
        </div>
        {cancelControl}
        <button type="submit" className="pp-btn pp-btn-primary pp-btn-lg" disabled={!complete || submitting}>
          {submitting ? <Spinner size="sm" className="is-light" /> : <PIcon name="check" size={16} />}
          {submitting ? "Saving…" : initial ? "Save changes" : "Create product"}
        </button>
      </div>

      <PartnerConfirm
        open={confirmSingle}
        tone="warn"
        icon="swap"
        title="Switch to one color?"
        confirmLabel="Use one color"
        cancelLabel="Keep colors"
        onCancel={() => setConfirmSingle(false)}
        onConfirm={() => {
          setConfirmSingle(false);
          setHasColors(false);
          if (drafts[0]) setActiveKey(drafts[0].key);
        }}
      >
        Only <strong>{drafts[0]?.color.trim() || "the first color"}</strong>&apos;s photos, price and stock will be saved. The
        other {drafts.length - 1} {drafts.length - 1 === 1 ? "color is" : "colors are"} hidden while you stay on one color.
      </PartnerConfirm>

      <PartnerConfirm
        open={removeIndex !== null}
        tone="danger"
        icon="trash"
        title={`Remove ${removeIndex !== null ? visible[removeIndex]?.color.trim() || `color ${removeIndex + 1}` : "color"}?`}
        confirmLabel="Remove color"
        onCancel={() => setRemoveIndex(null)}
        onConfirm={() => {
          if (removeIndex !== null) removeColor(removeIndex);
          setRemoveIndex(null);
        }}
      >
        Its photos, price and stock will be removed from this product{initial ? " when you save" : ""}.
      </PartnerConfirm>
    </form>
  );
}

function PreviewCover({ draft }: { draft?: VariantDraft }) {
  const file = draft && draft.existingImages.length === 0 ? draft.newFiles[0] : undefined;
  const fileUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
  }, [fileUrl]);
  const url = draft?.existingImages[0] ?? fileUrl;
  return (
    <div className="npf-preview-img">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" />
      ) : (
        <span>
          <PIcon name="image" size={26} />
          Cover photo
        </span>
      )}
    </div>
  );
}
