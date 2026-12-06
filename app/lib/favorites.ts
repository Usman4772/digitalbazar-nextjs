"use client";

import { useSyncExternalStore } from "react";
import type { PublicProduct } from "./public-api";

/** Snapshot stored in localStorage so favorites work without login / API. */
export type FavoriteItem = PublicProduct & { savedAt: number };

const FAVORITES_KEY = "sij_favorites_v1";
const EMPTY: FavoriteItem[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedItems: FavoriteItem[] = EMPTY;

function read(): FavoriteItem[] {
  if (typeof window === "undefined") return EMPTY;
  const raw = localStorage.getItem(FAVORITES_KEY);
  if (raw === cachedRaw) return cachedItems;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as FavoriteItem[]) : EMPTY;
    cachedItems = Array.isArray(parsed) ? parsed : EMPTY;
  } catch {
    cachedItems = EMPTY;
  }
  return cachedItems;
}

function write(items: FavoriteItem[]) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(items));
  cachedRaw = null;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === FAVORITES_KEY) {
      cachedRaw = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function toItem(product: PublicProduct): FavoriteItem {
  return { ...product, savedAt: Date.now() };
}

export const favorites = {
  read,
  has(productId: string) {
    return read().some((item) => item.id === productId);
  },
  add(product: PublicProduct) {
    const items = read();
    if (items.some((item) => item.id === product.id)) return;
    write([toItem(product), ...items]);
  },
  remove(productId: string) {
    write(read().filter((item) => item.id !== productId));
  },
  /** Add if missing, remove if present. */
  toggle(product: PublicProduct) {
    if (favorites.has(product.id)) favorites.remove(product.id);
    else favorites.add(product);
  },
  clear() {
    write(EMPTY);
  },
};

export function useFavorites() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    ...favorites,
    items,
    count: items.length,
    has: (productId: string) => items.some((item) => item.id === productId),
  };
}
