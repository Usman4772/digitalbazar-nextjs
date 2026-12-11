"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Arrow, Symbol } from "../components/store";
import {
  fetchReels,
  money,
  type PublicProduct,
} from "../lib/public-api";
import { PageLoader } from "../components/spinner";

export default function ExplorePage() {
  const [items, setItems] = useState<PublicProduct[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hearted, setHearted] = useState<Record<string, boolean>>({});
  const [bagged, setBagged] = useState<Record<string, boolean>>({});
  const [direction, setDirection] = useState<"up" | "down">("up");
  const seen = useRef<string[]>([]);
  const loadingMoreRef = useRef(false);
  const touchStartY = useRef<number | null>(null);
  const wheelLock = useRef(false);

  const load = useCallback(async (append: boolean) => {
    if (append) {
      if (loadingMoreRef.current) return;
      loadingMoreRef.current = true;
      setLoadingMore(true);
    } else {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await fetchReels(18, append ? seen.current : []);
      setItems((prev) => {
        const next = append ? [...prev, ...data.items] : data.items;
        seen.current = next.map((item) => item.id);
        return next;
      });
      if (!append) setIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load reels");
    } finally {
      setLoading(false);
      setLoadingMore(false);
      loadingMoreRef.current = false;
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    if (items.length - index <= 4) void load(true);
  }, [index, items.length, load]);

  const go = useCallback(
    (delta: number) => {
      setDirection(delta > 0 ? "up" : "down");
      setIndex((value) => {
        const next = value + delta;
        if (next < 0) return 0;
        if (next >= items.length) return Math.max(items.length - 1, 0);
        return next;
      });
    },
    [items.length],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown" || event.key === "j") {
        event.preventDefault();
        go(1);
      }
      if (event.key === "ArrowUp" || event.key === "k") {
        event.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const onWheel = (event: React.WheelEvent) => {
    if (Math.abs(event.deltaY) < 18 || wheelLock.current) return;
    wheelLock.current = true;
    go(event.deltaY > 0 ? 1 : -1);
    window.setTimeout(() => {
      wheelLock.current = false;
    }, 450);
  };

  const onTouchStart = (event: React.TouchEvent) => {
    touchStartY.current = event.touches[0]?.clientY ?? null;
  };

  const onTouchEnd = (event: React.TouchEvent) => {
    if (touchStartY.current == null) return;
    const endY = event.changedTouches[0]?.clientY ?? touchStartY.current;
    const delta = touchStartY.current - endY;
    touchStartY.current = null;
    if (Math.abs(delta) < 48) return;
    go(delta > 0 ? 1 : -1);
  };

  const current = items[index];

  return (
    <main id="main" className="explore-page">
      <div className="explore-chrome">
        <div>
          <p className="eyebrow">EXPLORE THE WORLD</p>
          <span className="explore-count">
            {current
              ? `${index + 1} / ${items.length}${loadingMore ? " · …" : ""}`
              : "—"}
          </span>
        </div>
        <div className="explore-actions">
          <Link href="/shops">Browse shops</Link>
          <Link href="/#worlds">Categories</Link>
        </div>
      </div>

      {loading ? (
        <div className="explore-status"><PageLoader variant="block" label="Loading fresh finds…" /></div>
      ) : error ? (
        <div className="explore-status">
          <p>{error}</p>
          <button type="button" className="solid-button" onClick={() => void load(false)}>
            Try again <Arrow />
          </button>
        </div>
      ) : !current ? (
        <div className="explore-status">
          <h2>Nothing live yet.</h2>
          <p>Approved shops with products will appear here.</p>
          <Link className="solid-button" href="/shops">
            Explore shops <Arrow />
          </Link>
        </div>
      ) : (
        <div
          className="reels-viewport"
          onWheel={onWheel}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <article
            className={`reel-slide reel-slide-${direction}`}
            key={current.id}
          >
            <div className="reel-media">
              {current.images[0] ? (
                <Image
                  src={current.images[0]}
                  alt={current.name}
                  fill
                  sizes="100vw"
                  priority
                />
              ) : (
                <div className="photo-fallback">
                  <span>{current.name}</span>
                </div>
              )}
              <div className="reel-gradient" />

              <div className="reel-side-actions">
                <button
                  type="button"
                  className={hearted[current.id] ? "active" : undefined}
                  aria-label="Save for later"
                  aria-pressed={Boolean(hearted[current.id])}
                  onClick={() =>
                    setHearted((prev) => ({
                      ...prev,
                      [current.id]: !prev[current.id],
                    }))
                  }
                >
                  <Symbol name="heart" />
                </button>
                <button
                  type="button"
                  className={bagged[current.id] ? "active" : undefined}
                  aria-label="Add to cart"
                  aria-pressed={Boolean(bagged[current.id])}
                  onClick={() =>
                    setBagged((prev) => ({
                      ...prev,
                      [current.id]: !prev[current.id],
                    }))
                  }
                >
                  <span aria-hidden="true">+</span>
                </button>
                <Link
                  href={`/shop/${current.business.slug}`}
                  className="reel-details"
                >
                  View
                </Link>
              </div>

              <div className="reel-meta">
                <Link href={`/shop/${current.business.slug}`} className="reel-shop">
                  <img
                    src={current.business.logoUrl}
                    alt=""
                    width={40}
                    height={40}
                  />
                  <div>
                    <strong>{current.business.name}</strong>
                    <span>{current.business.city}</span>
                  </div>
                </Link>
                <h1>{current.name}</h1>
                <p>
                  {money(current.sellingPrice)}
                  {current.sellingPrice < current.price ? (
                    <span className="price-was">{money(current.price)}</span>
                  ) : null}
                </p>
              </div>
            </div>
          </article>

          <div className="reel-nav">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={index === 0}
              aria-label="Previous product"
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={index >= items.length - 1 && !loadingMore}
              aria-label="Next product"
            >
              ↓
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
