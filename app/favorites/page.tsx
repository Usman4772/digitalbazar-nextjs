"use client";

import Link from "next/link";
import LiveProductCard from "../components/live-product-card";
import { Arrow } from "../components/store";
import { useFavorites } from "../lib/favorites";

export default function FavoritesPage() {
  const { items, count, clear } = useFavorites();

  if (count === 0) {
    return (
      <main id="main" className="sj-cart-page">
        <div className="sj-container sj-cart-empty">
          <p className="sj-eyebrow">
            <i aria-hidden="true" />
            FAVORITES
          </p>
          <h1>No favorites yet</h1>
          <p>Tap the heart on a listing to save it here on this device.</p>
          <Link className="sj-btn sj-btn-solid" href="/shopping">
            Start shopping <Arrow />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="sj-cart-page">
      <div className="sj-container">
        <header className="sj-cart-head">
          <p className="sj-eyebrow">
            <i aria-hidden="true" />
            FAVORITES
          </p>
          <h1>
            Favorites <span>({count})</span>
          </h1>
          <p className="sj-cart-note sj-fav-note">
            Saved on this browser only.{" "}
            <strong>Register or sign in later</strong> if you want to keep these
            favorites across devices — for now they stay in local storage on this
            device.
          </p>
          <div className="sj-fav-actions">
            <Link className="sj-btn sj-btn-outline" href="/shopping">
              Keep shopping
            </Link>
            <button type="button" className="sj-text-link" onClick={() => clear()}>
              Clear all
            </button>
          </div>
        </header>

        <div className="sj-product-grid">
          {items.map((product, index) => (
            <LiveProductCard key={product.id} product={product} index={index % 8} />
          ))}
        </div>
      </div>
    </main>
  );
}
