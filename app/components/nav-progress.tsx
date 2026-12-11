"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Thin top-of-page progress bar for App Router navigations.
 *
 * Starts when a same-origin <a>/<Link> is clicked (or when code calls
 * startNavProgress() before router.push) and completes when the pathname or
 * search params change. A safety timeout hides it if navigation is cancelled.
 */
const START_EVENT = "sj:nav-start";

export function startNavProgress() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(START_EVENT));
}

function isNavigatingAnchor(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const target = event.target as Element | null;
  const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!anchor) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  if (anchor.hasAttribute("download")) return null;
  let url: URL;
  try {
    url = new URL(anchor.href, window.location.href);
  } catch {
    return null;
  }
  if (url.origin !== window.location.origin) return null;
  const here = window.location;
  // Hash-only jumps on the same page don't navigate.
  if (url.pathname === here.pathname && url.search === here.search) return null;
  return url;
}

export default function NavProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;
  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const lastKey = useRef(routeKey);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const clear = () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
    const start = () => {
      clear();
      setPhase("running");
      // Never leave the bar stuck if the navigation was cancelled or failed.
      timers.current.push(window.setTimeout(() => setPhase("done"), 12000));
    };
    const onClick = (event: MouseEvent) => {
      if (isNavigatingAnchor(event)) start();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener(START_EVENT, start);
    window.addEventListener("popstate", start);
    return () => {
      clear();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(START_EVENT, start);
      window.removeEventListener("popstate", start);
    };
  }, []);

  // Route committed → finish the bar.
  useEffect(() => {
    if (lastKey.current === routeKey) return;
    lastKey.current = routeKey;
    const done = window.setTimeout(() => setPhase((p) => (p === "idle" ? p : "done")), 0);
    return () => window.clearTimeout(done);
  }, [routeKey]);

  useEffect(() => {
    if (phase !== "done") return;
    const t = window.setTimeout(() => setPhase("idle"), 420);
    return () => window.clearTimeout(t);
  }, [phase]);

  return <div className={`sj-nav-progress is-${phase}`} aria-hidden="true" />;
}
