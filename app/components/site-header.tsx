"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { categories } from "../catalog";
import {
  clearPartnerSession,
  getActiveBusiness,
  getPartner,
  getPartnerToken,
  subscribePartnerSession,
} from "../lib/partner-api";
import { Symbol } from "./store";

const NAV_LINKS = [
  { href: "/#categories", label: "Categories" },
  { href: "/shops", label: "Shops" },
  { href: "/sales", label: "Sales" },
];

const TRACK_LINK = { href: "/track", label: "Track order" };

function subscribeScroll(callback: () => void) {
  window.addEventListener("scroll", callback, { passive: true });
  return () => window.removeEventListener("scroll", callback);
}
const getScrolled = () => window.scrollY > 24;
const getServerScrolled = () => false;

/** Stable primitive for useSyncExternalStore — object snapshots re-render forever. */
function getPartnerSessionKey() {
  if (!getPartnerToken()) return "";
  const partner = getPartner();
  if (!partner) return "";
  const business = getActiveBusiness();
  return `${partner.id}:${partner.name}:${business?.id ?? ""}:${business?.logoUrl ?? ""}`;
}
const getServerPartnerSessionKey = () => "";

function ProfilePhoto({
  name,
  logoUrl,
  size = "sm",
}: {
  name: string;
  logoUrl?: string | null;
  size?: "sm" | "md";
}) {
  const initial = (name.trim()[0] || "P").toUpperCase();
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className={`sj-profile-photo is-${size}`}
        src={logoUrl}
        alt=""
        width={size === "sm" ? 42 : 40}
        height={size === "sm" ? 42 : 40}
      />
    );
  }
  return (
    <span className={`sj-profile-avatar is-${size}`} aria-hidden="true">
      {initial}
    </span>
  );
}

type SiteHeaderProps = {
  isHome: boolean;
  savedCount: number;
  bagCount: number;
};

export default function SiteHeader({ isHome, savedCount, bagCount }: SiteHeaderProps) {
  const router = useRouter();
  const scrolled = useSyncExternalStore(subscribeScroll, getScrolled, getServerScrolled);
  const partnerSessionKey = useSyncExternalStore(
    subscribePartnerSession,
    getPartnerSessionKey,
    getServerPartnerSessionKey,
  );
  const partner = partnerSessionKey ? getPartner() : null;
  const activeBusiness = partnerSessionKey ? getActiveBusiness() : null;
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchDialog = useRef<HTMLDialogElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const solid = !isHome || scrolled || menuOpen;

  useEffect(() => {
    if (!partnerSessionKey) return;
    void import("../lib/cart").then((mod) => mod.purgeOwnBusinessLines());
  }, [partnerSessionKey]);

  useEffect(() => {
    if (!profileOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (!profileRef.current?.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [profileOpen]);

  const openSearch = () => {
    setMenuOpen(false);
    setProfileOpen(false);
    searchDialog.current?.showModal();
  };
  const closeSearch = () => searchDialog.current?.close();
  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = query.trim();
    closeSearch();
    router.push(q ? `/shops?q=${encodeURIComponent(q)}` : "/shops");
  };

  function logout() {
    clearPartnerSession();
    setProfileOpen(false);
    setMenuOpen(false);
    router.push("/");
  }

  return (
    <>
      <header className={`sj-nav${isHome ? " is-home" : ""}${solid ? " is-solid" : ""}${menuOpen ? " is-open" : ""}`}>
        <div className="sj-nav-inner">
          <Link href="/" className="sj-brand" aria-label="Sab aik jaga home" onClick={() => setMenuOpen(false)}>
            <span className="sj-brand-mark" aria-hidden="true">s<span>.</span></span>
            <span className="sj-brand-word">sab aik jaga<span>.</span></span>
          </Link>

          <nav className="sj-nav-pill" aria-label="Primary">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href}>{link.label}</Link>
            ))}
            <Link href={TRACK_LINK.href}>{TRACK_LINK.label}</Link>
          </nav>

          <div className="sj-nav-actions">
            <button type="button" className="sj-icon-btn" onClick={openSearch} aria-label="Search products or businesses">
              <Symbol name="search" />
            </button>
            <Link
              className="sj-icon-btn sj-hide-xs"
              href="/favorites"
              aria-label={`Favorites: ${savedCount}`}
            >
              <Symbol name="heart" />
              {savedCount > 0 && <b className="sj-badge">{savedCount}</b>}
            </Link>
            <Link
              className="sj-icon-btn"
              href="/cart"
              aria-label={`Cart: ${bagCount} items`}
            >
              <Symbol name="bag" />
              {bagCount > 0 && <b className="sj-badge" key={bagCount}>{bagCount}</b>}
            </Link>
            {partner ? (
              <div className="sj-profile" ref={profileRef}>
                <button
                  type="button"
                  className={`sj-icon-btn sj-profile-btn${profileOpen ? " is-active" : ""}${activeBusiness?.logoUrl ? " has-photo" : ""}`}
                  aria-label="Partner account menu"
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  onClick={() => {
                    setMenuOpen(false);
                    setProfileOpen((open) => !open);
                  }}
                >
                  <ProfilePhoto name={activeBusiness?.name || partner.name} logoUrl={activeBusiness?.logoUrl} />
                </button>
                {profileOpen ? (
                  <div className="sj-profile-menu" role="menu">
                    <div className="sj-profile-head">
                      <ProfilePhoto
                        name={activeBusiness?.name || partner.name}
                        logoUrl={activeBusiness?.logoUrl}
                        size="md"
                      />
                      <span className="sj-profile-meta">
                        <strong>{partner.name}</strong>
                        {activeBusiness?.name ? <small>{activeBusiness.name}</small> : null}
                        <small className="sj-mono">{partner.phone}</small>
                      </span>
                    </div>
                    <Link
                      className="sj-profile-item"
                      role="menuitem"
                      href="/partner/dashboard"
                      onClick={() => setProfileOpen(false)}
                    >
                      View partner portal
                    </Link>
                    <button
                      type="button"
                      className="sj-profile-item is-danger"
                      role="menuitem"
                      onClick={logout}
                    >
                      Log out
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <Link className="sj-btn sj-btn-outline sj-nav-cta" href="/login">Sign in</Link>
                <Link className="sj-btn sj-btn-solid sj-nav-cta" href="/register-business">Register business</Link>
              </>
            )}
            <Link className="sj-btn sj-btn-solid sj-nav-cta sj-nav-shop" href="/shopping">
              Start shopping <span aria-hidden="true">↗</span>
            </Link>
            <button
              type="button"
              className="sj-menu-toggle"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="sj-mobile-menu"
              onClick={() => {
                setProfileOpen(false);
                setMenuOpen((open) => !open);
              }}
            >
              <span /><span />
            </button>
          </div>
        </div>

        <div id="sj-mobile-menu" className="sj-mobile-panel" hidden={!menuOpen}>
          <nav aria-label="Mobile">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)}>
                {link.label}
                <span aria-hidden="true">→</span>
              </Link>
            ))}
            <Link href={TRACK_LINK.href} onClick={() => setMenuOpen(false)}>
              {TRACK_LINK.label}
              <span aria-hidden="true">→</span>
            </Link>
            <Link href="/favorites" onClick={() => setMenuOpen(false)}>
              Favorites{savedCount > 0 ? ` (${savedCount})` : ""}
              <span aria-hidden="true">→</span>
            </Link>
            <Link href="/cart" onClick={() => setMenuOpen(false)}>
              Cart{bagCount > 0 ? ` (${bagCount})` : ""}
              <span aria-hidden="true">→</span>
            </Link>
          </nav>
          <div className="sj-mobile-ctas">
            {partner ? (
              <>
                <div className="sj-mobile-account">
                  <ProfilePhoto
                    name={activeBusiness?.name || partner.name}
                    logoUrl={activeBusiness?.logoUrl}
                    size="md"
                  />
                  <span>
                    <strong>{partner.name}</strong>
                    {activeBusiness?.name ? <small>{activeBusiness.name}</small> : null}
                    <small className="sj-mono">{partner.phone}</small>
                  </span>
                </div>
                <Link className="sj-btn sj-btn-solid" href="/partner/dashboard" onClick={() => setMenuOpen(false)}>
                  View partner portal
                </Link>
                <button type="button" className="sj-btn sj-btn-outline" onClick={logout}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link className="sj-btn sj-btn-outline" href="/login" onClick={() => setMenuOpen(false)}>Sign in</Link>
                <Link className="sj-btn sj-btn-solid" href="/register-business" onClick={() => setMenuOpen(false)}>Register business</Link>
              </>
            )}
            <Link className="sj-btn sj-btn-solid" href="/shopping" onClick={() => setMenuOpen(false)}>
              Start shopping <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </header>
      {!isHome && <div className="sj-nav-spacer" aria-hidden="true" />}

      <dialog ref={searchDialog} className="sj-search-dialog" aria-label="Search Sab aik jaga" onClick={(event) => { if (event.target === event.currentTarget) closeSearch(); }}>
        <div className="sj-search-card">
          <form className="sj-search-form" onSubmit={submitSearch} role="search">
            <Symbol name="search" />
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products or businesses…"
              aria-label="Search products or businesses"
            />
            <button type="submit" className="sj-btn sj-btn-solid">Search</button>
            <button type="button" className="sj-search-close" onClick={closeSearch} aria-label="Close search">
              <Symbol name="close" />
            </button>
          </form>
          <p className="sj-search-label">Popular categories</p>
          <div className="sj-search-chips">
            {categories.map((category) => (
              <Link key={category.slug} href={`/category/${category.slug}`} onClick={closeSearch}>{category.name}</Link>
            ))}
          </div>
          <Link className="sj-search-all" href="/shops" onClick={closeSearch}>Browse all shops →</Link>
        </div>
      </dialog>
    </>
  );
}
