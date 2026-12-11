"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type Item = {
  key: string;
  href: string;
  label: string;
  icon: ReactNode;
  /** Path prefixes that mark this item as the current section. */
  match: (pathname: string) => boolean;
};

const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const HOME: Item = {
  key: "home",
  href: "/",
  label: "Home",
  match: (p) => p === "/",
  icon: svg(<><path d="M4 11.5 12 4l8 7.5" /><path d="M6 10v9.5h12V10" /><path d="M10 19.5v-5h4v5" /></>),
};
const SHOPS: Item = {
  key: "shops",
  href: "/shops",
  label: "Shops",
  match: (p) => p === "/shops" || p.startsWith("/shops/") || p.startsWith("/shop/"),
  icon: svg(<><path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 12.5V20h13v-7.5" /></>),
};
const SHOP: Item = {
  key: "shop",
  href: "/shopping",
  label: "Shop",
  match: (p) => p === "/shopping" || p.startsWith("/category/"),
  icon: svg(<><path d="M5 8h14l1 12H4L5 8Z" /><path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" /></>),
};
const SALES: Item = {
  key: "sales",
  href: "/sales",
  label: "Sales",
  match: (p) => p === "/sales" || p.startsWith("/sales/"),
  icon: svg(<><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.3" /></>),
};
const TRACK: Item = {
  key: "track",
  href: "/track",
  label: "Track",
  match: (p) => p === "/track" || p.startsWith("/track/") || p.startsWith("/order/"),
  icon: svg(<><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z" /><path d="m3.5 7.5 8.5 4.5 8.5-4.5" /><path d="M12 12v9" /></>),
};

const ITEMS = [HOME, SHOPS, SHOP, SALES, TRACK];

/** Routes with their own fixed bottom bar or a focused flow: no tab bar there. */
export function showsMobileBottomNav(pathname: string | null) {
  if (!pathname) return false;
  if (pathname.startsWith("/product/")) return false; // sticky Add to cart / Buy now bar
  if (pathname.startsWith("/checkout")) return false; // focused checkout flow
  if (pathname === "/explore" || pathname.startsWith("/explore/")) return false; // immersive
  return true;
}

/**
 * Phone-only floating tab bar (hidden above 900px by CSS). The centre diamond is
 * the main "keep shopping" action; the other tabs surface what the header menu hides.
 */
export default function MobileBottomNav() {
  const pathname = usePathname();
  if (!showsMobileBottomNav(pathname)) return null;
  const path = pathname ?? "/";

  return (
    <>
      <div className="sj-bnav-spacer" aria-hidden="true" />
      <nav className="sj-bnav" aria-label="Quick navigation">
        <ul>
          {ITEMS.map((item) => {
            const active = item.match(path);
            const center = item.key === "shop";
            return (
              <li key={item.key} className={center ? "is-center" : undefined}>
                <Link
                  href={item.href}
                  className={active ? "is-active" : undefined}
                  aria-current={active ? "page" : undefined}
                  aria-label={center ? "Continue shopping" : item.label}
                >
                  <span className="sj-bnav-icon">{item.icon}</span>
                  <span className="sj-bnav-label">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
