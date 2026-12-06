"use client";

import { useEffect, useState } from "react";

function formatRemaining(ms: number) {
  if (ms <= 0) return "Ended";
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${String(hours).padStart(2, "0")}h`;
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, "0")}m`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function SaleCountdown({
  endsAt,
  onEnded,
}: {
  endsAt: string;
  onEnded?: () => void;
}) {
  const endMs = new Date(endsAt).getTime();
  const [remaining, setRemaining] = useState(() => endMs - Date.now());

  useEffect(() => {
    if (Number.isNaN(endMs)) return;
    setRemaining(endMs - Date.now());
    const id = window.setInterval(() => {
      const next = endMs - Date.now();
      setRemaining(next);
      if (next <= 0) {
        window.clearInterval(id);
        onEnded?.();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [endMs, onEnded]);

  if (Number.isNaN(endMs) || remaining <= 0) return null;

  const urgent = remaining < 60 * 60 * 1000;

  return (
    <span className={`sj-pcard-timer${urgent ? " is-urgent" : ""}`} aria-live="polite">
      Ends in {formatRemaining(remaining)}
    </span>
  );
}
