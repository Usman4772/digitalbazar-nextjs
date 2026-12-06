"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { heroVisits, type HeroStorage } from "../hero-selection";
function storage(): HeroStorage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
/** Root-mounted observer also sees departures, so returning to a cached world is a new visit. */
export default function HeroRouteObserver() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname) heroVisits.visitPath(pathname, storage(), Math.random());
  }, [pathname]);
  useEffect(() => {
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) {
        heroVisits.visitPath(window.location.pathname, storage(), Math.random(), true);
      }
    };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);
  return null;
}
