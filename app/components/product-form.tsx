"use client";

import { DatePicker, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fetchCategories, type Category } from "../lib/api";
import {
  effectiveOptionScheme,
  MAX_OPTION_LABEL_LENGTH,
  MAX_OPTION_VALUE_LENGTH,
  NO_OPTION_VALUE,
  normalizeOptionValue,
  OPTION_GROUPS,
  OPTION_SCHEMES,
  optionLabelFor,
  suggestedScheme,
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
  /**
   * For the 2nd+ colour: reuse the previous colour's price, discount and cost.
   * Sizes and stock are always the colour's own.
   */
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
  category?: string;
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
const STOCK_MAX = 99999;
const FALLBACK_COLORS: ColorOption[] = [
  { name: "Black", hex: "#1F1F1F" },
  { name: "White", hex: "#F7F5F0" },
  { name: "Beige", hex: "#D9C7A7" },
  { name: "Maroon", hex: "#6E1F2B" },
  { name: "Navy", hex: "#1F2A44" },
  { name: "Sage", hex: "#9CAF88" },
];

const STEPS = [
  { title: "Basics", sub: "Name, category, photos" },
  { title: "Price & stock", sub: "Price, colors, discount" },
  { title: "Sizes", sub: "Size type and stock" },
] as const;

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
  // New products start with "No size" whatever the category; edits keep the saved scheme.
  const scheme: OptionSchemeId = initial ? (initial.optionScheme ?? effectiveOptionScheme(initial)) : "none";
  const customValues = initialCustomValues(initial, scheme);
  return { category, scheme, customValues, customLabel: initial?.customOptionLabel ?? "" };
}

function emptyVariant(sizes: SizeDraft[]): VariantDraft {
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

/** The price fields a colour can share with the previous one (not photos, name or sizes). */
function commercialOf(v: VariantDraft) {
  return {
    price: v.price,
    costPrice: v.costPrice,
    discountType: v.discountType,
    discountValue: v.discountValue,
    discountEndsAt: v.discountEndsAt,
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

/** Resolve the effective prices, following "same as previous". */
function resolveVariants(drafts: VariantDraft[]): VariantDraft[] {
  const out: VariantDraft[] = [];
  drafts.forEach((d, i) => {
    out.push(i > 0 && d.sameAsPrevious ? { ...d, ...commercialOf(out[i - 1]) } : d);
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

/** Small caption under an option chip, e.g. "EU 42 · UK 8". */
function hintFor(scheme: OptionSchemeId, value: string, compact = false): string {
  if (scheme === "none" || scheme === "custom") return "";
  return OPTION_SCHEMES[scheme].valueHint?.(value, compact) ?? "";
}

function isPast(iso: string) {
  return new Date(iso).getTime() <= Date.now();
}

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

function StockStepper({
  value,
  label,
  onChange,
}: {
  value: number;
  label: string;
  onChange: (stock: number) => void;
}) {
  return (
    <div className="npf-qty">
      <button type="button" aria-label={`One fewer ${label}`} disabled={value <= 0} onClick={() => onChange(value - 1)}>
        <PIcon name="minus" size={14} />
      </button>
      <input
        inputMode="numeric"
        aria-label={`Stock for ${label}`}
        value={value}
        onChange={(e) => onChange(Math.min(STOCK_MAX, Number(digits(e.target.value, 5)) || 0))}
        onFocus={(e) => e.target.select()}
      />
      <button type="button" aria-label={`One more ${label}`} disabled={value >= STOCK_MAX} onClick={() => onChange(value + 1)}>
        <PIcon name="plus" size={14} />
      </button>
    </div>
  );
}

/** Stock for products without sizes: a single quantity. Lives in the "Price & stock" step. */
function PlainStock({ v, onStock }: { v: VariantDraft; onStock: (stock: number) => void }) {
  const row = v.sizes[0];
  return (
    <div className="npf-stock">
      <div className="npf-stock-row">
        <span className="npf-stock-size is-plain">Quantity in stock</span>
        {row ? <StockStepper value={row.stock} label="this item" onChange={onStock} /> : null}
        {row && row.stock > 0 ? <span className="pp-pill is-ok">Selling</span> : <span className="pp-pill is-out">0 = sold out</span>}
      </div>
    </div>
  );
}

/** Shown in "Price & stock" when the product has sizes: stock is counted per size in the Sizes step. */
function StockMovedNote({ total, noun, onGo }: { total: number; noun: string; onGo: () => void }) {
  return (
    <div className="npf-note">
      <PIcon name="info" size={16} />
      <span>
        Stock is counted per {noun} in the <b>Sizes</b> step — {total.toLocaleString("en-PK")} in stock so far.
      </span>
      <button type="button" className="pp-btn pp-btn-secondary pp-btn-sm" onClick={onGo}>
        Go to Sizes
      </button>
    </div>
  );
}

/** Step 3: the size-type picker (grouped by category) plus the label for a custom type. */
function SchemePicker({
  scheme,
  categoryName,
  suggestion,
  customLabel,
  onScheme,
  onCustomLabel,
}: {
  scheme: OptionSchemeId;
  categoryName: string;
  suggestion: OptionSchemeId | null;
  customLabel: string;
  onScheme: (scheme: OptionSchemeId) => void;
  onCustomLabel: (label: string) => void;
}) {
  const options = [
    { value: "none", label: "No size", suggested: false },
    ...OPTION_GROUPS.map((group) => ({
      label: group.name,
      options: group.schemes.map((id) => ({
        value: id,
        label: OPTION_SCHEMES[id].name,
        suggested: id === suggestion,
      })),
    })),
  ];
  const def = OPTION_SCHEMES[scheme];
  return (
    <div className="npf-field npf-scheme">
      <label id="npf-scheme-label" htmlFor="npf-scheme-select">
        Size type
      </label>
      <Select
        id="npf-scheme-select"
        className="npf-scheme-select"
        aria-labelledby="npf-scheme-label"
        showSearch={{ optionFilterProp: "label" }}
        value={scheme}
        options={options}
        popupMatchSelectWidth
        listHeight={360}
        onChange={(id: OptionSchemeId) => onScheme(id)}
        optionRender={(option) => (
          <span className="npf-opt">
            <span>{option.label}</span>
            {(option.data as { suggested?: boolean }).suggested ? <i>Suggested</i> : null}
          </span>
        )}
      />
      <span className="npf-hint">
        {scheme === "none" ? "Shoppers pick colour and quantity only. Choose a type if this item comes in sizes." : def.hint}
      </span>
      {suggestion && suggestion !== scheme ? (
        <span className="npf-suggest">
          Suggested for {categoryName || "this category"}:{" "}
          <button type="button" onClick={() => onScheme(suggestion)}>
            {OPTION_SCHEMES[suggestion].name}
          </button>
        </span>
      ) : null}

      {scheme === "custom" ? (
        <div className="npf-field npf-scheme-label">
          <label htmlFor="npf-opt-label">Name of your option</label>
          <div className="pp-input">
            <input
              id="npf-opt-label"
              maxLength={MAX_OPTION_LABEL_LENGTH}
              placeholder="e.g. Length (inches), Pack of, Storage"
              value={customLabel}
              onChange={(e) => onCustomLabel(e.target.value)}
            />
          </div>
          <span className="npf-hint">
            Shoppers see it on the product page, cart and order, e.g. “{customLabel.trim() || "Length (inches)"}: 12”. Leave empty for “Option”.
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** Step 3: tick sizes, add your own, set the stock for each — all in one place. */
function SizesPanel({
  v,
  scheme,
  noun,
  customValues,
  error,
  onToggle,
  onStock,
  onAddCustom,
  onRemoveCustom,
}: {
  v: VariantDraft;
  scheme: OptionSchemeId;
  /** Lower-case option name, e.g. "size", "ring size", "volume". */
  noun: string;
  customValues: string[];
  error?: string;
  onToggle: (size: string, checked: boolean) => void;
  onStock: (size: string, stock: number) => void;
  onAddCustom: (value: string) => void;
  onRemoveCustom: (value: string) => void;
}) {
  const def = OPTION_SCHEMES[scheme];
  const [draft, setDraft] = useState("");
  const [addError, setAddError] = useState("");
  const [bulk, setBulk] = useState("");
  const on = v.sizes.filter((s) => s.enabled);
  const total = on.reduce((sum, s) => sum + s.stock, 0);
  const isOwn = (size: string) => customValues.some((c) => c.toLowerCase() === size.toLowerCase());

  function add() {
    const value = normalizeOptionValue(scheme, draft);
    if (!value) {
      setAddError(
        scheme === "custom"
          ? "Type a value, e.g. 12."
          : `“${draft.trim()}” doesn’t look like a ${noun} for ${def.name}. Example: ${def.customPlaceholder.replace(/^e\.g\. /, "")}`,
      );
      return;
    }
    if (v.sizes.some((s) => s.size.toLowerCase() === value.toLowerCase())) {
      setAddError(`${value} is already in the list.`);
      return;
    }
    onAddCustom(value);
    setDraft("");
    setAddError("");
  }

  return (
    <div className="npf-sizes">
      <div className="npf-substep">
        <b>1</b> Which {noun}s do you sell? <i className="npf-req">*</i>
      </div>
      {v.sizes.length === 0 ? (
        <p className="npf-sizes-empty">Add your first {noun} below, then set how many you have.</p>
      ) : (
        <div className="npf-chips">
          {v.sizes.map((s) => {
            const caption = hintFor(scheme, s.size, true);
            return (
              <div key={s.size} className="npf-chip-wrap">
                <label className={`npf-chip${s.enabled ? " is-on" : ""}${s.size.length > 6 ? " is-wide" : ""}`}>
                  <input type="checkbox" checked={s.enabled} onChange={(e) => onToggle(s.size, e.target.checked)} />
                  <span className="npf-box" aria-hidden>
                    <PIcon name="check" size={12} />
                  </span>
                  <span className="npf-chip-text">
                    <strong>{s.size}</strong>
                    {caption ? <small>{caption}</small> : null}
                  </span>
                </label>
                {isOwn(s.size) ? (
                  <button type="button" className="npf-chip-x" aria-label={`Remove ${s.size}`} onClick={() => onRemoveCustom(s.size)}>
                    <PIcon name="x" size={11} />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {def.customPlaceholder ? (
        <div className="npf-scheme-add-wrap">
          <div className="npf-scheme-add">
            <div className={`pp-input${addError ? " has-error" : ""}`}>
              <input
                aria-label={`Add your own ${noun}`}
                placeholder={`Add your own — ${def.customPlaceholder}`}
                value={draft}
                maxLength={MAX_OPTION_VALUE_LENGTH}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (addError) setAddError("");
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
          {addError ? <span className="npf-err">{addError}</span> : null}
        </div>
      ) : null}

      <div className="npf-substep">
        <b>2</b> How many of each do you have?
      </div>
      {error ? <span className="npf-err">{error}</span> : null}
      {on.length === 0 ? (
        <p className="npf-sizes-empty">Tick at least one {noun} above to set its stock.</p>
      ) : (
        <div className="npf-stock">
          {on.length > 1 ? (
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
          ) : null}
          {on.map((s) => {
            const caption = hintFor(scheme, s.size, false);
            return (
              <div key={s.size} className="npf-stock-row">
                <span className="npf-stock-size">
                  <strong>{s.size}</strong>
                  {caption ? <small>{caption}</small> : null}
                </span>
                <StockStepper value={s.stock} label={`${noun} ${s.size}`} onChange={(n) => onStock(s.size, n)} />
                {s.stock > 0 ? <span className="pp-pill is-ok">Selling</span> : <span className="pp-pill is-out">0 = sold out</span>}
              </div>
            );
          })}
          <div className="npf-stock-total">
            <span>Total in stock</span>
            <strong className="pp-num">{total.toLocaleString("en-PK")}</strong>
          </div>
        </div>
      )}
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
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState(init.category);
  const [categories, setCategories] = useState<Category[]>(FALLBACK_CATEGORIES);
  const [scheme, setScheme] = useState<OptionSchemeId>(init.scheme);
  const [customValues, setCustomValues] = useState<string[]>(init.customValues);
  const [customLabel, setCustomLabel] = useState(init.customLabel);
  const [drafts, setDrafts] = useState<VariantDraft[]>(init.drafts);
  const [activeKey, setActiveKey] = useState(() => init.drafts[0]?.key ?? "");
  const [palette, setPalette] = useState<ColorOption[]>(FALLBACK_COLORS);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [stepError, setStepError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmSingle, setConfirmSingle] = useState(false);
  const [removeIndex, setRemoveIndex] = useState<number | null>(null);
  const topRef = useRef<HTMLElement | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    fetchProductColors()
      .then((colors) => colors.length && setPalette(colors))
      .catch(() => undefined);
    fetchCategories()
      .then((list) => list.length && setCategories(list))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step]);

  const values = optionValues(scheme, customValues);
  const optionLabel = optionLabelFor(scheme, customLabel);
  // A custom unit like "Length (inches)" reads badly with an "s" added, so use a neutral word for it.
  const optionNoun = scheme === "custom" ? "value" : (optionLabel ?? "size").toLowerCase();
  const categoryName = categories.find((c) => c.slug === category)?.name ?? "";
  const suggestion = suggestedScheme(category || null);

  /** Switch the option list for every colour, keeping matching ticks and stock. */
  function applyScheme(next: OptionSchemeId, nextCustom: string[]) {
    const nextValues = optionValues(next, nextCustom);
    setScheme(next);
    setCustomValues(nextCustom);
    setDrafts((prev) => prev.map((d) => ({ ...d, sizes: sizesFor(nextValues, next, d.sizes) })));
    setErrors((prev) => (prev.variants ? { ...prev, variants: undefined } : prev));
  }

  function changeScheme(next: OptionSchemeId) {
    if (next === scheme) return;
    // Own values belong to the type they were typed for, so a new type starts clean.
    applyScheme(next, []);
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
          : { ...d, ...commercialOf(effective[i]), sameAsPrevious: false };
      });
    });
  }

  function addColor() {
    const used = new Set(drafts.map((d) => d.color.toLowerCase()));
    const suggestionColor = palette.find((c) => !used.has(c.name.toLowerCase()));
    const last = resolveVariants(drafts)[drafts.length - 1];
    const next: VariantDraft = {
      ...emptyVariant(last.sizes.map((s) => ({ size: s.size, enabled: s.enabled, stock: s.stock }))),
      ...commercialOf(last),
      color: suggestionColor?.name ?? "",
      hex: suggestionColor?.hex ?? "#1F1F1F",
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
    clearSizeError(index);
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

  function clearSizeError(index: number) {
    const key = visible[index]?.key;
    setErrors((prev) => {
      if (!key || !prev.variants?.[key]?.sizes) return prev;
      const next = { ...prev.variants };
      next[key] = { ...next[key], sizes: undefined };
      return { ...prev, variants: next };
    });
  }

  /** Copy the colour being edited's ticked sizes and stock to every other colour. */
  function copySizesToAll() {
    const source = activeDraft?.sizes ?? [];
    setDrafts((prev) =>
      prev.map((d) =>
        d.key === activeDraft?.key
          ? d
          : {
              ...d,
              sizes: d.sizes.map((row) => {
                const from = source.find((s) => s.size === row.size);
                return from ? { ...row, enabled: from.enabled, stock: from.stock } : row;
              }),
            },
      ),
    );
  }

  /** Only the fields a given step owns; nothing here is checked on a step the user isn't on. */
  function stepErrors(s: number): FieldErrors {
    const out: FieldErrors = {};
    const byKey: Record<string, VariantFieldErrors> = {};
    const mark = (key: string, e: VariantFieldErrors) => {
      byKey[key] = { ...byKey[key], ...e };
    };

    if (s === 0) {
      if (name.trim().length < 2) out.name = "Give your product a short name (at least 2 characters).";
      if (!category) out.category = "Choose a category so shoppers can find it.";
      const first = visible[0];
      const images = first.existingImages.length + first.newFiles.length;
      if (images < 1) mark(first.key, { images: "Add at least one photo." });
      else if (images > MAX_IMAGES) mark(first.key, { images: `Maximum ${MAX_IMAGES} photos.` });
    }

    if (s === 1) {
      const names = new Set<string>();
      for (const [i, v] of resolved.entries()) {
        const label = hasColors ? v.color.trim() || `Color ${i + 1}` : "this product";
        const key = visible[i].key;
        if (hasColors) {
          if (!v.color.trim()) {
            mark(key, { color: `Pick or type a name for color ${i + 1}.` });
          } else {
            const colorKey = v.color.trim().toLowerCase();
            if (names.has(colorKey)) {
              mark(key, { color: `"${v.color}" is already used. Each color needs a unique name.` });
            }
            names.add(colorKey);
          }
        }
        if (v.price === "" || Number(v.price) < 0) {
          mark(key, { price: `Enter a selling price for ${label}.` });
        }
        if (v.costPrice === "" || Number(v.costPrice) < 0) {
          mark(key, { costPrice: `Enter your cost for ${label} (private, for profit only).` });
        }
        if (v.discountType === "percent" && Number(v.discountValue) > 100) {
          mark(key, { discount: `Percent discount for ${label} can't be over 100.` });
        } else if (v.discountType === "flat" && Number(v.discountValue) > Number(v.price)) {
          mark(key, { discount: `Flat discount for ${label} can't exceed the price.` });
        } else if (v.discountType !== "none" && v.discountEndsAt && isPast(v.discountEndsAt)) {
          mark(key, { discount: `“Offer until” for ${label} must be in the future.` });
        }
        if (i > 0) {
          const images = v.existingImages.length + v.newFiles.length;
          if (images < 1) mark(key, { images: `Add at least one photo for ${label}.` });
          else if (images > MAX_IMAGES) mark(key, { images: `Maximum ${MAX_IMAGES} photos for ${label}.` });
        }
      }
    }

    if (s === 2 && scheme !== "none") {
      for (const [i, v] of resolved.entries()) {
        if (!v.sizes.some((row) => row.enabled)) {
          const label = hasColors ? v.color.trim() || `Color ${i + 1}` : "this product";
          mark(visible[i].key, { sizes: `Turn on at least one ${optionNoun} for ${label}.` });
        }
      }
    }

    if (Object.keys(byKey).length) out.variants = byKey;
    return out;
  }

  const hasErrors = (e: FieldErrors) =>
    Boolean(e.name || e.category || (e.variants && Object.keys(e.variants).length > 0));

  function showStepErrors(s: number, e: FieldErrors) {
    setStep(s);
    setErrors(e);
    setStepError(
      s === 0
        ? "Fill in the highlighted fields to continue."
        : s === 1
          ? "Fix the highlighted price or color details to continue."
          : `Pick at least one ${optionNoun} to continue.`,
    );
    const firstBad = e.variants ? Object.keys(e.variants)[0] : null;
    if (firstBad && s > 0) setActiveKey(firstBad);
  }

  function goTo(target: number) {
    if (target === step) return;
    setSubmitError("");
    if (target < step) {
      setStep(target);
      setStepError("");
      return;
    }
    for (let s = step; s < target; s += 1) {
      const e = stepErrors(s);
      if (hasErrors(e)) {
        showStepErrors(s, e);
        return;
      }
    }
    setErrors({});
    setStepError("");
    setStep(target);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError("");
    if (step < STEPS.length - 1) {
      goTo(step + 1);
      return;
    }
    for (let s = 0; s < STEPS.length; s += 1) {
      const e = stepErrors(s);
      if (hasErrors(e)) {
        showStepErrors(s, e);
        return;
      }
    }
    setErrors({});
    setStepError("");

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

  const first = resolved[0];
  const firstPays = first ? sellingPreview(first) : 0;
  const imageCount = (v: VariantDraft) => v.existingImages.length + v.newFiles.length;
  const colorKeys = resolved.map((v) => v.color.trim().toLowerCase());
  const checklist: { label: string; ok: boolean; step: number }[] = [
    { label: "Product name", ok: name.trim().length >= 2, step: 0 },
    { label: "Category", ok: Boolean(category), step: 0 },
    { label: "Photos", ok: imageCount(visible[0]) > 0, step: 0 },
    {
      label: "Price & cost",
      ok: resolved.every((v) => v.price !== "" && v.costPrice !== "" && !discountIssue(v)),
      step: 1,
    },
    ...(hasColors
      ? [
          {
            label: "Colors",
            ok: resolved.every(
              (v, i) =>
                v.color.trim() !== "" &&
                colorKeys.indexOf(v.color.trim().toLowerCase()) === i &&
                (i === 0 || imageCount(visible[i]) > 0),
            ),
            step: 1,
          },
        ]
      : []),
    {
      label: scheme === "none" ? "Stock" : "Sizes & stock",
      ok: scheme === "none" || resolved.every((v) => v.sizes.some((s) => s.enabled)),
      step: 2,
    },
  ];
  const doneCount = checklist.filter((c) => c.ok).length;
  const complete = doneCount === checklist.length;

  const locked = hasColors && activeIndex > 0 && Boolean(activeDraft?.sameAsPrevious);
  const label = hasColors ? activeDraft?.color.trim() || `Color ${activeIndex + 1}` : "this product";
  const firstLabel = hasColors ? visible[0]?.color.trim() || "Color 1" : "this product";
  const prevLabel = activeIndex > 0 ? visible[activeIndex - 1]?.color.trim() || `Color ${activeIndex}` : "";
  const activeVariantErrors = activeDraft ? errors.variants?.[activeDraft.key] : undefined;
  const firstVariantErrors = errors.variants?.[visible[0]?.key ?? ""];
  const previewSizes = (first?.sizes ?? []).filter((s) => s.enabled && scheme !== "none");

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

  const colourTabs =
    hasColors && visible.length > 1 ? (
      <div className="npf-ctabs" role="tablist" aria-label="Color">
        <span>Stock for</span>
        {visible.map((d, i) => {
          const missing = scheme !== "none" && !resolved[i].sizes.some((s) => s.enabled);
          return (
            <button
              key={d.key}
              type="button"
              role="tab"
              aria-selected={d.key === activeDraft?.key}
              className={d.key === activeDraft?.key ? "is-active" : undefined}
              onClick={() => setActiveKey(d.key)}
            >
              <span className="pp-swatch" style={{ background: d.hex, width: 14, height: 14 }} />
              {d.color.trim() || `Color ${i + 1}`}
              {missing ? <i title="Needs a size" /> : null}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <form className="npf npf-wizard" onSubmit={onSubmit} noValidate>
      <nav className="npf-stepper" aria-label="Product steps" ref={topRef}>
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.title} className={i < step ? "is-done" : i === step ? "is-current" : undefined}>
              <button type="button" aria-current={i === step ? "step" : undefined} onClick={() => goTo(i)}>
                <span className="npf-stepper-dot">{i < step ? <PIcon name="check" size={13} /> : i + 1}</span>
                <span className="npf-stepper-text">
                  <strong>{s.title}</strong>
                  <small>{s.sub}</small>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="npf-layout">
        <div className="npf-main">
          {step === 0 ? (
            <>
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
                  <label htmlFor="npf-category">
                    Category <i className="npf-req">*</i>
                  </label>
                  <Select
                    id="npf-category"
                    className="npf-category"
                    status={errors.category ? "error" : undefined}
                    value={category || undefined}
                    placeholder="Choose a category"
                    options={categories.map((c) => ({ value: c.slug, label: c.name }))}
                    onChange={(slug: string) => {
                      setCategory(slug);
                      if (errors.category) setErrors((p) => ({ ...p, category: undefined }));
                    }}
                  />
                  {errors.category ? <span className="npf-err">{errors.category}</span> : null}
                </div>
                <div className="npf-field">
                  <label htmlFor="npf-desc">
                    Description <span className="npf-opt-tag">Optional</span>
                  </label>
                  <textarea
                    id="npf-desc"
                    className="pp-textarea"
                    rows={4}
                    maxLength={600}
                    value={description}
                    placeholder="Fabric, fit, work, care — what a shopper would ask you at the stall."
                    onChange={(e) => setDescription(e.target.value)}
                  />
                  <span className="npf-hint npf-hint-row">
                    <span>Short and specific works best. You can leave this empty.</span>
                    <span>{description.length}/600</span>
                  </span>
                </div>
              </section>

              <section className="pp-card npf-sec">
                <SectionHead
                  n={2}
                  title={
                    <>
                      Photos <i className="npf-req">*</i>
                    </>
                  }
                  sub={
                    hasColors
                      ? `These are the photos of ${firstLabel}. Other colors get their own in Price & stock.`
                      : "Up to 5. Clear, well-lit photos sell faster."
                  }
                />
                <ImagesField
                  variant={visible[0]}
                  label={hasColors ? firstLabel : "this product"}
                  error={firstVariantErrors?.images}
                  onChange={(change) => patch(0, change)}
                />
              </section>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <section className="pp-card npf-sec">
                <SectionHead n={3} title="Colors" sub="Does this product come in more than one color? Each color can have its own price." />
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
                      <small>Each color gets its own photos and can have its own price.</small>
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
                <section className="pp-card npf-sec">
                  <SectionHead n={4} title="Price & stock" sub="Set what shoppers pay, what it costs you and how many you have." />
                  <PriceFields v={resolved[0]} errors={firstVariantErrors} onPatch={(change) => patch(0, change)} />
                  <div className="npf-block">
                    <h3>Stock</h3>
                    {scheme === "none" ? (
                      <PlainStock v={resolved[0]} onStock={(n) => setStock(0, NO_OPTION_VALUE, n)} />
                    ) : (
                      <StockMovedNote total={totalStock} noun={optionNoun} onGo={() => goTo(2)} />
                    )}
                  </div>
                </section>
              ) : null}

              {hasColors ? (
                <section className="pp-card npf-sec">
                  <SectionHead
                    n={4}
                    title="Price & stock by color"
                    sub="Pick a color to edit it. Price, discount and cost can match the color before it or be different."
                  />
                  <div className="npf-multi">
                    <aside className="npf-clist" aria-label="Colors">
                      <ul>
                        {visible.map((d, i) => {
                          const ev = resolved[i];
                          const stock = ev.sizes.filter((s) => s.enabled).reduce((a, s) => a + s.stock, 0);
                          const bad = Boolean(errors.variants?.[d.key]);
                          return (
                            <li key={d.key}>
                              <button type="button" className={d.key === activeDraft?.key ? "is-active" : undefined} onClick={() => setActiveKey(d.key)}>
                                <span className="pp-swatch" style={{ background: d.hex, width: 22, height: 22 }} />
                                <span className="pp-cell" style={{ flex: 1 }}>
                                  <strong>{d.color.trim() || `Color ${i + 1}`}</strong>
                                  <small>
                                    {ev.price !== "" ? money(sellingPreview(ev)) : "No price"} · {stock} in stock
                                    {i > 0 && d.sameAsPrevious ? " · same price" : ""}
                                  </small>
                                </span>
                                {bad ? <span className="pp-pill is-warn no-dot">Needs info</span> : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      <button type="button" className="npf-add-color" onClick={addColor}>
                        <PIcon name="plus" size={15} /> Add another color
                      </button>
                    </aside>

                    {activeDraft && activeEffective ? (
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
                                <strong>Same price, discount and cost as {prevLabel}</strong>
                                <small>
                                  {activeDraft.sameAsPrevious
                                    ? "Untick to give this color its own price."
                                    : `Tick to use ${prevLabel}'s price again.`}
                                </small>
                              </span>
                            </label>
                            {activeDraft.sameAsPrevious ? (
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
                              </dl>
                            ) : null}
                          </div>
                        ) : null}

                        {locked ? null : (
                          <div className="npf-block">
                            <h3>Price</h3>
                            <PriceFields v={activeEffective} errors={activeVariantErrors} onPatch={(change) => patch(activeIndex, change)} />
                          </div>
                        )}

                        <div className="npf-block">
                          <h3>Stock</h3>
                          {scheme === "none" ? (
                            <PlainStock v={activeEffective} onStock={(n) => setStock(activeIndex, NO_OPTION_VALUE, n)} />
                          ) : (
                            <StockMovedNote
                              total={activeEffective.sizes.filter((s) => s.enabled).reduce((a, s) => a + s.stock, 0)}
                              noun={optionNoun}
                              onGo={() => goTo(2)}
                            />
                          )}
                        </div>

                        <div className="npf-block">
                          <h3>
                            Photos <i className="npf-req">*</i>
                          </h3>
                          {activeIndex === 0 ? (
                            <p className="npf-photos-note">
                              {imageCount(activeDraft)} {imageCount(activeDraft) === 1 ? "photo" : "photos"} added in Basics.{" "}
                              <button type="button" onClick={() => goTo(0)}>
                                Change photos
                              </button>
                            </p>
                          ) : (
                            <>
                              <ImagesField
                                variant={activeDraft}
                                label={label}
                                error={activeVariantErrors?.images}
                                onChange={(change) => patch(activeIndex, change)}
                              />
                              {visible[0].newFiles.length > 0 && imageCount(activeDraft) === 0 ? (
                                <button
                                  type="button"
                                  className="pp-btn pp-btn-secondary pp-btn-sm npf-reuse"
                                  onClick={() => patch(activeIndex, { newFiles: [...visible[0].newFiles] })}
                                >
                                  Use the same photos as {firstLabel}
                                </button>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </section>
              ) : null}
            </>
          ) : null}

          {step === 2 ? (
            <section className="pp-card npf-sec npf-sizes-card">
              <SectionHead
                n={3}
                title="Sizes"
                sub="Pick the kind of size you sell, tick the sizes you have and set the stock for each — all here."
              />
              <SchemePicker
                scheme={scheme}
                categoryName={categoryName}
                suggestion={suggestion}
                customLabel={customLabel}
                onScheme={changeScheme}
                onCustomLabel={setCustomLabel}
              />
              {scheme === "none" ? (
                <div className="npf-note">
                  <PIcon name="info" size={16} />
                  <span>
                    No size selected — stock is set in <b>Price & stock</b>. Pick a size type above if shoppers should choose a size.
                  </span>
                  <button type="button" className="pp-btn pp-btn-secondary pp-btn-sm" onClick={() => goTo(1)}>
                    Go to Price & stock
                  </button>
                </div>
              ) : activeDraft && activeEffective ? (
                <>
                  {colourTabs}
                  <SizesPanel
                    key={`${scheme}-${activeDraft.key}`}
                    v={activeEffective}
                    scheme={scheme}
                    noun={optionNoun}
                    customValues={customValues}
                    error={activeVariantErrors?.sizes}
                    onToggle={(size, checked) => toggleSize(activeIndex, size, checked)}
                    onStock={(size, stock) => setStock(activeIndex, size, stock)}
                    onAddCustom={addCustomValue}
                    onRemoveCustom={removeCustomValue}
                  />
                  {hasColors && visible.length > 1 ? (
                    <button type="button" className="pp-btn pp-btn-ghost pp-btn-sm npf-copy-all" onClick={copySizesToAll}>
                      <PIcon name="swap" size={14} /> Use {label}&apos;s sizes and stock for every color
                    </button>
                  ) : null}
                </>
              ) : null}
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
              {previewSizes.length ? (
                <span className="npf-preview-sizes" aria-label={`${optionLabel ?? "Size"}s`}>
                  {previewSizes.slice(0, 6).map((s) => (
                    <em key={s.size}>{s.size}</em>
                  ))}
                  {previewSizes.length > 6 ? <em>+{previewSizes.length - 6}</em> : null}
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
            Step {step + 1} of {STEPS.length} · {STEPS[step].title}
          </strong>
          <span className={stepError && hasErrors(errors) ? undefined : "is-ok"}>
            {(hasErrors(errors) && stepError) || (complete ? "Everything looks good." : `${totalStock} in stock`)}
          </span>
        </div>
        {cancelControl}
        {step > 0 ? (
          <button type="button" className="pp-btn pp-btn-secondary pp-btn-lg" onClick={() => goTo(step - 1)}>
            <PIcon name="chevl" size={16} /> Back
          </button>
        ) : null}
        {step < STEPS.length - 1 ? (
          <button type="button" className="pp-btn pp-btn-primary pp-btn-lg" onClick={() => goTo(step + 1)}>
            Next <PIcon name="chevr" size={16} />
          </button>
        ) : (
          <button type="submit" className="pp-btn pp-btn-primary pp-btn-lg" disabled={submitting}>
            {submitting ? <Spinner size="sm" className="is-light" /> : <PIcon name="check" size={16} />}
            {submitting ? "Saving…" : initial ? "Save changes" : "Create product"}
          </button>
        )}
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
