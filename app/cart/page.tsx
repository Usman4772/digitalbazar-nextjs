"use client";

import Image from "next/image";
import Link from "next/link";
import { Arrow } from "../components/store";
import QtyStepper from "../components/qty-stepper";
import { lineCap, useCart, type CartLine } from "../lib/cart";
import { money } from "../lib/public-api";
import { lineProblem, useValidatedCart } from "../lib/use-validated-cart";
import { optionText } from "../lib/option-display";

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

export default function CartPage() {
  const cart = useCart();
  const { data, validating, error, lineStatus } = useValidatedCart(cart.lines);
  const groups = groupByBusiness(cart.lines);
  const localSubtotal = cart.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const canCheckout = Boolean(data?.ok) && !validating && cart.lines.length > 0;

  if (cart.lines.length === 0) {
    return (
      <main id="main" className="sj-cart-page">
        <div className="sj-container sj-cart-empty">
          <p className="sj-eyebrow"><i aria-hidden="true" />YOUR CART</p>
          <h1>Your cart is empty</h1>
          <p>Find something you love from local businesses across Pakistan.</p>
          <Link className="sj-btn sj-btn-solid" href="/shops">
            Browse shops <Arrow />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="sj-cart-page">
      <div className="sj-container">
        <header className="sj-cart-head">
          <p className="sj-eyebrow"><i aria-hidden="true" />YOUR CART</p>
          <h1>
            Cart <span>({cart.lineCount} {cart.lineCount === 1 ? "item" : "items"})</span>
          </h1>
          {groups.length > 1 ? (
            <p className="sj-cart-note">
              Your cart has items from {groups.length} businesses. Each business
              delivers its own order and charges its own delivery fee.
            </p>
          ) : null}
        </header>

        <div className="sj-cart-layout">
          <div className="sj-cart-groups">
            {groups.map((group) => {
              const summary = data?.businesses.find((b) => b.id === group.id);
              const groupSubtotal = group.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
              return (
                <section key={group.id} className="sj-cart-group" aria-label={`Items from ${group.name}`}>
                  <header>
                    <Link href={`/shop/${group.slug}`} className="sj-cart-biz">
                      {summary?.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={summary.logoUrl} alt="" width={28} height={28} />
                      ) : null}
                      {group.name}
                    </Link>
                    <span className="sj-cart-fee">
                      {summary
                        ? summary.deliveryFee > 0
                          ? `${money(summary.deliveryFee)} delivery`
                          : "Free delivery"
                        : "Delivery calculated…"}
                    </span>
                  </header>
                  <ul>
                    {group.lines.map((line) => {
                      const status = lineStatus(line);
                      const problem = lineProblem(status);
                      const cap = Math.max(1, lineCap(line.maxQty));
                      return (
                        <li key={line.variantId} className={`sj-cart-line${problem ? " has-problem" : ""}`}>
                          <Link href={`/product/${line.productId}`} className="sj-cart-thumb">
                            {line.image ? (
                              <Image src={line.image} alt="" width={160} height={200} sizes="88px" />
                            ) : null}
                          </Link>
                          <div className="sj-cart-line-info">
                            <Link href={`/product/${line.productId}`} className="sj-cart-name">{line.name}</Link>
                            <p className="sj-cart-variant">
                              {line.color ? (
                                <>
                                  <i style={{ background: line.hex ?? "#ccc" }} aria-hidden="true" />
                                  {line.color}
                                  {optionText(line.size, line.optionLabel) ? " · " : ""}
                                </>
                              ) : null}
                              {optionText(line.size, line.optionLabel)}
                            </p>
                            <p className="sj-cart-unit">
                              {money(line.unitPrice)}
                              {line.listPrice > line.unitPrice ? <s>{money(line.listPrice)}</s> : null}
                            </p>
                            {problem ? <p className="sj-cart-problem">{problem}</p> : null}
                          </div>
                          <div className="sj-cart-line-actions">
                            <QtyStepper
                              size="sm"
                              value={line.qty}
                              max={cap}
                              stock={cap}
                              ariaLabel={`Quantity of ${line.name}`}
                              onChange={(next) => cart.setQty(line.productId, line.variantId, next)}
                            />
                            <strong>{money(line.unitPrice * line.qty)}</strong>
                            <button type="button" className="sj-cart-remove" onClick={() => cart.remove(line.productId, line.variantId)}>
                              Remove
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <footer>
                    <span>Subtotal</span>
                    <strong>{money(summary?.subtotal ?? groupSubtotal)}</strong>
                  </footer>
                </section>
              );
            })}
          </div>

          <aside className="sj-cart-summary" aria-label="Order summary">
            <h2>Order summary</h2>
            <dl>
              <div><dt>Items ({cart.quantity})</dt><dd>{money(data?.subtotal ?? localSubtotal)}</dd></div>
              <div>
                <dt>Delivery{groups.length > 1 ? ` (${groups.length} businesses)` : ""}</dt>
                <dd>{data ? (data.deliveryTotal > 0 ? money(data.deliveryTotal) : "Free") : "…"}</dd>
              </div>
              <div className="sj-cart-total"><dt>Total</dt><dd>{data ? money(data.total) : "…"}</dd></div>
            </dl>
            {error ? <p className="sj-cart-problem">{error}</p> : null}
            {data && !data.ok ? (
              <p className="sj-cart-problem">Fix the highlighted items to continue.</p>
            ) : null}
            {canCheckout ? (
              <Link className="sj-btn sj-btn-solid sj-cart-checkout" href="/checkout">
                Checkout <Arrow />
              </Link>
            ) : (
              <button type="button" className="sj-btn sj-btn-solid sj-cart-checkout" disabled>
                {validating ? "Checking prices & stock…" : "Checkout"}
              </button>
            )}
            <p className="sj-cart-cod">Pay with cash on delivery.</p>
            <Link className="sj-text-link" href="/shops">Continue shopping</Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
