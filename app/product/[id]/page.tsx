"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import LiveProductCard from "../../components/live-product-card";
import SaleCountdown from "../../components/sale-countdown";
import { Arrow } from "../../components/store";
import QtyStepper from "../../components/qty-stepper";
import { lineCap, useCart } from "../../lib/cart";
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
      <div className="sj-container sj-pd-status">Loading product…</div>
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

function ProductView({ product }: { product: PublicProductDetail }) {
  const search = useSearchParams();
  const cart = useCart();
  const isOwnProduct = useSyncExternalStore(
    subscribePartnerSession,
    () => ownsBusiness(product.business.id),
    () => false,
  );
  const hasColors = product.colorVariants.some((v) => v.color);
  const [colorId, setColorId] = useState(() => firstAvailableColor(product)?.id ?? "");
  const color: PublicColorVariant | undefined =
    product.colorVariants.find((v) => v.id === colorId) ?? product.colorVariants[0];
  const singleSize = color && color.sizes.length === 1 && color.sizes[0].inStock;
  const [sizeId, setSizeId] = useState<string | null>(singleSize ? color.sizes[0].id : null);
  const [imageIndex, setImageIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [hint, setHint] = useState(search.get("choose") === "1" ? "Choose a size to add this to your cart." : "");

  const size = color?.sizes.find((s) => s.id === sizeId) ?? null;
  const images = color?.images.length ? color.images : product.images;
  const activeImage = images[Math.min(imageIndex, images.length - 1)];
  const stock = size?.stock ?? 0;
  const maxQty = lineCap(stock);
  const inCart = size ? cart.hasVariant(product.id, size.id) : false;
  const cartLine = size
    ? cart.lines.find((l) => l.productId === product.id && l.variantId === size.id)
    : undefined;
  const discountPct =
    color && color.sellingPrice < color.price && color.price > 0
      ? Math.round(((color.price - color.sellingPrice) / color.price) * 100)
      : 0;
  const deliveryFee = product.business.deliveryFee ?? 0;
  // "Sold out" only when the product, selected color, or selected size
  // truly has no stock — not when the customer still needs to pick a size.
  const soldOut = !product.inStock || Boolean(color && !color.inStock) || Boolean(size && stock <= 0);
  const needsSize = !size && !soldOut;

  const otherLinesOfProduct = useMemo(
    () => cart.lines.filter((l) => l.productId === product.id && l.variantId !== sizeId),
    [cart.lines, product.id, sizeId],
  );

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

  function toggleCart() {
    if (!color) return;
    if (isOwnProduct) {
      setHint("You can’t buy products from your own shop.");
      return;
    }
    if (hasColors && !color.color) {
      setHint("Choose a color first.");
      return;
    }
    if (!size) {
      setHint("Choose a size first.");
      return;
    }
    if (inCart && qty === (cartLine?.qty ?? qty)) {
      cart.remove(product.id, size.id);
      return;
    }
    cart.put({
      productId: product.id,
      variantId: size.id,
      colorVariantId: color.id,
      qty: Math.min(qty, maxQty),
      name: product.name,
      image: color.images[0] ?? product.images[0] ?? null,
      color: color.color,
      hex: color.hex,
      size: size.size,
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
  }

  return (
    <main id="main" className="sj-pd-page">
      <div className="sj-container">
        <nav className="sj-crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/shop/${product.business.slug}`}>{product.business.name}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>

        <section className="sj-pd">
          <div className="sj-pd-gallery">
            <div className="sj-pd-main">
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
              {discountPct > 0 ? <span className="sj-badge-sale">−{discountPct}%</span> : null}
              {discountPct > 0 && color?.discountEndsAt ? (
                <SaleCountdown endsAt={color.discountEndsAt} />
              ) : null}
            </div>
            {images.length > 1 ? (
              <div className="sj-pd-thumbs" role="tablist" aria-label="Product images">
                {images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    role="tab"
                    aria-selected={i === imageIndex}
                    className={i === imageIndex ? "is-active" : undefined}
                    onClick={() => setImageIndex(i)}
                  >
                    <Image src={src} alt="" width={160} height={200} sizes="96px" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="sj-pd-info">
            <Link className="sj-pcard-biz" href={`/shop/${product.business.slug}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={product.business.logoUrl} alt="" width={20} height={20} />
              <span>{product.business.name}</span>
            </Link>
            <h1>{product.name}</h1>
            <p className="sj-pd-price">
              <strong>{money(color?.sellingPrice ?? product.sellingPrice)}</strong>
              {discountPct > 0 && color ? (
                <>
                  <s>{money(color.price)}</s>
                  <span className="sj-badge-sale">Save {discountPct}%</span>
                </>
              ) : null}
            </p>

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

            {color ? (
              <div className="sj-pd-option">
                <p className="sj-pd-label">
                  Size{size ? <>: <strong>{size.size}</strong></> : null}
                </p>
                <div className="sj-pd-sizes" role="radiogroup" aria-label="Size">
                  {color.sizes.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={s.id === sizeId}
                      disabled={!s.inStock}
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

            <div className="sj-pd-buy">
              <QtyStepper
                value={qty}
                max={maxQty}
                stock={stock}
                disabled={isOwnProduct || !size || stock <= 0}
                ariaLabel="Quantity"
                onChange={(next) => {
                  setQty(next);
                  if (inCart && size) cart.setQty(product.id, size.id, next);
                }}
              />
              {isOwnProduct ? (
                <Link className="sj-btn sj-btn-outline sj-pd-cta" href="/partner/inventory">
                  This is your product
                </Link>
              ) : (
                <button
                  type="button"
                  className={`sj-btn ${inCart && qty === (cartLine?.qty ?? qty) ? "sj-btn-outline" : "sj-btn-solid"} sj-pd-cta`}
                  onClick={toggleCart}
                  disabled={soldOut || needsSize}
                >
                  {soldOut
                    ? "Sold out"
                    : inCart && qty === (cartLine?.qty ?? qty)
                      ? "Remove from cart"
                      : inCart
                        ? "Update cart"
                        : "Add to cart"}
                </button>
              )}
            </div>
            {isOwnProduct ? (
              <p className="sj-pd-hint" role="status">
                You can’t purchase items from your own shop. Manage this listing in inventory.
              </p>
            ) : needsSize || hint ? (
              <p className="sj-pd-hint" role="alert">
                {hint || "Choose a size first."}
              </p>
            ) : null}
            {cart.hasProduct(product.id) ? (
              <Link className="sj-text-link sj-pd-gocart" href="/cart">
                View cart{otherLinesOfProduct.length ? ` (also ${otherLinesOfProduct.map((l) => [l.color, l.size].filter(Boolean).join(" / ")).join(", ")})` : ""} <Arrow />
              </Link>
            ) : null}

            <div className="sj-pd-business">
              <div className="sj-biz-logo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={product.business.logoUrl} alt="" />
              </div>
              <div>
                <p className="sj-pd-business-name">Sold by {product.business.name}</p>
                <p className="sj-pd-business-meta">
                  {product.business.city} ·{" "}
                  {deliveryFee > 0 ? `${money(deliveryFee)} delivery` : "Free delivery"}
                  {product.business.estimatedDelivery ? ` · ${product.business.estimatedDelivery}` : ""}
                </p>
                <Link className="sj-text-link" href={`/shop/${product.business.slug}`}>
                  Visit business <Arrow />
                </Link>
              </div>
            </div>

            <div className="sj-pd-desc">
              <h2>Description</h2>
              <p>{product.description}</p>
              {product.business.returnPolicy ? (
                <>
                  <h2>Returns</h2>
                  <p>{product.business.returnPolicy}</p>
                </>
              ) : null}
              <p className="sj-pd-cod">Cash on delivery available.</p>
            </div>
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
    </main>
  );
}
