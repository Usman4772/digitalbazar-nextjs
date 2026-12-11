"use client";

import { isNoOptionValue } from "../lib/option-schemes";
import { Drawer } from "antd";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { lineCap, useCart } from "../lib/cart";
import {
  fetchProductDetail,
  money,
  recordProductClick,
  type PublicColorVariant,
  type PublicProduct,
  type PublicProductDetail,
} from "../lib/public-api";
import QtyStepper from "./qty-stepper";
import { PageLoader } from "./spinner";

const MOBILE_QUERY = "(max-width: 768px)";
function subscribeMedia(cb: () => void) {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const getMobile = () => window.matchMedia(MOBILE_QUERY).matches;
const getServerMobile = () => true;

type Props = {
  product: PublicProduct;
  open: boolean;
  onClose: () => void;
};

/**
 * Lets shoppers pick colour + size and add to cart straight from a listing
 * card, instead of being bounced to the product page with no feedback.
 */
export default function QuickAddSheet({ product, open, onClose }: Props) {
  const isMobile = useSyncExternalStore(subscribeMedia, getMobile, getServerMobile);
  return (
    <Drawer
      open={open}
      onClose={onClose}
      placement={isMobile ? "bottom" : "right"}
      size={isMobile ? "auto" : 420}
      title="Choose options"
      rootClassName="sj-quick-root"
      className="sj-quick"
      destroyOnHidden
    >
      {open ? <QuickAddBody key={product.id} product={product} onClose={onClose} /> : null}
    </Drawer>
  );
}

function QuickAddBody({ product, onClose }: { product: PublicProduct; onClose: () => void }) {
  const cart = useCart();
  const [detail, setDetail] = useState<PublicProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [colorId, setColorId] = useState("");
  const [sizeId, setSizeId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [hint, setHint] = useState("");
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchProductDetail(product.id)
      .then((d) => {
        if (!active) return;
        const first = d.colorVariants.find((v) => v.inStock) ?? d.colorVariants[0];
        setDetail(d);
        setColorId(first?.id ?? "");
        const only = first && first.sizes.length === 1 && first.sizes[0].inStock ? first.sizes[0] : null;
        setSizeId(only?.id ?? null);
      })
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load options"));
    return () => {
      active = false;
    };
  }, [product.id]);

  if (error) {
    return (
      <div className="sj-quick-body">
        <p className="form-error">{error}</p>
        <Link className="sj-btn sj-btn-solid" href={`/product/${product.id}`} onClick={onClose}>
          Open product page
        </Link>
      </div>
    );
  }
  if (!detail) return <PageLoader variant="block" label="Loading options…" />;

  const color: PublicColorVariant | undefined =
    detail.colorVariants.find((v) => v.id === colorId) ?? detail.colorVariants[0];
  const hasOptions = detail.colorVariants.some((v) => v.sizes.some((s) => !isNoOptionValue(s.size)));
  const optionLabel = detail.optionLabel || product.optionLabel || "Size";
  const size = (hasOptions ? color?.sizes.find((s) => s.id === sizeId) : color?.sizes[0]) ?? null;
  const stock = size?.stock ?? 0;
  const maxQty = lineCap(stock);
  const image = color?.images[0] ?? detail.images[0];
  const hasDiscount = Boolean(color && color.sellingPrice < color.price);
  const soldOut = !detail.inStock || Boolean(color && !color.inStock);

  function add() {
    if (!color) return;
    if (!size) {
      setHint(`Choose a ${optionLabel.toLowerCase()} first.`);
      return;
    }
    cart.put({
      productId: detail!.id,
      variantId: size.id,
      colorVariantId: color.id,
      qty: Math.max(1, Math.min(qty, maxQty)),
      name: detail!.name,
      image: color.images[0] ?? detail!.images[0] ?? null,
      color: color.color,
      hex: color.hex,
      size: size.size,
      optionLabel: hasOptions ? optionLabel : null,
      unitPrice: color.sellingPrice,
      listPrice: color.price,
      maxQty: size.stock,
      business: { id: detail!.business.id, name: detail!.business.name, slug: detail!.business.slug },
    });
    void recordProductClick(detail!.id);
    setHint("");
    setAdded(true);
  }

  return (
    <div className="sj-quick-body">
      <div className="sj-quick-head">
        <div className="sj-quick-thumb">
          {image ? <Image src={image} alt="" width={160} height={200} sizes="80px" /> : null}
        </div>
        <div>
          <p className="sj-quick-shop">{detail.business.name}</p>
          <h3>{detail.name}</h3>
          <p className="sj-quick-price">
            <strong>{money(color?.sellingPrice ?? detail.sellingPrice)}</strong>
            {hasDiscount && color ? <s>{money(color.price)}</s> : null}
          </p>
        </div>
      </div>

      {detail.colorVariants.some((v) => v.color) ? (
        <div className="sj-pd-option">
          <p className="sj-pd-label">Color: <strong>{color?.color}</strong></p>
          <div className="sj-pd-swatches" role="radiogroup" aria-label="Color">
            {detail.colorVariants.map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={v.id === color?.id}
                aria-label={`${v.color}${v.inStock ? "" : " (sold out)"}`}
                className={`${v.id === color?.id ? "is-active" : ""}${v.inStock ? "" : " is-out"}`}
                onClick={() => {
                  setColorId(v.id);
                  const same = size ? v.sizes.find((s) => s.size === size.size && s.inStock) : undefined;
                  const only = v.sizes.length === 1 && v.sizes[0].inStock ? v.sizes[0] : undefined;
                  setSizeId((same ?? only)?.id ?? null);
                  setAdded(false);
                }}
              >
                <i style={{ background: v.hex ?? "#ccc" }} />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {color && hasOptions ? (
        <div className="sj-pd-option">
          <p className="sj-pd-label">{optionLabel}{size ? <>: <strong>{size.size}</strong></> : null}</p>
          <div className="sj-pd-sizes" role="radiogroup" aria-label={optionLabel}>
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
                  setQty((q) => Math.min(q, Math.max(1, lineCap(s.stock))));
                  setHint("");
                  setAdded(false);
                }}
              >
                {s.size}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="pdx-qty-row">
        <span className="sj-pd-label">Quantity</span>
        <QtyStepper
          value={qty}
          max={size ? maxQty : 50}
          stock={size ? stock : undefined}
          disabled={!size || soldOut}
          onChange={(n) => {
            setQty(n);
            setAdded(false);
          }}
        />
      </div>

      {hint ? <p className="sj-pd-hint" role="alert">{hint}</p> : null}

      {added ? (
        <div className="sj-quick-done" role="status">
          <p>✓ Added to your cart</p>
          <div className="sj-quick-actions">
            <button type="button" className="sj-btn sj-btn-outline" onClick={onClose}>Keep shopping</button>
            <Link className="sj-btn sj-btn-solid" href="/cart" onClick={onClose}>View cart</Link>
          </div>
        </div>
      ) : (
        <div className="sj-quick-actions">
          <Link className="sj-btn sj-btn-outline" href={`/product/${detail.id}`} onClick={onClose}>Details</Link>
          <button type="button" className="sj-btn sj-btn-solid" onClick={add} disabled={soldOut}>
            {soldOut ? "Sold out" : "Add to cart"}
          </button>
        </div>
      )}
    </div>
  );
}
