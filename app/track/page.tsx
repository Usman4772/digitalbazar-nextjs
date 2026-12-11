"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { Arrow } from "../components/store";
import {
  fetchOrderTracking,
  STATUS_LABEL,
  type OrderStatus,
  type OrderTracking,
} from "../lib/order-api";
import { money } from "../lib/public-api";
import { PageLoader, Spinner } from "../components/spinner";
import { optionText } from "../lib/option-display";

const FLOW: OrderStatus[] = ["pending", "confirmed", "shipped", "delivered"];

function formatPkt(value: string | Date, withTime = true) {
  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" as const } : {}),
    timeZone: "Asia/Karachi",
  });
}

export default function TrackPage() {
  return (
    <Suspense fallback={<TrackShell><PageLoader variant="block" label="Loading…" /></TrackShell>}>
      <TrackForm />
    </Suspense>
  );
}

function TrackShell({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="sj-cart-page sj-track-page">
      <div className="sj-container">{children}</div>
    </main>
  );
}

function TrackForm() {
  const search = useSearchParams();
  const prefill = search.get("id") ?? "";
  const [code, setCode] = useState(prefill);
  const [loading, setLoading] = useState(Boolean(prefill));
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<OrderTracking | null>(null);

  useEffect(() => {
    if (!prefill) return;
    let cancelled = false;
    fetchOrderTracking(prefill)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setData(null);
          setError(err instanceof Error ? err.message : "We couldn't find that order.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [prefill]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = code.trim().replace(/^#/, "");
    if (!trimmed) {
      setError("Enter the order number from your confirmation page.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setData(await fetchOrderTracking(trimmed));
    } catch (err: unknown) {
      setData(null);
      setError(err instanceof Error ? err.message : "We couldn't find that order.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <TrackShell>
      <header className="sj-cart-head">
        <p className="sj-eyebrow"><i aria-hidden="true" />TRACK ORDER</p>
        <h1>Track your order</h1>
        <p className="sj-cart-note">
          Enter the order number from your confirmation page — the full ID or the
          short number (for example #{data?.shortId ?? "1FA0C58E"}). This page shows
          status, items and totals only. Delivery address and phone stay private.
        </p>
      </header>

      <form className="sj-track-form" onSubmit={(e) => void onSubmit(e)}>
        <label className="sj-field">
          <span>Order number</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Full ID or #1FA0C58E"
            autoComplete="off"
            spellCheck={false}
            aria-label="Order number"
          />
        </label>
        <button type="submit" className="sj-btn sj-btn-solid" disabled={loading}>
          {loading ? <><Spinner size="sm" className="is-light" /> Looking up…</> : "Track order"}
        </button>
      </form>

      {error ? <p className="sj-cart-problem" role="alert">{error}</p> : null}

      {data ? <TrackingResult data={data} /> : null}
    </TrackShell>
  );
}

function TrackingResult({ data }: { data: OrderTracking }) {
  const placedAt = data.createdAt ? formatPkt(data.createdAt) : null;

  return (
    <div className="sj-track-result">
      <div className="sj-order-ref">
        <p>
          Order <strong>#{data.shortId}</strong>
          {placedAt ? <> · {placedAt} (PKT)</> : null}
        </p>
        <div className="sj-order-id">
          <code>{data.id}</code>
        </div>
      </div>

      <div className="sj-cart-layout">
        <div className="sj-cart-groups">
          {data.businessOrders.map((order) => {
            const historyAt = new Map(order.statusHistory.map((h) => [h.status, h.at]));
            const current = FLOW.indexOf(order.status);
            return (
              <section key={order.id} className="sj-cart-group" aria-label={`Order from ${order.business.name}`}>
                <header>
                  <Link href={`/shop/${order.business.slug}`} className="sj-cart-biz">
                    {order.business.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={order.business.logoUrl} alt="" width={28} height={28} />
                    ) : null}
                    {order.business.name}
                  </Link>
                  <span className={`sj-order-status is-${order.status}`}>
                    {STATUS_LABEL[order.status]}
                  </span>
                </header>

                <ol className="sj-track-steps" aria-label="Order status">
                  {FLOW.map((step, index) => {
                    const at = historyAt.get(step);
                    const state = order.status === "cancelled"
                      ? "is-muted"
                      : index < current
                        ? "is-done"
                        : index === current
                          ? "is-current"
                          : "is-todo";
                    return (
                      <li key={step} className={state}>
                        <span className="sj-track-dot" aria-hidden="true">{index + 1}</span>
                        <span>
                          <strong>{STATUS_LABEL[step]}</strong>
                          {at ? <small>{formatPkt(at)}</small> : null}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                <ul>
                  {order.items.map((item) => (
                    <li key={item.variantId} className="sj-cart-line">
                      <Link href={`/product/${item.productId}`} className="sj-cart-thumb">
                        {item.image ? (
                          <Image src={item.image} alt="" width={160} height={200} sizes="88px" />
                        ) : null}
                      </Link>
                      <div className="sj-cart-line-info">
                        <Link href={`/product/${item.productId}`} className="sj-cart-name">{item.name}</Link>
                        <p className="sj-cart-variant">
                          {item.color ? (
                            <>
                              <i style={{ background: item.hex ?? "#ccc" }} aria-hidden="true" />
                              {item.color}
                              {" · "}
                            </>
                          ) : null}
                          {optionText(item.size, item.optionLabel) ? `${optionText(item.size, item.optionLabel)} · ` : ""}Qty {item.qty}
                        </p>
                        <p className="sj-cart-unit">{money(item.unitPrice)} each</p>
                      </div>
                      <div className="sj-cart-line-actions">
                        <strong>{money(item.lineTotal)}</strong>
                      </div>
                    </li>
                  ))}
                </ul>
                <footer>
                  <span>
                    Subtotal {money(order.subtotal)} ·{" "}
                    {order.deliveryFee > 0 ? `Delivery ${money(order.deliveryFee)}` : "Free delivery"}
                  </span>
                  <strong>{money(order.total)}</strong>
                </footer>
              </section>
            );
          })}
        </div>

        <aside className="sj-cart-summary" aria-label="Order summary">
          <h2>Summary</h2>
          <dl>
            <div><dt>Items ({data.itemsCount})</dt><dd>{money(data.subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>{data.deliveryTotal > 0 ? money(data.deliveryTotal) : "Free"}</dd></div>
            <div className="sj-cart-total"><dt>Total</dt><dd>{money(data.total)}</dd></div>
          </dl>
          <p className="sj-cart-cod">Cash on delivery</p>
          <p className="sj-cart-note">
            Need the delivery address? Open the confirmation page and enter the
            mobile number used at checkout.
          </p>
          <Link className="sj-btn sj-btn-outline sj-cart-checkout" href={`/order/${data.id}`}>
            View full details <Arrow />
          </Link>
        </aside>
      </div>
    </div>
  );
}
