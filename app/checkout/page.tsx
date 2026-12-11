"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState, useSyncExternalStore } from "react";
import { Arrow } from "../components/store";
import { useCart, type CartLine } from "../lib/cart";
import {
  CheckoutConflictError,
  placeCheckout,
  readSavedCustomer,
  rememberOrder,
  saveCustomer,
  type ShortItem,
} from "../lib/order-api";
import { PAKISTAN_CITIES } from "../lib/pakistan-cities";
import { normalizePakistaniPhone, PAKISTANI_PHONE_HINT } from "../lib/phone";
import { money } from "../lib/public-api";
import { lineProblem, useValidatedCart } from "../lib/use-validated-cart";
import { PageLoader, Spinner } from "../components/spinner";
import { optionText } from "../lib/option-display";

const LocationPicker = dynamic(() => import("../components/business-location-picker"), {
  ssr: false,
  loading: () => <div className="location-picker-fallback"><PageLoader variant="inline" label="Loading map…" /></div>,
});

const noopSubscribe = () => () => {};

function newIdempotencyKey() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function CheckoutPage() {
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const cart = useCart();
  const [placedId, setPlacedId] = useState<string | null>(null);

  if (!hydrated || placedId) {
    return (
      <main id="main" className="sj-cart-page">
        <div className="sj-container sj-cart-empty">
          <PageLoader variant="block" label={placedId ? "Order placed — opening your confirmation…" : "Loading checkout…"} />
        </div>
      </main>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <main id="main" className="sj-cart-page">
        <div className="sj-container sj-cart-empty">
          <p className="sj-eyebrow"><i aria-hidden="true" />CHECKOUT</p>
          <h1>Your cart is empty</h1>
          <p>Add something to your cart before checking out.</p>
          <Link className="sj-btn sj-btn-solid" href="/shops">
            Browse shops <Arrow />
          </Link>
        </div>
      </main>
    );
  }

  return <CheckoutForm lines={cart.lines} onPlaced={setPlacedId} />;
}

type Group = { id: string; name: string; slug: string; lines: CartLine[] };

function groupByBusiness(lines: CartLine[]): Group[] {
  const map = new Map<string, Group>();
  for (const line of lines) {
    const g = map.get(line.business.id) ?? { ...line.business, lines: [] };
    g.lines.push(line);
    map.set(line.business.id, g);
  }
  return [...map.values()];
}

function CheckoutForm({
  lines,
  onPlaced,
}: {
  lines: CartLine[];
  onPlaced: (id: string) => void;
}) {
  const router = useRouter();
  const cart = useCart();
  const { data, validating, error: validateError, lineStatus } = useValidatedCart(lines);

  // Mounted only on the client (after hydration), so reading storage here is safe.
  const [saved] = useState(() => readSavedCustomer());
  const [fullName, setFullName] = useState(saved?.fullName ?? "");
  const [phone, setPhone] = useState(saved?.phone ?? "");
  const [email, setEmail] = useState(saved?.email ?? "");
  const [line1, setLine1] = useState(saved?.line1 ?? "");
  const [area, setArea] = useState(saved?.area ?? "");
  const [city, setCity] = useState(saved?.city ?? "");
  const [notes, setNotes] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [remember, setRemember] = useState(true);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shortItems, setShortItems] = useState<ShortItem[]>([]);

  const groups = groupByBusiness(lines);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const phoneOk = normalizePakistaniPhone(phone) !== null;
  const cartOk = Boolean(data?.ok) && !validating;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const normalizedPhone = normalizePakistaniPhone(phone);
    if (!normalizedPhone) {
      setError(PAKISTANI_PHONE_HINT);
      return;
    }
    if (!cartOk) {
      setError("Some items in your cart need attention before you can place the order.");
      return;
    }
    setSubmitting(true);
    try {
      const checkout = await placeCheckout({
        contact: {
          fullName: fullName.trim(),
          phone: normalizedPhone,
          ...(email.trim() ? { email: email.trim() } : {}),
        },
        shippingAddress: {
          line1: line1.trim(),
          area: area.trim(),
          city: city.trim(),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          ...(lat != null && lng != null ? { location: { lat, lng } } : {}),
        },
        items: lines.map((l) => ({ productId: l.productId, variantId: l.variantId, qty: l.qty })),
        idempotencyKey,
      });
      rememberOrder({ id: checkout.id, phone: normalizedPhone, total: checkout.total, at: Date.now() });
      if (remember) {
        saveCustomer({
          fullName: fullName.trim(),
          phone: normalizedPhone,
          email: email.trim() || undefined,
          line1: line1.trim(),
          area: area.trim(),
          city: city.trim(),
        });
      }
      onPlaced(checkout.id);
      router.push(`/order/${checkout.id}`);
      cart.clear();
    } catch (err) {
      if (err instanceof CheckoutConflictError) {
        // Bring the cart in line with what is actually left.
        for (const item of err.shortItems) {
          cart.setQty(item.productId, item.variantId, item.available);
        }
        setShortItems(err.shortItems);
        setError(
          "Some items sold out while you were checking out. We updated your cart — please review and place the order again.",
        );
      } else {
        setError(err instanceof Error ? err.message : "Could not place your order. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main id="main" className="sj-cart-page sj-checkout-page">
      <div className="sj-container">
        <header className="sj-cart-head">
          <p className="sj-eyebrow"><i aria-hidden="true" />CHECKOUT</p>
          <h1>Delivery details</h1>
          <p className="sj-cart-note">
            No account needed. Pay with cash when your order arrives.
            {groups.length > 1
              ? ` Your order comes from ${groups.length} businesses, so it will arrive in ${groups.length} deliveries.`
              : ""}
          </p>
        </header>

        <form className="sj-cart-layout" onSubmit={onSubmit} noValidate={false}>
          <div className="sj-checkout-main">
            <section className="sj-checkout-card" aria-labelledby="co-contact">
              <h2 id="co-contact">Contact</h2>
              <div className="sj-checkout-grid">
                <label className="sj-field">
                  <span>Full name</span>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={80}
                  />
                </label>
                <label className="sj-field">
                  <span>Mobile number</span>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="03001234567"
                    required
                    aria-invalid={phone.length > 0 && !phoneOk}
                  />
                  <small>
                    {phone.length > 0 && !phoneOk
                      ? PAKISTANI_PHONE_HINT
                      : "The business will call this number to confirm your order."}
                  </small>
                </label>
                <label className="sj-field sj-field-wide">
                  <span>Email <em>(optional)</em></span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    maxLength={120}
                  />
                </label>
              </div>
            </section>

            <section className="sj-checkout-card" aria-labelledby="co-address">
              <h2 id="co-address">Delivery address</h2>
              <div className="sj-checkout-grid">
                <label className="sj-field sj-field-wide">
                  <span>House / street address</span>
                  <input
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    autoComplete="street-address"
                    placeholder="House no., street, block"
                    required
                    minLength={5}
                    maxLength={200}
                  />
                </label>
                <label className="sj-field">
                  <span>Area</span>
                  <input
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g. Civil Lines"
                    required
                    minLength={2}
                    maxLength={80}
                  />
                </label>
                <label className="sj-field">
                  <span>City</span>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    list="co-cities"
                    autoComplete="address-level2"
                    required
                    minLength={2}
                    maxLength={60}
                  />
                  <datalist id="co-cities">
                    {PAKISTAN_CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>
                <label className="sj-field sj-field-wide">
                  <span>Delivery notes <em>(optional)</em></span>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    maxLength={300}
                    placeholder="Landmark, best time to call, gate color…"
                  />
                </label>
              </div>

              <label className="sj-checkout-check">
                <input type="checkbox" checked={showMap} onChange={(e) => setShowMap(e.target.checked)} />
                Add a map pin for the rider <em>(optional)</em>
              </label>
              {showMap ? (
                <LocationPicker
                  city={city}
                  address={line1}
                  lat={lat}
                  lng={lng}
                  heading="Delivery location"
                  hint="Search, use your location, or tap the map to drop a pin where the rider should come."
                  emptyPinHint="No pin yet — optional, but it helps the rider find you."
                  showAddressField={false}
                  onAddressChange={(next) => {
                    // Only fill the address from the pin when the customer hasn't typed one.
                    setLine1((current) => (current.trim() ? current : next));
                  }}
                  onLocationChange={(coords) => {
                    setLat(coords?.lat ?? null);
                    setLng(coords?.lng ?? null);
                  }}
                />
              ) : null}

              <label className="sj-checkout-check">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                Remember my details on this device
              </label>
            </section>

            <section className="sj-checkout-card" aria-labelledby="co-payment">
              <h2 id="co-payment">Payment</h2>
              <div className="sj-checkout-pay">
                <strong>Cash on delivery</strong>
                <span>Pay each business when its delivery arrives.</span>
              </div>
            </section>
          </div>

          <aside className="sj-cart-summary" aria-label="Order summary">
            <h2>Your order</h2>
            <div className="sj-checkout-groups">
              {groups.map((group) => {
                const summary = data?.businesses.find((b) => b.id === group.id);
                return (
                  <div key={group.id} className="sj-checkout-group">
                    <p className="sj-checkout-group-head">
                      <strong>{group.name}</strong>
                      <span>
                        {summary
                          ? summary.deliveryFee > 0
                            ? `${money(summary.deliveryFee)} delivery`
                            : "Free delivery"
                          : "…"}
                      </span>
                    </p>
                    <ul>
                      {group.lines.map((line) => {
                        const problem = lineProblem(lineStatus(line));
                        return (
                          <li key={line.variantId} className={problem ? "has-problem" : undefined}>
                            <span className="sj-checkout-thumb">
                              {line.image ? (
                                <Image src={line.image} alt="" width={96} height={120} sizes="48px" />
                              ) : null}
                              <b>{line.qty}</b>
                            </span>
                            <span className="sj-checkout-line">
                              <span>{line.name}</span>
                              <small>
                                {[line.color, optionText(line.size, line.optionLabel)].filter(Boolean).join(" · ")}
                              </small>
                              {problem ? <small className="sj-cart-problem">{problem}</small> : null}
                            </span>
                            <strong>{money(line.unitPrice * line.qty)}</strong>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
            <dl>
              <div><dt>Items ({count})</dt><dd>{data ? money(data.subtotal) : "…"}</dd></div>
              <div>
                <dt>Delivery{groups.length > 1 ? ` (${groups.length} businesses)` : ""}</dt>
                <dd>{data ? (data.deliveryTotal > 0 ? money(data.deliveryTotal) : "Free") : "…"}</dd>
              </div>
              <div className="sj-cart-total"><dt>Total</dt><dd>{data ? money(data.total) : "…"}</dd></div>
            </dl>

            {shortItems.length ? (
              <div className="sj-checkout-alert" role="alert">
                <strong>Updated because of stock:</strong>
                <ul>
                  {shortItems.map((item) => (
                    <li key={item.variantId}>
                      {item.name ?? "An item"}
                      {item.color ? ` (${item.color}` : " ("}
                      {optionText(item.size) ? `${item.color ? ", " : ""}${item.size})` : ")"}:{" "}
                      {item.available > 0 ? `only ${item.available} left` : "sold out, removed"}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {error ? <p className="sj-cart-problem" role="alert">{error}</p> : null}
            {validateError ? <p className="sj-cart-problem">{validateError}</p> : null}
            {data && !data.ok ? (
              <p className="sj-cart-problem">
                Some items need attention. <Link href="/cart">Review your cart</Link>
              </p>
            ) : null}

            <button
              type="submit"
              className="sj-btn sj-btn-solid sj-cart-checkout"
              disabled={submitting || !cartOk}
            >
              {submitting
                ? <><Spinner size="sm" className="is-light" /> Placing order…</>
                : validating
                  ? "Checking prices & stock…"
                  : data
                    ? `Place order · ${money(data.total)}`
                    : "Place order"}
            </button>
            <p className="sj-cart-cod">You pay cash on delivery. No card needed.</p>
            <Link className="sj-text-link" href="/cart">Back to cart</Link>
          </aside>
        </form>
      </div>
    </main>
  );
}
