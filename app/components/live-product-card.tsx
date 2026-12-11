"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, useSyncExternalStore } from "react";
import { useCart } from "../lib/cart";
import { useFavorites } from "../lib/favorites";
import { ownsBusiness, subscribePartnerSession } from "../lib/partner-api";
import { money, recordProductClick, type PublicProduct } from "../lib/public-api";
import { startNavProgress } from "./nav-progress";
import QuickAddSheet from "./quick-add-sheet";
import SaleCountdown from "./sale-countdown";
import { Symbol } from "./store";

const MAX_SWATCHES = 5;

export default function LiveProductCard({
  product,
  index = 0,
  showBusiness = true,
}: {
  product: PublicProduct;
  index?: number;
  showBusiness?: boolean;
}) {
  const router = useRouter();
  const cart = useCart();
  const favorites = useFavorites();
  const [isPending, startTransition] = useTransition();
  const [saleEnded, setSaleEnded] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const isOwnProduct = useSyncExternalStore(
    subscribePartnerSession,
    () => ownsBusiness(product.business.id),
    () => false,
  );
  const hearted = favorites.has(product.id);
  const href = `/product/${product.id}`;
  const cover = product.images[0];
  const hover = product.images[1];
  const inCart = cart.hasProduct(product.id);
  const showDiscount =
    !saleEnded &&
    product.hasDiscount &&
    product.price > product.sellingPrice &&
    product.price > 0;
  const discountPct = showDiscount
    ? Math.round(((product.price - product.sellingPrice) / product.price) * 100)
    : 0;
  const endsAt =
    showDiscount && product.discountEndsAt ? product.discountEndsAt : null;

  function onCartClick() {
    if (isOwnProduct) {
      startNavProgress();
      router.push(href);
      return;
    }
    // Already in the cart: take the shopper there instead of silently removing
    // it (a second/double tap used to undo the add, which read as "broken").
    if (inCart) {
      startNavProgress();
      router.push("/cart");
      return;
    }
    const quick = product.quickAdd;
    if (!quick) {
      // Size (and color) must be chosen first — do it in a sheet, in place.
      setSheetOpen(true);
      return;
    }
    cart.add({
      productId: product.id,
      variantId: quick.variantId,
      colorVariantId: quick.colorVariantId,
      name: product.name,
      image: cover ?? null,
      color: quick.color,
      hex: product.colors.find((c) => c.id === quick.colorVariantId)?.hex ?? null,
      size: quick.size,
      optionLabel: quick.optionLabel ?? product.optionLabel ?? null,
      unitPrice: product.sellingPrice,
      listPrice: product.price,
      maxQty: product.totalStock,
      business: {
        id: product.business.id,
        name: product.business.name,
        slug: product.business.slug,
      },
    });
    void recordProductClick(product.id);
  }

  return (
    <article
      className={`sj-pcard enter${product.inStock ? "" : " is-soldout"}`}
      style={{ animationDelay: `${Math.min(index, 7) * 60}ms` }}
    >
      <div className="sj-pcard-media">
        <Link href={href} aria-label={product.name} tabIndex={-1}>
          {cover ? (
            <>
              <Image
                src={cover}
                alt={product.name}
                width={720}
                height={900}
                sizes="(max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw"
                className="sj-pcard-img"
              />
              {hover ? (
                <Image
                  src={hover}
                  alt=""
                  width={720}
                  height={900}
                  sizes="(max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw"
                  className="sj-pcard-img sj-pcard-img-alt"
                  aria-hidden="true"
                />
              ) : null}
            </>
          ) : (
            <span className="sj-pcard-noimg">{product.name}</span>
          )}
        </Link>
        <div className="sj-pcard-badges">
          {discountPct > 0 ? <span className="sj-badge-sale">−{discountPct}%</span> : null}
          {!product.inStock ? <span className="sj-badge-out">Sold out</span> : null}
        </div>
        {endsAt ? <SaleCountdown endsAt={endsAt} onEnded={() => setSaleEnded(true)} /> : null}
        <button
          type="button"
          className={`sj-pcard-heart${hearted ? " is-active" : ""}${isPending ? " is-pending" : ""}`}
          aria-label={hearted ? `Unsave ${product.name}` : `Save ${product.name}`}
          aria-pressed={hearted}
          onClick={() => {
            startTransition(() => {
              favorites.toggle(product);
            });
          }}
        >
          <Symbol name="heart" />
        </button>
      </div>

      <div className="sj-pcard-body">
        {showBusiness ? (
          <Link className="sj-pcard-biz" href={`/shop/${product.business.slug}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={product.business.logoUrl} alt="" width={18} height={18} />
            <span>{product.business.name}</span>
          </Link>
        ) : null}
        <h3 className="sj-pcard-title">
          <Link href={href}>{product.name}</Link>
        </h3>
        {product.colors.length > 0 ? (
          <div className="sj-pcard-swatches" aria-label={`${product.colors.length} colors`}>
            {product.colors.slice(0, MAX_SWATCHES).map((c) => (
              <i
                key={c.id}
                title={c.color ?? undefined}
                style={{ background: c.hex ?? "#ccc" }}
                className={c.inStock ? undefined : "is-out"}
              />
            ))}
            {product.colors.length > MAX_SWATCHES ? (
              <small>+{product.colors.length - MAX_SWATCHES}</small>
            ) : null}
          </div>
        ) : null}
        <div className="sj-pcard-foot">
          <p className="sj-pcard-price">
            {product.minPrice !== product.maxPrice ? <small>From </small> : null}
            <strong>{money(showDiscount ? product.sellingPrice : product.price)}</strong>
            {discountPct > 0 ? <s>{money(product.price)}</s> : null}
          </p>
          <button
            type="button"
            className={`sj-pcard-cta${inCart && !isOwnProduct ? " is-in-cart" : ""}`}
            disabled={isOwnProduct ? false : !inCart && !product.inStock}
            onClick={onCartClick}
            aria-label={
              isOwnProduct
                ? `Your product: ${product.name}`
                : inCart
                  ? `${product.name} is in your cart — view cart`
                  : `Add ${product.name} to cart`
            }
          >
            {isOwnProduct ? "Your product" : inCart ? "In cart ✓" : product.inStock ? "Add to cart" : "Sold out"}
          </button>
          {sheetOpen ? (
            <QuickAddSheet product={product} open={sheetOpen} onClose={() => setSheetOpen(false)} />
          ) : null}
        </div>
      </div>
    </article>
  );
}
