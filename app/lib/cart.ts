"use client";

import { useSyncExternalStore } from "react";
import { getOwnedBusinessIds, ownsBusiness } from "./partner-api";

/**
 * Client-side cart persisted in localStorage. A line is keyed by
 * productId + variantId (the size-row id inside a color variant). The
 * snapshot fields are only for display; prices and stock are always
 * re-validated by the server (POST /catalog/cart/validate) and at checkout.
 */
export type CartLine = {
  productId: string;
  variantId: string;
  colorVariantId: string;
  qty: number;
  name: string;
  image: string | null;
  color: string | null;
  hex: string | null;
  size: string;
  /** Option name ("Size", "Ring size", "Volume"); null = no options. Missing on older lines. */
  optionLabel?: string | null;
  unitPrice: number;
  listPrice: number;
  maxQty: number;
  business: { id: string; name: string; slug: string };
  addedAt: number;
};

const CART_KEY = "sij_cart_v1";
export const MAX_QTY_PER_LINE = 50;

/** Cap a line at live stock, never above the server-side per-line maximum. */
export function lineCap(stock?: number) {
  if (stock === undefined || Number.isNaN(stock)) return MAX_QTY_PER_LINE;
  return Math.max(0, Math.min(MAX_QTY_PER_LINE, Math.floor(stock)));
}

const EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedLines: CartLine[] = EMPTY;

function read(): CartLine[] {
  if (typeof window === "undefined") return EMPTY;
  const raw = localStorage.getItem(CART_KEY);
  if (raw === cachedRaw) return cachedLines;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as CartLine[]) : EMPTY;
    cachedLines = Array.isArray(parsed) ? parsed : EMPTY;
  } catch {
    cachedLines = EMPTY;
  }
  return cachedLines;
}

function write(lines: CartLine[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(lines));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === CART_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const lineKey = (productId: string, variantId: string) =>
  `${productId}:${variantId}`;

export function purgeOwnBusinessLines() {
  const owned = new Set(getOwnedBusinessIds());
  if (!owned.size) return 0;
  const lines = read();
  const next = lines.filter((l) => !owned.has(l.business.id));
  const removed = lines.length - next.length;
  if (removed > 0) write(next);
  return removed;
}

export const cart = {
  read,
  add(line: Omit<CartLine, "addedAt" | "qty"> & { qty?: number }) {
    if (ownsBusiness(line.business.id)) return;
    const lines = read();
    const key = lineKey(line.productId, line.variantId);
    const cap = Math.max(1, lineCap(line.maxQty));
    const existing = lines.find((l) => lineKey(l.productId, l.variantId) === key);
    if (existing) {
      write(
        lines.map((l) =>
          l === existing ? { ...l, ...line, qty: Math.min(cap, l.qty + (line.qty ?? 1)) } : l,
        ),
      );
      return;
    }
    write([...lines, { ...line, qty: Math.min(cap, line.qty ?? 1), addedAt: Date.now() }]);
  },
  /** Set the line to an exact qty (does not increment). */
  put(line: Omit<CartLine, "addedAt">) {
    if (ownsBusiness(line.business.id)) return;
    const cap = Math.max(1, lineCap(line.maxQty));
    const qty = Math.min(cap, Math.max(1, Math.floor(line.qty)));
    const lines = read();
    const key = lineKey(line.productId, line.variantId);
    const existing = lines.find((l) => lineKey(l.productId, l.variantId) === key);
    if (existing) {
      write(lines.map((l) => (l === existing ? { ...l, ...line, qty } : l)));
      return;
    }
    write([...lines, { ...line, qty, addedAt: Date.now() }]);
  },
  purgeOwnBusinessLines,
  setQty(productId: string, variantId: string, qty: number) {
    const key = lineKey(productId, variantId);
    write(
      read()
        .map((l) =>
          lineKey(l.productId, l.variantId) === key
            ? {
                ...l,
                qty: Math.max(0, Math.min(lineCap(l.maxQty), Math.floor(qty))),
              }
            : l,
        )
        .filter((l) => l.qty > 0),
    );
  },
  /** Apply server truth (price / stock) to the stored snapshots. */
  sync(updates: { productId: string; variantId: string; unitPrice?: number; listPrice?: number; maxQty?: number; size?: string; optionLabel?: string | null }[]) {
    const byKey = new Map(updates.map((u) => [lineKey(u.productId, u.variantId), u]));
    let changed = false;
    const next = read().map((l) => {
      const u = byKey.get(lineKey(l.productId, l.variantId));
      if (!u) return l;
      const merged = {
        ...l,
        unitPrice: u.unitPrice ?? l.unitPrice,
        listPrice: u.listPrice ?? l.listPrice,
        maxQty: u.maxQty ?? l.maxQty,
        size: u.size ?? l.size,
        optionLabel: u.optionLabel !== undefined ? u.optionLabel : l.optionLabel,
      };
      if (JSON.stringify(merged) !== JSON.stringify(l)) changed = true;
      return merged;
    });
    if (changed) write(next);
  },
  remove(productId: string, variantId: string) {
    const key = lineKey(productId, variantId);
    write(read().filter((l) => lineKey(l.productId, l.variantId) !== key));
  },
  /** Removes every size/color of a product (used by listing-card "Remove"). */
  removeProduct(productId: string) {
    write(read().filter((l) => l.productId !== productId));
  },
  clear() {
    write(EMPTY);
  },
};

export function useCart() {
  const lines = useSyncExternalStore(subscribe, read, () => EMPTY);
  const quantity = lines.reduce((sum, l) => sum + l.qty, 0);
  const lineCount = lines.length;
  return {
    ...cart,
    lines,
    /** Number of distinct product+variant lines — used by the navbar badge. */
    count: lineCount,
    lineCount,
    /** Total units across all lines. */
    quantity,
    hasProduct: (productId: string) => lines.some((l) => l.productId === productId),
    hasVariant: (productId: string, variantId: string) =>
      lines.some((l) => l.productId === productId && l.variantId === variantId),
  };
}
