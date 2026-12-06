"use client";

import { useRef, useState } from "react";

type Props = {
  value: number;
  max: number;
  min?: number;
  onChange: (qty: number) => void;
  disabled?: boolean;
  size?: "md" | "sm";
  ariaLabel?: string;
  /** Remaining units of this variant, used for the "Only N left" hint. */
  stock?: number;
};

function clamp(n: number, min: number, max: number) {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

export default function QtyStepper({
  value,
  max,
  min = 1,
  onChange,
  disabled,
  size = "md",
  ariaLabel = "Quantity",
  stock,
}: Props) {
  const cap = Math.max(0, max);
  const lo = cap <= 0 ? 0 : min;
  const [draft, setDraft] = useState<string | null>(null);
  const focused = useRef(false);
  const text = draft ?? String(value);
  const hintStock = stock ?? cap;
  const showHint = cap > 0 && hintStock > 0 && (hintStock <= 5 || value >= cap);

  function commit(raw: string) {
    const parsed = Number.parseInt(raw, 10);
    const next = cap <= 0 ? 0 : clamp(Number.isNaN(parsed) ? value : parsed, lo, cap);
    setDraft(null);
    if (next !== value) onChange(next);
  }

  return (
    <div className={`sj-qty-wrap${size === "sm" ? " is-sm" : ""}`}>
      <div className={`sj-qty${size === "sm" ? " sj-qty-sm" : ""}`}>
        <button
          type="button"
          aria-label="Decrease quantity"
          disabled={disabled || value <= lo}
          onClick={() => onChange(clamp(value - 1, lo, cap))}
        >
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label={ariaLabel}
          disabled={disabled || cap <= 0}
          value={text}
          onFocus={() => {
            focused.current = true;
            setDraft(String(value));
          }}
          onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, "").slice(0, 4))}
          onBlur={() => {
            focused.current = false;
            commit(draft ?? String(value));
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit(draft ?? String(value));
              (event.target as HTMLInputElement).blur();
            }
          }}
        />
        <button
          type="button"
          aria-label="Increase quantity"
          disabled={disabled || cap <= 0 || value >= cap}
          onClick={() => onChange(clamp(value + 1, lo, cap))}
        >
          +
        </button>
      </div>
      {showHint ? <p className="sj-qty-hint">Only {hintStock} left</p> : null}
    </div>
  );
}
