"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { Arrow } from "../../components/store";
import {
  checkoutShortId,
  copyText,
  fetchCheckout,
  readRememberedOrders,
  rememberOrder,
  STATUS_LABEL,
  type PublicCheckout,
} from "../../lib/order-api";
import { normalizePakistaniPhone, PAKISTANI_PHONE_HINT } from "../../lib/phone";
import { money } from "../../lib/public-api";
import { PageLoader } from "../../components/spinner";
import { optionText } from "../../lib/option-display";

export default function OrderPage() {
  const params = useParams<{ checkoutId: string }>();
  return (
    <Suspense fallback={<OrderShell><PageLoader variant="block" label="Loading your order…" /></OrderShell>}>
      <OrderLoader key={params.checkoutId} id={params.checkoutId} />
    </Suspense>
  );
}

function OrderShell({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="sj-cart-page sj-order-page">
      <div className="sj-container">{children}</div>
    </main>
  );
}

type State =
  | { status: "loading" }
  | { status: "need-phone"; message?: string }
  | { status: "ready"; checkout: PublicCheckout };

function OrderLoader({ id }: { id: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [phoneInput, setPhoneInput] = useState("");

  useEffect(() => {
    let cancelled = false;
    const remembered = readRememberedOrders().find((o) => o.id === id);
    const load = remembered
      ? fetchCheckout(id, remembered.phone)
      : Promise.reject(new Error("phone-needed"));
    load
      .then((checkout) => {
        if (!cancelled) setState({ status: "ready", checkout });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "need-phone" });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function lookUp(event: FormEvent) {
    event.preventDefault();
    const phone = normalizePakistaniPhone(phoneInput);
    if (!phone) {
      setState({ status: "need-phone", message: PAKISTANI_PHONE_HINT });
      return;
    }
    setState({ status: "loading" });
    try {
      const checkout = await fetchCheckout(id, phone);
      rememberOrder({ id, phone, total: checkout.total, at: Date.now() });
      setState({ status: "ready", checkout });
    } catch {
      setState({
        status: "need-phone",
        message: "We couldn't find an order with that number. Check the number used at checkout.",
      });
    }
  }

  if (state.status === "loading") {
    return <OrderShell><PageLoader variant="block" label="Loading your order…" /></OrderShell>;
  }

  if (state.status === "need-phone") {
    return (
      <OrderShell>
        <form className="sj-checkout-card sj-order-lookup" onSubmit={lookUp}>
          <p className="sj-eyebrow"><i aria-hidden="true" />YOUR ORDER</p>
          <h1>View your order</h1>
          <p className="sj-cart-note">Enter the mobile number you used at checkout.</p>
          <label className="sj-field">
            <span>Mobile number</span>
            <input
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              inputMode="tel"
              placeholder="03001234567"
              required
            />
          </label>
          {state.message ? <p className="sj-cart-problem" role="alert">{state.message}</p> : null}
          <button type="submit" className="sj-btn sj-btn-solid">Show order</button>
        </form>
      </OrderShell>
    );
  }

  const { checkout } = state;
  const placedAt = checkout.createdAt
    ? new Date(checkout.createdAt).toLocaleString("en-PK", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Karachi",
      })
    : null;
  const address = checkout.shippingAddress;

  return (
    <OrderShell>
      <header className="sj-order-hero">
        <span className="sj-order-check" aria-hidden="true">✓</span>
        <p className="sj-eyebrow"><i aria-hidden="true" />ORDER PLACED</p>
        <h1>Thank you, {checkout.contact.fullName.split(" ")[0]}!</h1>
        <p className="sj-cart-note">
          {checkout.businessOrders.length > 1
            ? `Your order was sent to ${checkout.businessOrders.length} businesses. Each will call ${checkout.contact.phone} to confirm and deliver separately.`
            : `${checkout.businessOrders[0]?.business.name ?? "The business"} will call ${checkout.contact.phone} to confirm your order.`}
        </p>
        <OrderNumber id={checkout.id} shortId={checkout.shortId} placedAt={placedAt} />
        <Link className="sj-btn sj-btn-solid" href={`/track?id=${encodeURIComponent(checkout.id)}`}>
          Track your order <Arrow />
        </Link>
      </header>

      <div className="sj-cart-layout">
        <div className="sj-cart-groups">
          {checkout.businessOrders.map((order) => (
            <section key={order.id} className="sj-cart-group" aria-label={`Order from ${order.business.name}`}>
              <header>
                <Link href={`/shop/${order.business.slug}`} className="sj-cart-biz">
                  {order.business.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={order.business.logoUrl} alt="" width={28} height={28} />
                  ) : null}
                  {order.business.name}
                </Link>
                <span className={`sj-order-status is-${order.status}`}>{STATUS_LABEL[order.status]}</span>
              </header>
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
          ))}
        </div>

        <aside className="sj-cart-summary" aria-label="Order summary">
          <h2>Summary</h2>
          <dl>
            <div><dt>Items ({checkout.itemsCount})</dt><dd>{money(checkout.subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>{checkout.deliveryTotal > 0 ? money(checkout.deliveryTotal) : "Free"}</dd></div>
            <div className="sj-cart-total"><dt>Total</dt><dd>{money(checkout.total)}</dd></div>
          </dl>
          <p className="sj-cart-cod">
            Cash on delivery{checkout.payment?.status === "paid" ? " · Paid" : ""}
          </p>
          <div className="sj-order-address">
            <h3>Delivering to</h3>
            <p>
              {checkout.contact.fullName}
              <br />
              {address.line1}
              <br />
              {address.area}, {address.city}
              {address.notes ? (
                <>
                  <br />
                  <em>{address.notes}</em>
                </>
              ) : null}
            </p>
            {address.location ? (
              <a
                className="sj-text-link"
                href={`https://www.google.com/maps?q=${address.location.lat},${address.location.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                View pin on map
              </a>
            ) : null}
          </div>
          <Link className="sj-btn sj-btn-solid sj-cart-checkout" href="/shops">
            Continue shopping <Arrow />
          </Link>
        </aside>
      </div>
    </OrderShell>
  );
}

function OrderNumber({
  id,
  shortId,
  placedAt,
}: {
  id: string;
  shortId?: string;
  placedAt: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const short = shortId ?? checkoutShortId(id);

  async function copy() {
    const ok = await copyText(id);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="sj-order-ref">
      <p>
        Order number
        {placedAt ? <> · {placedAt} (PKT)</> : null}
      </p>
      <div className="sj-order-id">
        <code>{id}</code>
        <button type="button" className="ghost-button" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="sj-order-short">
        Short number: <strong>#{short}</strong> — you can use either to track this order.
      </p>
    </div>
  );
}
