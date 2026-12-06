"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { PartnerBusiness } from "./partner-api";

const BUSINESS_KEY = "sij_active_business";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === BUSINESS_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Call after writing the active business so subscribed pages re-render. */
export function notifyActiveBusinessChanged() {
  listeners.forEach((listener) => listener());
}

/**
 * Reads the partner's active business from localStorage without a
 * setState-in-effect. `undefined` = not hydrated yet, `null` = none chosen.
 */
export function useActiveBusiness(): PartnerBusiness | null | undefined {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(BUSINESS_KEY) ?? "",
    () => undefined,
  );
  return useMemo(() => {
    if (raw === undefined) return undefined;
    if (!raw) return null;
    try {
      return JSON.parse(raw) as PartnerBusiness;
    } catch {
      return null;
    }
  }, [raw]);
}
