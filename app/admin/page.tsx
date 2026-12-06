"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  fetchAdminOverview,
  money,
  type AdminOverview,
} from "../lib/admin-api";

export default function AdminOverviewPage() {
  const router = useRouter();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await fetchAdminOverview(days));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load";
      setError(message);
      if (message.toLowerCase().includes("log in")) {
        router.replace("/admin/login");
      }
    } finally {
      setLoading(false);
    }
  }, [days, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const shops = data?.shopCounts ?? {};

  return (
    <main className="ap-page">
      <header className="ap-page-head">
        <div>
          <h1>Overview</h1>
          <p>Platform fee, partner GMV, and receivables at a glance.</p>
        </div>
        <div className="ap-actions">
          <select
            className="ap-select"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            aria-label="Date range"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button type="button" className="ap-btn ap-btn-secondary" onClick={() => void load()}>
            Refresh
          </button>
        </div>
      </header>

      {error ? <p className="ap-alert" role="alert">{error}</p> : null}

      <section className="ap-stats" aria-busy={loading}>
        <article className="ap-stat">
          <span>Orders booked</span>
          <em>{days} days</em>
          <b>{data ? data.ordersBooked.toLocaleString("en-PK") : "—"}</b>
          <small>{data ? `${data.deliveredOrders} delivered` : ""}</small>
        </article>
        <article className="ap-stat">
          <span>Partner GMV</span>
          <em>delivered subtotals</em>
          <b>{data ? money(data.partnerGmv) : "—"}</b>
          <small>Item sales only</small>
        </article>
        <article className="ap-stat">
          <span>Platform earnings</span>
          <em>your cut</em>
          <b>{data ? money(data.platformEarnings) : "—"}</b>
          <small>Σ platform fee on delivered</small>
        </article>
        <article className="ap-stat">
          <span>Amount receivable</span>
          <em>unpaid invoices</em>
          <b>{data ? money(data.amountReceivable) : "—"}</b>
          <small>
            {data
              ? `${data.unpaidInvoiceCount} open invoice${data.unpaidInvoiceCount === 1 ? "" : "s"}`
              : ""}
          </small>
        </article>
      </section>

      <section className="ap-card ap-card-pad">
        <div className="ap-card-head">
          <div>
            <h3>Shops</h3>
            <p>Live status mix across the marketplace.</p>
          </div>
          <div className="ap-actions">
            <Link href="/admin/partners" className="ap-btn ap-btn-secondary ap-btn-sm">
              All partners
            </Link>
            <Link href="/admin/approvals" className="ap-btn ap-btn-primary ap-btn-sm">
              Approvals
            </Link>
            <Link href="/admin/invoices" className="ap-btn ap-btn-secondary ap-btn-sm">
              Invoices
            </Link>
          </div>
        </div>
        <div className="ap-stats" style={{ marginBottom: 0 }}>
          {(["approved", "pending", "suspended", "rejected"] as const).map((key) => (
            <article key={key} className="ap-stat">
              <span style={{ textTransform: "capitalize" }}>{key}</span>
              <b>{shops[key] ?? 0}</b>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
