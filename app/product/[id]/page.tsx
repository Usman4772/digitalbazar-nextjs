"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import LiveProductCard from "../../components/live-product-card";
import { startNavProgress } from "../../components/nav-progress";
import SaleCountdown from "../../components/sale-countdown";
import { PageLoader } from "../../components/spinner";
import { Arrow, Symbol } from "../../components/store";
import QtyStepper from "../../components/qty-stepper";
import { lineCap, useCart } from "../../lib/cart";
import { useFavorites } from "../../lib/favorites";
import {
  ownsBusiness,
  subscribePartnerSession,
} from "../../lib/partner-api";
import {
  fetchProductDetail,
  money,
  recordProductClick,
  type PublicColorVariant,
  type PublicProductDetail,
} from "../../lib/public-api";
import { optionText } from "../../lib/option-display";
import { isNoOptionValue } from "../../lib/option-schemes";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; product: PublicProductDetail };

export default function ProductPage() {
  const params = useParams<{ id: string }>();
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductLoader key={params.id} id={params.id} />
    </Suspense>
  );
}

function ProductSkeleton() {
  return (
    <main id="main" className="sj-pd-page">
      <PageLoader label="Loading product…" />
    </main>
  );
}

function ProductLoader({ id }: { id: string }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    fetchProductDetail(id)
      .then((product) => {
        if (!active) return;
        setState({ status: "ready", product });
        void recordProductClick(id);
      })
      .catch((err: unknown) =>
        active &&
        setState({
          status: "error",
          message: err instanceof Error ? err.message : "Product not found",
        }),
      );
    return () => {
      active = false;
    };
  }, [id]);

  if (state.status === "loading") return <ProductSkeleton />;
  if (state.status === "error") {
    return (
      <main id="main" className="sj-pd-page">
        <div className="sj-container sj-pd-status">
          <h1>Product unavailable</h1>
          <p>{state.message}</p>
          <Link className="sj-btn sj-btn-solid" href="/shops">
            Browse shops <Arrow />
          </Link>
        </div>
      </main>
    );
  }
  return <ProductView product={state.product} />;
}

function firstAvailableColor(product: PublicProductDetail) {
  return product.colorVariants.find((v) => v.inStock) ?? product.colorVariants[0];
}

const THUMB_LIMIT = 4;

function PdIcon({ name }: { name: "truck" | "clock" | "cash" | "pin" | "share" | "store" | "return" }) {
  const paths = {
    truck: <><path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></>,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
    cash: <><rect x="3" y="6.5" width="18" height="11" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6.5 9.5v.01M17.5 14.5v.01" /></>,
    pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
    share: <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4" /></>,
    store: <><path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 11.5V20h13v-8.5" /></>,
    return: <><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></>,
  } as const;
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function ProductView({ product }: { product: PublicProductDetail }) {
  const search = useSearchParams();
  const router = useRouter();
  const cart = useCart();
  const favorites = useFavorites();
  const isOwnProduct = useSyncExternalStore(
    subscribePartnerSession,
    () => ownsBusiness(product.business.id),
    () => false,
  );
  const hasColors = product.colorVariants.some((v) => v.color);
  const [colorId, setColorId] = useState(() => firstAvailableColor(product)?.id ?? "");
  const color: PublicColorVariant | undefined =
    product.colorVariants.find((v) => v.id === colorId) ?? product.colorVariants[0];
  // Products without options (tech, bags, …) keep one "Standard" row per color:
  // no picker, the row is selected automatically.
  const hasOptions = product.colorVariants.some((v) => v.sizes.some((s) => !isNoOptionValue(s.size)));
  const optionLabel = product.optionLabel || "Size";
  const optionNoun = optionLabel.toLowerCase();
  const singleSize = color && color.sizes.length === 1 && color.sizes[0].inStock;
  const [sizeId, setSizeId] = useState<string | null>(singleSize ? color.sizes[0].id : null);
  const [imageIndex, setImageIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [hint, setHint] = useState(
    search.get("choose") === "1" && hasOptions ? `Choose a ${optionNoun} to add this to your cart.` : "",
  );
  const [nudge, setNudge] = useState(0);
  const [notice, setNotice] = useState("");
  const [saleEnded, setSaleEnded] = useState(false);
  const optionsRef = useRef<HTMLDivElement | null>(null);

  const size = (hasOptions ? color?.sizes.find((s) => s.id === sizeId) : color?.sizes[0]) ?? null;
  const images = color?.images.length ? color.images : product.images;
  const activeImage = images[Math.min(imageIndex, images.length - 1)];
  const stock = size?.stock ?? 0;
  const maxQty = lineCap(stock);
  const inCart = size ? cart.hasVariant(product.id, size.id) : false;
  const cartLine = size
    ? cart.lines.find((l) => l.productId === product.id && l.variantId === size.id)
    : undefined;
  const discountPct =
    !saleEnded && color && color.sellingPrice < color.price && color.price > 0
      ? Math.round(((color.price - color.sellingPrice) / color.price) * 100)
      : 0;
  const unitPrice = discountPct > 0 && color ? color.sellingPrice : color?.price ?? product.sellingPrice;
  const deliveryFee = product.business.deliveryFee ?? 0;
  const hearted = favorites.has(product.id);
  // "Sold out" only when the product, selected color, or selected size
  // truly has no stock — not when the customer still needs to pick a size.
  const soldOut = !product.inStock || Boolean(color && !color.inStock) || Boolean(size && stock <= 0);
  const needsSize = !size && !soldOut;
  const qtyChanged = inCart && qty !== (cartLine?.qty ?? qty);
  const colorStock = color ? color.sizes.reduce((sum, s) => sum + Math.max(0, s.stock), 0) : 0;
  const stockLabel = soldOut
    ? "Sold out"
    : size
      ? stock <= 5
        ? `Only ${stock} left`
        : "In stock"
      : colorStock > 0 && colorStock <= 5
        ? `Only ${colorStock} left`
        : "In stock";

  const otherLinesOfProduct = useMemo(
    () => cart.lines.filter((l) => l.productId === product.id && l.variantId !== sizeId),
    [cart.lines, product.id, sizeId],
  );

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 2400);
    return () => window.clearTimeout(t);
  }, [notice]);

  function chooseColor(next: PublicColorVariant) {
    setColorId(next.id);
    setImageIndex(0);
    setHint("");
    // keep the same size label when the new color has it in stock
    const sameLabel = size ? next.sizes.find((s) => s.size === size.size && s.inStock) : undefined;
    const only = next.sizes.length === 1 && next.sizes[0].inStock ? next.sizes[0] : undefined;
    const nextSize = sameLabel ?? only;
    setSizeId(nextSize?.id ?? null);
    const already = nextSize
      ? cart.lines.find((l) => l.productId === product.id && l.variantId === nextSize.id)
      : undefined;
    setQty(already?.qty ?? 1);
  }

  /** Shows why the action can't run yet, and brings the size picker into view. */
  function requireOptions(message: string) {
    setHint(message);
    setNudge((n) => n + 1);
    optionsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /** Returns true when the selected variant is (now) in the cart. */
  function putInCart(): boolean {
    if (!color) return false;
    if (isOwnProduct) {
      setHint("You can’t buy products from your own shop.");
      return false;
    }
    if (soldOut) return false;
    if (hasColors && !color.color) {
      requireOptions("Choose a color first.");
      return false;
    }
    if (!size) {
      requireOptions(`Choose a ${optionNoun} first.`);
      return false;
    }
    cart.put({
      productId: product.id,
      variantId: size.id,
      colorVariantId: color.id,
      qty: Math.max(1, Math.min(qty, maxQty)),
      name: product.name,
      image: color.images[0] ?? product.images[0] ?? null,
      color: color.color,
      hex: color.hex,
      size: size.size,
      optionLabel: hasOptions ? optionLabel : null,
      unitPrice: color.sellingPrice,
      listPrice: color.price,
      maxQty: size.stock,
      business: {
        id: product.business.id,
        name: product.business.name,
        slug: product.business.slug,
      },
    });
    setHint("");
    return true;
  }

  function onAddToCart() {
    if (inCart && !qtyChanged) {
      startNavProgress();
      router.push("/cart");
      return;
    }
    const wasInCart = inCart;
    if (putInCart()) setNotice(wasInCart ? "Cart updated" : "Added to your cart");
  }

  function onBuyNow() {
    if (inCart && !qtyChanged) {
      startNavProgress();
      router.push("/checkout");
      return;
    }
    if (putInCart()) {
      startNavProgress();
      router.push("/checkout");
    }
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNotice("Link copied");
    } catch {
      // dismissed
    }
  }

  const visibleThumbs = images.slice(0, THUMB_LIMIT);
  const hiddenThumbs = images.length - visibleThumbs.length;
  const primaryLabel = soldOut
    ? "Sold out"
    : inCart && !qtyChanged
      ? "Go to cart"
      : inCart
        ? "Update cart"
        : "Add to cart";

  return (
    <main id="main" className="pdx-page">
      <div className="sj-container">
        <nav className="sj-crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/shop/${product.business.slug}`}>{product.business.name}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>

        <section className="pdx">
          <div className="pdx-gallery">
            {images.length > 1 ? (
              <div className="pdx-rail" role="tablist" aria-label="Product images">
                {visibleThumbs.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    role="tab"
                    aria-selected={i === imageIndex}
                    aria-label={`Image ${i + 1} of ${images.length}`}
                    className={i === imageIndex ? "is-active" : undefined}
                    onClick={() => setImageIndex(i)}
                  >
                    <Image src={src} alt="" width={120} height={150} sizes="64px" />
                  </button>
                ))}
                {hiddenThumbs > 0 ? (
                  <button
                    type="button"
                    className={`pdx-rail-more${imageIndex >= THUMB_LIMIT ? " is-active" : ""}`}
                    aria-label={`Show more images (${hiddenThumbs} more)`}
                    onClick={() => setImageIndex((i) => (i < THUMB_LIMIT ? THUMB_LIMIT : (i + 1) % images.length))}
                  >
                    +{hiddenThumbs}
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="pdx-main">
              {activeImage ? (
                <Image
                  key={activeImage}
                  src={activeImage}
                  alt={`${product.name}${color?.color ? ` in ${color.color}` : ""}`}
                  width={1000}
                  height={1250}
                  sizes="(max-width: 900px) 100vw, 55vw"
                  priority
                />
              ) : (
                <span className="sj-pcard-noimg">{product.name}</span>
              )}
              <div className="pdx-float">
                <button
                  type="button"
                  className={`pdx-round${hearted ? " is-active" : ""}`}
                  aria-label={hearted ? "Remove from favorites" : "Save to favorites"}
                  aria-pressed={hearted}
                  onClick={() => favorites.toggle(product)}
                >
                  <Symbol name="heart" />
                </button>
                <button type="button" className="pdx-round" aria-label="Share product" onClick={() => void share()}>
                  <PdIcon name="share" />
                </button>
              </div>
              {discountPct > 0 ? <span className="sj-badge-sale pdx-sale">−{discountPct}%</span> : null}
              {images.length > 1 ? (
                <span className="pdx-count" aria-hidden="true">{Math.min(imageIndex, images.length - 1) + 1}/{images.length}</span>
              ) : null}
            </div>
          </div>

          <div className="pdx-info">
            <div className="pdx-store">
              <Link className="pdx-store-link" href={`/shop/${product.business.slug}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={product.business.logoUrl} alt="" width={22} height={22} />
                <span>{product.business.name}</span>
              </Link>
              <Link className="pdx-visit" href={`/shop/${product.business.slug}`}>
                Visit the store
              </Link>
            </div>

            <h1 className="pdx-title">{product.name}</h1>
            {color?.color || product.business.city ? (
              <p className="pdx-subtitle">
                {color?.color ? <>{color.color}</> : null}
                {color?.color && size && optionText(size.size, optionLabel) ? <> · {optionText(size.size, optionLabel)}</> : null}
                {color?.color ? " · " : ""}from {product.business.city}
              </p>
            ) : null}

            <div className="pdx-cards">
              <div className="pdx-card">
                <PdIcon name="truck" />
                <span>Delivery</span>
                <strong>{deliveryFee > 0 ? money(deliveryFee) : "Free"}</strong>
              </div>
              <div className="pdx-card">
                <PdIcon name="clock" />
                <span>Arrives</span>
                <strong>{product.business.estimatedDelivery || `From ${product.business.city}`}</strong>
              </div>
              <div className="pdx-card">
                <PdIcon name={product.business.returnPolicy ? "return" : "cash"} />
                <span>{product.business.returnPolicy ? "Returns" : "Payment"}</span>
                <strong>{product.business.returnPolicy ? "See policy" : "Cash on delivery"}</strong>
              </div>
            </div>

            <div className="pdx-ship">
              <PdIcon name="pin" />
              <span>
                Ships from <b>{product.business.city}</b> · Cash on delivery
              </span>
            </div>

            <div className="pdx-price-block">
              <p className="pdx-price">
                {discountPct > 0 ? <span className="pdx-off">−{discountPct}%</span> : null}
                <strong>{money(unitPrice)}</strong>
              </p>
              {discountPct > 0 && color ? (
                <p className="pdx-was">
                  Was <s>{money(color.price)}</s> · you save {money(color.price - color.sellingPrice)}
                </p>
              ) : null}
              {discountPct > 0 && color?.discountEndsAt ? (
                <div className="pdx-countdown">
                  <SaleCountdown endsAt={color.discountEndsAt} onEnded={() => setSaleEnded(true)} />
                </div>
              ) : null}
              <p className={`pdx-stock${soldOut ? " is-out" : stockLabel.startsWith("Only") ? " is-low" : ""}`}>{stockLabel}</p>
            </div>

            <div ref={optionsRef} key={nudge} className={`pdx-options${nudge > 0 && hint ? " is-nudged" : ""}`}>
              {hasColors ? (
                <div className="sj-pd-option">
                  <p className="sj-pd-label">
                    Color: <strong>{color?.color}</strong>
                  </p>
                  <div className="sj-pd-swatches" role="radiogroup" aria-label="Color">
                    {product.colorVariants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        role="radio"
                        aria-checked={v.id === color?.id}
                        aria-label={`${v.color}${v.inStock ? "" : " (sold out)"}`}
                        title={`${v.color}${v.inStock ? "" : " — sold out"}`}
                        className={`${v.id === color?.id ? "is-active" : ""}${v.inStock ? "" : " is-out"}`}
                        onClick={() => chooseColor(v)}
                      >
                        <i style={{ background: v.hex ?? "#ccc" }} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {color && hasOptions ? (
                <div className="sj-pd-option">
                  <p className="sj-pd-label">
                    {optionLabel}{size ? <>: <strong>{size.size}</strong></> : null}
                  </p>
                  <div className="sj-pd-sizes" role="radiogroup" aria-label={optionLabel}>
                    {color.sizes.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        role="radio"
                        aria-checked={s.id === sizeId}
                        disabled={!s.inStock}
                        title={s.inStock ? undefined : `${s.size} is sold out`}
                        aria-label={s.inStock ? undefined : `${s.size}, sold out`}
                        className={s.id === sizeId ? "is-active" : undefined}
                        onClick={() => {
                          setSizeId(s.id);
                          const already = cart.lines.find((l) => l.productId === product.id && l.variantId === s.id);
                          setQty(already ? already.qty : Math.min(qty, Math.max(1, lineCap(s.stock))));
                          setHint("");
                        }}
                      >
                        {s.size}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {isOwnProduct ? (
                <p className="sj-pd-hint" role="status">
                  You can’t purchase items from your own shop. Manage this listing in inventory.
                </p>
              ) : hint ? (
                <p className="sj-pd-hint" role="alert">{hint}</p>
              ) : null}
            </div>

            <div className="pdx-qty-row">
              <span className="sj-pd-label">Quantity</span>
              <QtyStepper
                value={qty}
                max={size ? maxQty : 50}
                stock={size ? stock : undefined}
                disabled={isOwnProduct || soldOut || !size}
                ariaLabel="Quantity"
                onChange={(next) => {
                  setQty(next);
                  if (inCart && size) cart.setQty(product.id, size.id, next);
                }}
              />
              {inCart && size ? (
                <button type="button" className="pdx-remove" onClick={() => cart.remove(product.id, size.id)}>
                  Remove from cart
                </button>
              ) : null}
            </div>

            {/* Inline on desktop; fixed to the bottom of the screen on mobile. */}
            <div className="pdx-actions" role="group" aria-label="Buy this product">
              {isOwnProduct ? (
                <Link className="pdx-btn is-ghost" href="/partner/inventory">
                  This is your product
                </Link>
              ) : (
                <>
                  <div className="pdx-actions-price" aria-hidden="true">
                    <strong>{money(unitPrice * Math.max(1, qty))}</strong>
                    <small>{qty > 1 ? `${qty} × ${money(unitPrice)}` : needsSize ? `Pick a ${optionNoun}` : stockLabel}</small>
                  </div>
                  <button
                    type="button"
                    className={`pdx-btn is-cart${inCart && !qtyChanged ? " is-in-cart" : ""}`}
                    onClick={onAddToCart}
                    disabled={soldOut}
                    aria-disabled={soldOut || needsSize}
                  >
                    {primaryLabel}
                  </button>
                  <button
                    type="button"
                    className="pdx-btn is-buy"
                    onClick={onBuyNow}
                    disabled={soldOut}
                    aria-disabled={soldOut || needsSize}
                  >
                    Buy now
                  </button>
                </>
              )}
            </div>

            {cart.hasProduct(product.id) ? (
              <Link className="sj-text-link sj-pd-gocart" href="/cart">
                View cart{otherLinesOfProduct.length ? ` (also ${otherLinesOfProduct.map((l) => [l.color, l.size].filter(Boolean).join(" / ")).join(", ")})` : ""} <Arrow />
              </Link>
            ) : null}

            {product.description?.trim() ? (
              <div className="pdx-section">
                <h2>About this item</h2>
                <p>{product.description}</p>
              </div>
            ) : null}

            {product.business.returnPolicy ? (
              <div className="pdx-section">
                <h2>Returns</h2>
                <p>{product.business.returnPolicy}</p>
              </div>
            ) : null}

            <Link className="pdx-seller" href={`/shop/${product.business.slug}`}>
              <span className="sj-biz-logo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={product.business.logoUrl} alt="" />
              </span>
              <span className="pdx-seller-copy">
                <small>Sold by</small>
                <strong>{product.business.name}</strong>
                <em>
                  {product.business.city} · {deliveryFee > 0 ? `${money(deliveryFee)} delivery` : "Free delivery"}
                  {product.business.estimatedDelivery ? ` · ${product.business.estimatedDelivery}` : ""}
                </em>
              </span>
              <span className="pdx-seller-go" aria-hidden="true"><PdIcon name="store" /></span>
            </Link>
          </div>
        </section>

        {product.related.length > 0 ? (
          <section className="sj-pd-related" aria-labelledby="related-title">
            <div className="sj-section-head">
              <div>
                <p className="sj-eyebrow"><i aria-hidden="true" />MORE FROM THIS BUSINESS</p>
                <h2 id="related-title">You may also like</h2>
              </div>
              <Link className="sj-text-link" href={`/shop/${product.business.slug}`}>
                See all <Arrow />
              </Link>
            </div>
            <div className="sj-product-grid sj-product-row">
              {product.related.map((item, index) => (
                <LiveProductCard key={item.id} product={item} index={index} showBusiness={false} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className={`toast pdx-toast ${notice ? "shown" : ""}`} role="status">
        <span>{notice}</span>
        {notice ? (
          <Link href="/cart" className="pdx-toast-link">View cart</Link>
        ) : null}
      </div>
    </main>
  );
}
