"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import "../admin.css";
import { clearAdminToken, getAdminToken } from "../lib/admin-api";
import { partnerFontVars } from "../partner-fonts";
import { PageLoader } from "../components/spinner";
import BrandLogo from "../components/brand-logo";

const NAV = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/partners", label: "Partners" },
  { href: "/admin/invoices", label: "Invoices" },
  { href: "/admin/approvals", label: "Approvals" },
];

function crumbLabel(pathname: string) {
  if (pathname.startsWith("/admin/partners")) return "Partners";
  if (pathname.startsWith("/admin/invoices")) return "Invoices";
  if (pathname.startsWith("/admin/approvals")) return "Approvals";
  if (pathname.startsWith("/admin/login")) return "Log in";
  return "Overview";
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname.startsWith("/admin/login");
  const [ready, setReady] = useState(isLogin);

  useEffect(() => {
    if (isLogin) {
      setReady(true);
      return;
    }
    if (!getAdminToken()) {
      router.replace("/admin/login");
      return;
    }
    setReady(true);
  }, [isLogin, router, pathname]);

  if (isLogin) {
    return (
      <div className={`ap ap-body-scope ${partnerFontVars}`}>{children}</div>
    );
  }

  if (!ready) {
    return (
      <div className={`ap ap-body-scope ${partnerFontVars}`}>
        <div className="ap-loading"><PageLoader variant="block" label="Checking session…" /></div>
      </div>
    );
  }

  function logout() {
    clearAdminToken();
    router.replace("/admin/login");
  }

  return (
    <div className={`ap ap-body-scope ${partnerFontVars}`}>
      <div className="ap-shell">
        <aside className="ap-side">
          <Link href="/admin" className="ap-brand" aria-label="Sakoon Mart admin home">
            <BrandLogo variant="light" />
            <small className="ap-brand-cap">Admin</small>
          </Link>
          <div className="ap-nav-label">Console</div>
          <nav className="ap-nav">
            {NAV.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={active ? "is-active" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="ap-side-foot">
            <button type="button" className="ap-btn ap-btn-secondary ap-btn-sm" onClick={logout}>
              Log out
            </button>
            <Link href="/" className="ap-btn ap-btn-secondary ap-btn-sm">
              Site
            </Link>
          </div>
        </aside>
        <div className="ap-body">
          <header className="ap-topbar">
            <div className="ap-crumbs">
              Admin <span aria-hidden> / </span>
              <span className="is-current">{crumbLabel(pathname)}</span>
            </div>
          </header>
          <div className="ap-content">{children}</div>
        </div>
      </div>
    </div>
  );
}
