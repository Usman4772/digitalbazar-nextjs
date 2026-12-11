"use client";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { image, money, type Product } from "../catalog";
import { useCart } from "../lib/cart";
import { useFavorites } from "../lib/favorites";
import SiteHeader from "./site-header";
import SiteFooter from "./site-footer";
import MobileBottomNav from "./mobile-bottom-nav";

function isAppChromeHidden(pathname: string | null) {
  if (!pathname) return false;
  return (
    pathname.startsWith("/partner") ||
    pathname.startsWith("/admin") ||
    pathname === "/login" ||
    pathname === "/select-business" ||
    pathname === "/register-business"
  );
}

function isExploreImmersive(pathname: string | null) {
  return pathname === "/explore" || pathname?.startsWith("/explore/") === true;
}

export function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

export function Symbol({ name }: { name: "search" | "heart" | "bag" | "close" | "user" | "logout" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "search" ? (
        <>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 4 4" />
        </>
      ) : name === "heart" ? (
        <path d="M20.5 5a5 5 0 0 0-7.1 0L12 6.4 10.6 5a5 5 0 0 0-7.1 7L12 20.5l8.5-8.5a5 5 0 0 0 0-7Z" />
      ) : name === "bag" ? (
        <>
          <path d="M5 7h14l1 14H4L5 7Z" />
          <path d="M8 8V6a4 4 0 0 1 8 0v2" />
        </>
      ) : name === "user" ? (
        <>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
        </>
      ) : name === "logout" ? (
        <>
          <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
          <path d="M16 8l4 4-4 4" />
          <path d="M9 12h11" />
        </>
      ) : (
        <path d="m6 6 12 12M6 18 18 6" />
      )}
    </svg>
  );
}

export function Photo({
  photo,
  alt,
  eager = false,
}: {
  photo: string;
  alt: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      {failed ? (
        <div className="photo-fallback">
          <span>{alt}</span>
          <small>Image unavailable</small>
        </div>
      ) : (
        <Image
          src={image(photo)}
          alt={alt}
          width={1000}
          height={1000}
          sizes="(max-width: 760px) 50vw, 40vw"
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
        />
      )}
    </>
  );
}

/** Demo catalog card (static catalog.ts) — hearts are local UI only. */
type Store = {
  saved: string[];
  bag: string[];
  toggle: (id: string) => void;
  add: (id: string) => void;
};
const Context = createContext<Store>({
  saved: [],
  bag: [],
  toggle: () => {},
  add: () => {},
});

export function ProductCard({
  product: p,
  index = 0,
}: {
  product: Product;
  index?: number;
}) {
  const store = useContext(Context);
  return (
    <article className="product-card enter" style={{ animationDelay: `${Math.min(index, 7) * 65}ms` }}>
      <div className="product-image">
        <Photo photo={p.photo} alt={p.name} />
        <span className="product-kind">{p.type}</span>
        <button
          className={`save-icon ${store.saved.includes(p.id) ? "active" : ""}`}
          onClick={() => store.toggle(p.id)}
          aria-label={`${store.saved.includes(p.id) ? "Unsave" : "Save"} ${p.name}`}
          aria-pressed={store.saved.includes(p.id)}
        >
          <Symbol name="heart" />
        </button>
        <button
          className={`add-product ${store.bag.includes(p.id) ? "added" : ""}`}
          aria-label={`Add ${p.name} to demo bag`}
          onClick={() => store.add(p.id)}
        >
          {store.bag.includes(p.id) ? "Add another" : "Add to demo bag"}{" "}
          <span>{store.bag.includes(p.id) ? "✓" : "+"}</span>
        </button>
      </div>
      <div className="product-info">
        <h3>{p.name}</h3>
        <p>{p.detail}</p>
        <strong>{money(p.price)}</strong>
      </div>
    </article>
  );
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const liveCart = useCart();
  const liveFavorites = useFavorites();
  const hideChrome = isAppChromeHidden(pathname);
  const hideFooter = isExploreImmersive(pathname);
  const [saved, setSaved] = useState<string[]>([]);
  const [bag, setBag] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  const toggle = (id: string) =>
    setSaved((s) => (s.includes(id) ? s.filter((i) => i !== id) : [...s, id]));
  const add = (id: string) => {
    setBag((s) => [...s, id]);
    setNotice("Added to your demo bag — no purchase is made.");
  };

  const value = { saved, bag, toggle, add };

  if (hideChrome) {
    return <Context.Provider value={value}>{children}</Context.Provider>;
  }

  return (
    <Context.Provider value={value}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHeader
        isHome={pathname === "/"}
        savedCount={liveFavorites.count}
        bagCount={liveCart.count}
      />
      {children}
      {!hideFooter && <SiteFooter />}
      <MobileBottomNav />
      <div className={`toast ${notice ? "shown" : ""}`} role="status">
        <span>{notice}</span>
        <button aria-label="Dismiss notification" onClick={() => setNotice("")}>
          <Symbol name="close" />
        </button>
      </div>
    </Context.Provider>
  );
}
