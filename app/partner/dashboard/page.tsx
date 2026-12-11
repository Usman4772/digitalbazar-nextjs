"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PIcon } from "../../components/partner-icons";
import {
  fetchBusinessAnalytics,
  fetchPartnerOrders,
  STATUS_LABEL,
  type BusinessAnalytics,
  type PartnerOrder,
} from "../../lib/order-api";
import { fetchProducts, getPartner, money, type PartnerProduct } from "../../lib/partner-api";
import { useActiveBusiness } from "../../lib/use-active-business";
import { formatPkt } from "../orders/order-status-tag";
import { PageLoader } from "../../components/spinner";
import { optionText } from "../../lib/option-display";

type Loaded = {
  businessId: string;
  data: BusinessAnalytics | null;
  recent: PartnerOrder[];
  error?: string;
};

function shortDay(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-PK", { day: "numeric", month: "short" });
}

function greeting() {
  const hour = Number(
    new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Karachi" }),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function stockStatusOf(p: PartnerProduct) {
  return p.stockStatus ?? (p.totalStock <= 0 ? "sold_out" : p.totalStock <= 5 ? "low_stock" : "in_stock");
}

function compactMoney(value: number) {
  if (value >= 1000) return `${Math.round(value / 100) / 10}k`.replace(".0k", "k");
  return String(value);
}

export default function DashboardHomePage() {
  const router = useRouter();
  const business = useActiveBusiness();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [products, setProducts] = useState<PartnerProduct[] | null>(null);
  const [partnerName] = useState(() => getPartner()?.name?.split(/\s+/)[0] ?? "");
  const loading = Boolean(business) && loaded?.businessId !== business?.id;
  const data = loading ? null : (loaded?.data ?? null);
  const recent = loading ? [] : (loaded?.recent ?? []);

  useEffect(() => {
    if (business === null) router.replace("/select-business");
  }, [business, router]);

  useEffect(() => {
    if (!business) return;
    let cancelled = false;
    Promise.all([
      fetchBusinessAnalytics(business.id, 30),
      fetchPartnerOrders({ businessId: business.id, limit: 5 }).catch(() => null),
    ])
      .then(([result, orders]) => {
        if (!cancelled) setLoaded({ businessId: business.id, data: result, recent: orders?.items ?? [] });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({
            businessId: business.id,
            data: null,
            recent: [],
            error: err instanceof Error ? err.message : "Could not load analytics",
          });
        }
      });
    fetchProducts(business.id)
      .then((list) => {
        if (!cancelled) setProducts(list);
      })
      .catch(() => {
        if (!cancelled) setProducts(null);
      });
    return () => {
      cancelled = true;
    };
  }, [business]);

  const avgTicket =
    data && data.ordersCount > 0
      ? money(Math.round((data.revenue + data.pendingRevenue) / data.ordersCount))
      : "—";
  const pending = data?.statusCounts.pending ?? 0;

  const stock = useMemo(() => {
    const list = products ?? [];
    const counts = { in_stock: 0, low_stock: 0, sold_out: 0, units: 0 };
    const attention: { id: string; name: string; status: "low_stock" | "sold_out"; detail: string }[] = [];
    for (const p of list) {
      const s = stockStatusOf(p);
      counts[s] += 1;
      counts.units += p.totalStock;
      if (s === "low_stock") attention.push({ id: p.id, name: p.name, status: s, detail: `${p.totalStock} left` });
      if (s === "sold_out") attention.push({ id: p.id, name: p.name, status: s, detail: "0 left" });
      if (s !== "sold_out") {
        const outSizes = p.colorVariants.flatMap((v) =>
          v.sizes.filter((row) => row.stock <= 0).map((row) => [v.color, optionText(row.size) ? row.size : ""].filter(Boolean).join(" ") || "Sold out"),
        );
        if (outSizes.length) {
          attention.push({ id: `${p.id}-sizes`, name: p.name, status: "sold_out", detail: outSizes.slice(0, 4).join(", ") });
        }
      }
    }
    return { counts, attention: attention.slice(0, 4), total: list.length };
  }, [products]);

  const maxSales = Math.max(1, ...(data?.salesByDay.map((d) => d.sales) ?? [1]));
  const last30Sales = data?.salesByDay.reduce((s, d) => s + d.sales, 0) ?? 0;
  const last30Orders = data?.salesByDay.reduce((s, d) => s + d.orders, 0) ?? 0;
  const days = data?.salesByDay ?? [];
  const tickIdx = days.length ? [0, Math.round(days.length * 0.25), Math.round(days.length * 0.5), Math.round(days.length * 0.75), days.length - 1] : [];

  return (
    <main className="pp-page pd">
      <header className="pp-page-head">
        <div>
          <h1>{greeting()}{partnerName ? `, ${partnerName}` : ""}</h1>
          <p>{business ? `${business.name} at a glance · last 30 days` : "Your business at a glance"}</p>
        </div>
        <div className="pp-actions">
          <Link href="/partner/orders" className="pp-btn pp-btn-secondary">
            <PIcon name="orders" size={16} />
            Manage orders
          </Link>
          <Link href="/partner/inventory/create" className="pp-btn pp-btn-primary">
            <PIcon name="plus" size={16} />
            New product
          </Link>
        </div>
      </header>

      {loaded?.error && !loading ? <p className="pp-alert is-error">{loaded.error}</p> : null}

      {pending > 0 ? (
        <div className="pd-attn">
          <span className="pd-attn-ico">
            <PIcon name="bell" />
          </span>
          <div>
            <b>
              {pending} {pending === 1 ? "order is" : "orders are"} waiting for you
            </b>
            <span>Confirm {pending === 1 ? "it" : "them"} so the customer knows it is coming.</span>
          </div>
          <Link href="/partner/orders?status=pending" className="pp-btn pp-btn-accent pp-btn-sm">
            Review {pending === 1 ? "order" : "orders"}
            <PIcon name="chevr" size={14} />
          </Link>
        </div>
      ) : null}

      <section className="pd-stats" aria-busy={loading}>
        <article className={`pp-card pd-stat${loading ? " is-loading" : ""}`}>
          <div className="pd-stat-top"><span>Revenue</span><em>delivered, 30 days</em></div>
          <b>{data ? money(data.revenue) : "—"}</b>
          <small>{data ? <span className="pp-pill is-warn no-dot">{money(data.pendingRevenue)} pending</span> : null}</small>
        </article>
        <article className={`pp-card pd-stat${loading ? " is-loading" : ""}`}>
          <div className="pd-stat-top"><span>Orders</span><em>all time</em></div>
          <b>{data ? data.ordersCount.toLocaleString("en-PK") : "—"}</b>
          <small>{data ? `${data.openOrders} open · ${data.deliveredOrders} delivered` : ""}</small>
        </article>
        <article className={`pp-card pd-stat${loading ? " is-loading" : ""}`}>
          <div className="pd-stat-top"><span>Avg. order value</span><em>all orders</em></div>
          <b>{avgTicket}</b>
          <small>{data ? `${data.itemsSold} ${data.itemsSold === 1 ? "item" : "items"} sold` : ""}</small>
        </article>
        <article className={`pp-card pd-stat${loading ? " is-loading" : ""}`}>
          <div className="pd-stat-top"><span>Product clicks</span><em>views + quick-adds</em></div>
          <b>{data ? (data.totalClicks ?? 0).toLocaleString("en-PK") : "—"}</b>
          <small>{products ? `across ${products.length} ${products.length === 1 ? "product" : "products"}` : ""}</small>
        </article>
        <article className={`pp-card pd-stat${loading ? " is-loading" : ""}`}>
          <div className="pd-stat-top">
            <span>Platform fee</span>
            <em>
              {data?.commissionPercent != null
                ? `${data.commissionPercent}% · last 30 days`
                : "your share · last 30 days"}
            </em>
          </div>
          <b>{data ? money(data.platformFee) : "—"}</b>
          <small>
            {data
              ? data.unpaidInvoiceTotal > 0
                ? `${money(data.unpaidInvoiceTotal)} unpaid · ${data.unpaidInvoiceCount} invoice${data.unpaidInvoiceCount === 1 ? "" : "s"}`
                : "No unpaid invoices"
              : ""}
          </small>
        </article>
      </section>

      <div className="pd-grid">
        <section className="pp-card pp-card-pad">
          <div className="pp-card-head">
            <div>
              <h3>Sales, last 30 days</h3>
              <p>
                {money(last30Sales)} ordered · {last30Orders} {last30Orders === 1 ? "order" : "orders"}
              </p>
            </div>
            <div className="pd-legend">
              <span><i className="is-delivered" />Delivered</span>
              <span><i className="is-open" />Not delivered yet</span>
            </div>
          </div>
          <div className="pd-plot" role="img" aria-label="Daily sales for the last 30 days">
            <div className="pd-gl" style={{ bottom: "100%" }}><span>{compactMoney(maxSales)}</span></div>
            <div className="pd-gl" style={{ bottom: "50%" }}><span>{compactMoney(Math.round(maxSales / 2))}</span></div>
            <div className="pd-gl" style={{ bottom: 0 }}><span>0</span></div>
            <div className="pd-cols">
              {days.map((day) => {
                const total = (day.sales / maxSales) * 100;
                const deliveredPart = day.sales ? (day.delivered / day.sales) * total : 0;
                return (
                  <div
                    key={day.date}
                    className="pd-col"
                    title={`${shortDay(day.date)}: ${money(day.sales)} · ${day.orders} ${day.orders === 1 ? "order" : "orders"}`}
                  >
                    {total - deliveredPart > 0 ? <span className="pd-bar is-open" style={{ height: `${Math.max(2, total - deliveredPart)}%` }} /> : null}
                    {deliveredPart > 0 ? <span className="pd-bar is-delivered" style={{ height: `${Math.max(2, deliveredPart)}%` }} /> : null}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="pd-xax">
            {tickIdx.map((i) => (
              <span key={i}>{days[i] ? shortDay(days[i].date) : ""}</span>
            ))}
          </div>
        </section>

        <section className="pp-card pp-card-pad">
          <div className="pp-card-head">
            <div>
              <h3>Top products</h3>
              <p>By units ordered</p>
            </div>
          </div>
          {data && data.topProducts.length ? (
            <ol className="pd-top">
              {data.topProducts.slice(0, 4).map((p) => (
                <li key={p.productId}>
                  {p.image ? (
                    <Image className="pp-thumb" src={p.image} alt="" width={88} height={88} sizes="44px" />
                  ) : (
                    <span className="pp-thumb" />
                  )}
                  <span className="pp-cell" style={{ flex: 1 }}>
                    <strong>{p.name}</strong>
                    <small>
                      {p.qty} sold · {money(p.sales)}
                    </small>
                  </span>
                  <span className="pd-top-num">
                    <b>{money(p.profit)}</b>
                    <small>profit</small>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            loading ? <div className="pp-empty"><PageLoader variant="inline" label="Loading…" /></div> : <p className="pp-empty">No sales yet. They will show up here.</p>
          )}
          {stock.attention.length ? (
            <>
              <div className="pd-divider" />
              <h3 className="pd-h4">Needs attention</h3>
              <ul className="pd-todo">
                {stock.attention.map((a) => (
                  <li key={a.id}>
                    <span className={`pp-pill no-dot ${a.status === "sold_out" ? "is-out" : "is-low"}`}>
                      {a.status === "sold_out" ? "Sold out" : "Low stock"}
                    </span>
                    <span>
                      {a.name} · {a.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      </div>

      <div className="pd-grid">
        <section className="pp-card pp-card-pad">
          <div className="pp-card-head">
            <h3>Recent orders</h3>
            <Link href="/partner/orders" className="pp-link">
              View all <PIcon name="chevr" size={13} />
            </Link>
          </div>
          {recent.length ? (
            <table className="pd-recent">
              <tbody>
                {recent.map((o) => (
                  <tr key={o.id} onClick={() => router.push(`/partner/orders/${o.id}`)}>
                    <td>
                      <Link href={`/partner/orders/${o.id}`} className="pp-idlink">
                        #{o.id.slice(-8).toUpperCase()}
                      </Link>
                      <div className="pp-small">{formatPkt(o.createdAt)}</div>
                    </td>
                    <td>{o.contact.fullName}</td>
                    <td className="pp-num" style={{ textAlign: "right" }}>{money(o.total)}</td>
                    <td style={{ textAlign: "right" }}>
                      <span className={`pp-pill is-${o.status}`}>{STATUS_LABEL[o.status]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            loading ? <div className="pp-empty"><PageLoader variant="inline" label="Loading…" /></div> : <p className="pp-empty">No orders yet. They show up here as soon as a customer checks out.</p>
          )}
        </section>

        <div className="pd-stack">
          <section className="pp-card pp-card-pad">
            <div className="pp-card-head">
              <div>
                <h3>Inventory</h3>
                <p>
                  {products ? `${stock.total} ${stock.total === 1 ? "product" : "products"} · ${stock.counts.units} units in stock` : "—"}
                </p>
              </div>
              <Link href="/partner/inventory" className="pp-link">
                Open <PIcon name="chevr" size={13} />
              </Link>
            </div>
            <div className="pd-inv">
              <div><b>{stock.counts.in_stock}</b><span className="pp-pill is-ok no-dot">In stock</span></div>
              <div><b>{stock.counts.low_stock}</b><span className="pp-pill is-low no-dot">Low stock</span></div>
              <div><b>{stock.counts.sold_out}</b><span className="pp-pill is-out no-dot">Sold out</span></div>
            </div>
          </section>
          <section className="pp-card pp-card-pad">
            <div className="pp-card-head">
              <div>
                <h3>Profit snapshot</h3>
                <p>Delivered orders only</p>
              </div>
            </div>
            <div className="pd-inv is-plain">
              <div><b>{data ? money(data.profit) : "—"}</b><span className="pp-small">Profit</span></div>
              <div>
                <b>{data && data.revenue > 0 ? `${Math.round((data.profit / data.revenue) * 100)}%` : "—"}</b>
                <span className="pp-small">Margin</span>
              </div>
              <div>
                <b>{data ? data.repeatCustomers.toLocaleString("en-PK") : "—"}</b>
                <span className="pp-small">{data ? `repeat of ${data.uniqueCustomers}` : "Repeat customers"}</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
