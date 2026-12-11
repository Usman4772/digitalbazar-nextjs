"use client";

import { App } from "antd";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PartnerConfirm } from "../../../components/partner-confirm";
import { PIcon } from "../../../components/partner-icons";
import {
  advanceOrderStatus,
  fetchPartnerOrder,
  NEXT_ACTION_LABEL,
  STATUS_LABEL,
  type OrderStatus,
  type PartnerOrder,
} from "../../../lib/order-api";
import { money } from "../../../lib/partner-api";
import { formatPkt } from "../order-status-tag";
import { PageLoader } from "../../../components/spinner";
import { optionText } from "../../../lib/option-display";

const FLOW: OrderStatus[] = ["pending", "confirmed", "shipped", "delivered"];

type Loaded = { id: string; order: PartnerOrder | null; error?: string };

export default function PartnerOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { message } = App.useApp();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const id = params.id;
  const loading = !loaded || loaded.id !== id;
  const order = loading ? null : loaded.order;

  useEffect(() => {
    let cancelled = false;
    fetchPartnerOrder(id)
      .then((result) => {
        if (!cancelled) setLoaded({ id, order: result });
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoaded({ id, order: null, error: err instanceof Error ? err.message : "Order not found" });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function confirmAdvance() {
    if (!order?.nextStatus) return;
    setBusy(true);
    try {
      const updated = await advanceOrderStatus(order.id, order.nextStatus);
      setLoaded({ id, order: updated });
      setConfirmOpen(false);
      message.success(`Order marked ${STATUS_LABEL[updated.status].toLowerCase()}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not update the order");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="pp-page">
        <div className="pp-empty"><PageLoader variant="block" label="Loading order…" /></div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="pp-page">
        <p className="pp-alert is-error">{loaded?.error ?? "Order not found"}</p>
        <Link href="/partner/orders" className="pp-btn pp-btn-secondary">
          <PIcon name="chevl" size={15} /> Back to orders
        </Link>
      </main>
    );
  }

  const historyAt = new Map(order.statusHistory.map((h) => [h.status, h.at]));
  const current = FLOW.indexOf(order.status);
  const address = order.shippingAddress;
  const unlocked = order.fulfillmentDetailsUnlocked ?? order.status !== "pending";
  const shortId = `#${order.id.slice(-8).toUpperCase()}`;
  const nextLabel = order.nextStatus ? (NEXT_ACTION_LABEL[order.nextStatus] ?? `Mark ${order.nextStatus}`) : "";
  const areaCity = [address.area, address.city].filter(Boolean).join(", ");

  return (
    <main className="pp-page">
      <div className="pp-title-row">
        <Link href="/partner/orders" className="pp-back" aria-label="Back to orders">
          <PIcon name="chevl" size={16} />
        </Link>
        <header className="pp-page-head">
          <div>
            <h1 className="pod-title">
              Order <span className="pp-mono">{shortId}</span>
              <span className={`pp-pill is-${order.status}`}>{STATUS_LABEL[order.status]}</span>
            </h1>
            <p>
              {order.contact.fullName} · Placed {formatPkt(order.createdAt)} (PKT) · Cash on delivery
            </p>
          </div>
          {order.nextStatus ? (
            <div className="pp-actions">
              <button type="button" className="pp-btn pp-btn-primary" onClick={() => setConfirmOpen(true)}>
                <PIcon name={order.nextStatus === "shipped" ? "truck" : "check"} size={16} />
                {nextLabel}
              </button>
            </div>
          ) : null}
        </header>
      </div>

      {order.status === "cancelled" ? (
        <p className="pp-alert is-error">This order was cancelled.</p>
      ) : (
        <ol className="pp-card pod-steps" aria-label="Order progress">
          {FLOW.map((s, i) => (
            <li key={s} className={i < current ? "is-done" : i === current ? "is-current" : undefined}>
              <span className="pod-dot">{i <= current ? <PIcon name="check" size={13} /> : i + 1}</span>
              <span className="pp-cell">
                <strong>{STATUS_LABEL[s]}</strong>
                <small>{historyAt.get(s) ? formatPkt(historyAt.get(s)!) : i === current + 1 ? "Next step" : "—"}</small>
              </span>
            </li>
          ))}
        </ol>
      )}

      {!unlocked && order.status === "pending" ? (
        <p className="pp-alert is-info">
          <PIcon name="lock" size={15} />
          <span>
            Accept this order to unlock the customer phone number and full delivery address.
            {areaCity ? ` Delivery area: ${areaCity}.` : ""}
          </span>
        </p>
      ) : null}

      <div className="pod-grid">
        <section className="pp-card pp-card-pad">
          <div className="pp-card-head">
            <h3>Items</h3>
            <span className="pp-sub" style={{ marginLeft: "auto" }}>
              {order.itemsCount} {order.itemsCount === 1 ? "item" : "items"}
            </span>
          </div>
          <ul className="pod-lines">
            {order.items.map((item) => (
              <li key={item.variantId}>
                {item.image ? (
                  <Image className="pp-thumb pod-thumb" src={item.image} alt="" width={112} height={112} sizes="56px" />
                ) : (
                  <span className="pp-thumb pod-thumb" />
                )}
                <span className="pp-cell" style={{ flex: 1 }}>
                  <strong>{item.name}</strong>
                  <small className="po-variant">
                    {item.color ? (
                      <>
                        <span className="pp-swatch" style={{ background: item.hex ?? "#ccc", width: 10, height: 10 }} />
                        {item.color} ·{" "}
                      </>
                    ) : null}
                    {optionText(item.size, item.optionLabel) ? `${optionText(item.size, item.optionLabel)} · ` : ""}{item.qty} × {money(item.unitPrice)}
                    {item.listPrice > item.unitPrice ? <s style={{ marginLeft: 4 }}>{money(item.listPrice)}</s> : null}
                  </small>
                  <small className="pod-cost">
                    <PIcon name="lock" size={11} /> Cost {money(item.unitCost)} each · profit {money(item.lineTotal - item.lineCost)}
                  </small>
                </span>
                <strong className="pp-num">{money(item.lineTotal)}</strong>
              </li>
            ))}
          </ul>
          <dl className="pod-totals">
            <div><dt>Subtotal</dt><dd>{money(order.subtotal)}</dd></div>
            <div><dt>Delivery fee</dt><dd>{order.deliveryFee > 0 ? money(order.deliveryFee) : "Free"}</dd></div>
            <div className="is-total"><dt>Collect from customer</dt><dd>{money(order.total)}</dd></div>
            <div className="is-muted"><dt>Product cost</dt><dd>{money(order.costTotal)}</dd></div>
            <div className="is-muted"><dt>Profit on items</dt><dd>{money(order.profit)}</dd></div>
            <div className="is-muted">
              <dt>Platform fee{order.commissionPercent ? ` (${order.commissionPercent}%)` : ""}</dt>
              <dd>{money(order.platformFee ?? 0)}</dd>
            </div>
          </dl>
        </section>

        <section className="pp-card pp-card-pad pod-customer">
          <h3>Customer</h3>
          {unlocked && order.contact.phone ? (
            <>
              <p>
                <strong>{order.contact.fullName}</strong>
                <a href={`tel:${order.contact.phone}`} className="pp-mono">{order.contact.phone}</a>
                {order.contact.email ? <a href={`mailto:${order.contact.email}`}>{order.contact.email}</a> : null}
              </p>
              <a
                className="pp-btn pp-btn-secondary pp-btn-sm"
                href={`https://wa.me/92${order.contact.phone.replace(/^0/, "")}`}
                target="_blank"
                rel="noreferrer"
              >
                <PIcon name="chat" size={14} /> WhatsApp customer
              </a>
            </>
          ) : (
            <div className="pod-locked">
              <strong>{order.contact.fullName}</strong>
              <p>
                <PIcon name="lock" size={14} />
                Phone and contact details are hidden until you accept this order.
              </p>
            </div>
          )}
          <div className="pd-divider" />
          <h3>Deliver to</h3>
          {unlocked && address.line1 ? (
            <>
              <p>
                <span>{address.line1}</span>
                <span>
                  {address.area}, {address.city}
                </span>
              </p>
              {address.notes ? <p className="pod-notes">“{address.notes}”</p> : null}
              {address.location ? (
                <a
                  className="pp-btn pp-btn-secondary pp-btn-sm"
                  href={`https://www.google.com/maps?q=${address.location.lat},${address.location.lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <PIcon name="map" size={14} /> Open pin in Google Maps
                </a>
              ) : (
                <p className="pp-small">No map pin shared.</p>
              )}
            </>
          ) : (
            <div className="pod-locked">
              <p>
                <strong>{areaCity || address.city}</strong>
                <span>
                  <PIcon name="lock" size={14} />
                  Accept the order to see the full delivery address and map pin.
                </span>
              </p>
            </div>
          )}
        </section>
      </div>

      <PartnerConfirm
        open={confirmOpen}
        busy={busy}
        icon={order.nextStatus === "shipped" ? "truck" : "check"}
        title={`${nextLabel} ${shortId}?`}
        subtitle={`${order.contact.fullName} · ${order.itemsCount} ${order.itemsCount === 1 ? "item" : "items"} · ${money(order.total)} cash on delivery`}
        confirmLabel={`Yes, ${nextLabel.toLowerCase()}`}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void confirmAdvance()}
      >
        This order moves from <strong>{STATUS_LABEL[order.status]}</strong> to{" "}
        <strong>{order.nextStatus ? STATUS_LABEL[order.nextStatus] : ""}</strong>. The customer sees the new status on their
        tracking page.
      </PartnerConfirm>
    </main>
  );
}
