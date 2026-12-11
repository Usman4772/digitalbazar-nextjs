"use client";

import { App } from "antd";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useCallback, useEffect, useState } from "react";
import "../partner.css";
import BusinessAccessScreen from "../components/business-access-screen";
import { PIcon } from "../components/partner-icons";
import { PartnerTheme } from "../components/partner-theme";
import { fetchPartnerOrders } from "../lib/order-api";
import {
  clearPartnerSession,
  fetchPartnerMe,
  getPartner,
  getPartnerToken,
  isBusinessApproved,
  setActiveBusiness,
  syncSessionFromMe,
  type PartnerBusiness,
  type PartnerInfo,
  type PartnerMe,
} from "../lib/partner-api";
import { useActiveBusiness } from "../lib/use-active-business";
import { partnerFontVars } from "../partner-fonts";
import { PageLoader } from "../components/spinner";
import BrandLogo from "../components/brand-logo";

const CRUMBS: { prefix: string; label: string }[] = [
  { prefix: "/partner/dashboard", label: "Overview" },
  { prefix: "/partner/orders", label: "Orders" },
  { prefix: "/partner/inventory", label: "Inventory" },
  { prefix: "/partner/settings", label: "Settings" },
];

function crumbsFor(pathname: string): string[] {
  const base = CRUMBS.find((c) => pathname.startsWith(c.prefix));
  if (!base) return [];
  const out = [base.label];
  if (pathname === "/partner/inventory/create") out.push("New product");
  else if (/^\/partner\/inventory\/[^/]+\/edit$/.test(pathname)) out.push("Edit product");
  else if (/^\/partner\/orders\/[^/]+$/.test(pathname)) out.push("Order details");
  return out;
}

function initials(name?: string) {
  if (!name) return "P";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "P";
}

function statusLabel(status?: string) {
  if (!status) return "";
  return status[0].toUpperCase() + status.slice(1);
}

function PartnerShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const business = useActiveBusiness();
  const [partner, setPartner] = useState<PartnerInfo | null>(null);
  const [me, setMe] = useState<PartnerMe | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [pendingOrders, setPendingOrders] = useState(0);

  useEffect(() => {
    if (!getPartnerToken()) {
      router.replace("/login");
      return;
    }
    let cancelled = false;
    fetchPartnerMe()
      .then((data) => {
        if (cancelled) return;
        const fresh = syncSessionFromMe(data);
        if (!fresh) {
          const approved = data.businesses.filter((b) => isBusinessApproved(b.status));
          if (approved.length === 1) {
            setActiveBusiness(approved[0]);
          } else if (data.businesses.length > 0) {
            router.replace("/select-business");
            return;
          }
        }
        setPartner(data.partner);
        setMe(data);
        setLoadError(null);
        setReady(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setPartner(getPartner());
        setLoadError(err instanceof Error ? err.message : "Could not load your account");
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const refreshPending = useCallback((businessId: string) => {
    fetchPartnerOrders({ businessId, limit: 1 })
      .then((result) => setPendingOrders(result.statusCounts.pending ?? 0))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!business || !isBusinessApproved(business.status)) return;
    refreshPending(business.id);
  }, [business, pathname, refreshPending]);

  function logout() {
    clearPartnerSession();
    router.replace("/login");
  }

  if (!ready || business === undefined) {
    return (
      <div className={`pp ${partnerFontVars}`}>
        <main className="pp-loading">
          <PageLoader variant="block" label="Loading partner portal…" />
        </main>
      </div>
    );
  }

  const active: PartnerBusiness | null = business ?? null;
  const approvedCount = me?.businesses.filter((b) => isBusinessApproved(b.status)).length ?? 0;
  const businessCount = me?.businesses.length ?? 0;
  const locked = Boolean(active && !isBusinessApproved(active.status));
  const crumbs = crumbsFor(pathname);

  const nav = [
    { href: "/partner/dashboard", label: "Overview", exact: true, icon: "home" },
    { href: "/partner/orders", label: "Orders", exact: false, icon: "orders", badge: business && isBusinessApproved(business.status) ? pendingOrders : 0 },
    { href: "/partner/inventory", label: "Inventory", exact: false, icon: "box" },
    { href: "/partner/settings", label: "Settings", exact: false, icon: "gear" },
  ];

  const bizCard = (
    <>
      {active?.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="pp-biz-logo" src={active.logoUrl} alt="" />
      ) : (
        <span className="pp-biz-logo is-letter">{(active?.name?.[0] ?? "B").toUpperCase()}</span>
      )}
      <span className="pp-biz-text">
        <strong>{active?.name ?? "Your business"}</strong>
        <small className={isBusinessApproved(active?.status) ? "is-ok" : "is-warn"}>
          {statusLabel(active?.status)}
          {active?.city ? ` · ${active.city}` : ""}
        </small>
      </span>
      {businessCount > 1 ? <PIcon name="swap" size={15} className="pp-biz-swap" /> : null}
    </>
  );

  return (
    <div className={`pp ${partnerFontVars}`}>
      <div className="pp-shell">
        <aside className="pp-side">
          <Link href="/" className="pp-brand" aria-label="Sakoon Mart home">
            <BrandLogo variant="light" swap="900" />
            <small className="pp-brand-cap">Partner portal</small>
          </Link>

          {active ? (
            businessCount > 1 ? (
              <Link href="/select-business" className="pp-biz" title="Switch business">
                {bizCard}
              </Link>
            ) : (
              <div className="pp-biz">{bizCard}</div>
            )
          ) : null}

          {!locked ? (
            <>
              <div className="pp-nav-label">Manage</div>
              <nav className="pp-nav" aria-label="Partner">
                {nav.map((item) => {
                  const isActive = item.exact
                    ? pathname === item.href
                    : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={isActive ? "is-active" : undefined}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <PIcon name={item.icon} />
                      <span>{item.label}</span>
                      {item.badge ? (
                        <em className="pp-nav-badge" aria-label={`${item.badge} pending orders`}>
                          {item.badge > 99 ? "99+" : item.badge}
                        </em>
                      ) : null}
                    </Link>
                  );
                })}
              </nav>
            </>
          ) : null}

          <div className="pp-side-foot">
            <span className="pp-avatar" aria-hidden>
              {initials(partner?.name)}
            </span>
            <span className="pp-side-user">
              <b>{partner?.name ?? "Partner"}</b>
              <small>{partner?.phone ?? ""}</small>
            </span>
            <button type="button" className="pp-icon-btn" onClick={logout} title="Log out" aria-label="Log out">
              <PIcon name="logout" size={17} />
            </button>
          </div>
        </aside>

        <div className="pp-body">
          <header className="pp-topbar">
            <nav className="pp-crumbs" aria-label="Breadcrumb">
              <span>{active?.name ?? "Your business"}</span>
              {crumbs.map((c, i) => (
                <span key={c} className={i === crumbs.length - 1 ? "is-current" : undefined}>
                  <i>/</i>
                  {c}
                </span>
              ))}
            </nav>
            <div className="pp-topbar-right">
              {active?.city ? (
                <span className="pp-topbar-city">
                  <PIcon name="pin" size={14} />
                  {active.city}
                </span>
              ) : null}
              {active?.slug && !locked ? (
                <a className="pp-btn pp-btn-secondary pp-btn-sm" href={`/shop/${active.slug}`} target="_blank" rel="noreferrer">
                  <PIcon name="store" size={15} />
                  View business page
                  <PIcon name="ext" size={13} />
                </a>
              ) : null}
            </div>
          </header>

          <div className="pp-content">
            {loadError ? (
              <p className="pp-alert is-error" role="alert">
                {loadError}
              </p>
            ) : null}
            {locked && active ? (
              <div className="pp-locked">
                <BusinessAccessScreen
                  variant="dashboard"
                  message={
                    active.status === "pending"
                      ? "Your business is pending admin approval"
                      : active.status === "rejected"
                        ? "Your business registration was not approved"
                        : active.status === "suspended"
                          ? "Your business has been suspended"
                          : "This business is not approved"
                  }
                  status={active.status}
                  businessName={active.name}
                  showSwitch={approvedCount > 0}
                  onLogout={logout}
                />
              </div>
            ) : (
              children
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PartnerLayout({ children }: { children: ReactNode }) {
  return (
    <PartnerTheme>
      <App>
        <PartnerShell>{children}</PartnerShell>
      </App>
    </PartnerTheme>
  );
}
