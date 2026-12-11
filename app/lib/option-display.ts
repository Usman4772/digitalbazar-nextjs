import { NO_OPTION_VALUE } from "./option-schemes";

/**
 * Display text for a chosen option: "Size M", "Ring size 14", "Volume 50ml".
 * Empty for products without options (stored as the "Standard" row).
 * Orders/cart lines saved before option schemes have no label → "Size".
 */
export function optionText(size?: string | null, label?: string | null): string {
  if (!size || size === NO_OPTION_VALUE) return "";
  return `${label || "Size"} ${size}`;
}

/** Short form for chips/tables: "M", "42/8", "50ml"; "Stock" for no-option rows. */
export function optionShort(size: string): string {
  return size === NO_OPTION_VALUE ? "Stock" : size;
}
