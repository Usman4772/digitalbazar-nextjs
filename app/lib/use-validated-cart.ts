"use client";

import { useEffect, useMemo, useState } from "react";
import { cart as cartStore, lineKey, type CartLine } from "./cart";
import { validateCart, type ValidatedCart, type ValidatedCartLine } from "./public-api";

type Result = { key: string; data?: ValidatedCart; error?: string };

/**
 * Re-validates the local cart against the server whenever its contents
 * change and folds server prices/stock back into the stored snapshot.
 */
export function useValidatedCart(lines: CartLine[]) {
  const key = useMemo(
    () => lines.map((l) => `${lineKey(l.productId, l.variantId)}x${l.qty}`).join("|"),
    [lines],
  );
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!key) return;
    let active = true;
    const items = lines.map((l) => ({ productId: l.productId, variantId: l.variantId, qty: l.qty }));
    const timer = setTimeout(() => {
      validateCart(items)
        .then((data) => {
          if (!active) return;
          setResult({ key, data });
          cartStore.sync(
            data.items
              .filter((i) => i.ok || i.reason === "insufficient_stock")
              .map((i) => ({
                productId: i.productId,
                variantId: i.variantId,
                unitPrice: i.unitPrice,
                listPrice: i.listPrice,
                maxQty: i.availableStock,
                size: i.size,
                optionLabel: i.optionLabel,
              })),
          );
        })
        .catch((err: unknown) => {
          if (active) setResult({ key, error: err instanceof Error ? err.message : "Could not check your cart" });
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // `lines` is captured through `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = result && result.key === key ? result : null;
  const byKey = useMemo(() => {
    const map = new Map<string, ValidatedCartLine>();
    current?.data?.items.forEach((i) => map.set(lineKey(i.productId, i.variantId), i));
    return map;
  }, [current]);

  return {
    validating: Boolean(key) && !current,
    data: current?.data ?? null,
    error: current?.error ?? null,
    lineStatus: (l: CartLine) => byKey.get(lineKey(l.productId, l.variantId)),
  };
}

export function lineProblem(status: ValidatedCartLine | undefined) {
  if (!status || status.ok) return null;
  if (status.reason === "unavailable") return "No longer available — please remove it.";
  if (status.reason === "sold_out") return "Sold out — please remove it.";
  return `Only ${status.availableStock} left — reduce the quantity.`;
}
