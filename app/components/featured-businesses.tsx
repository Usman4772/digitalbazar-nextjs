"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchShops, type PublicBusiness } from "../lib/public-api";

type Status = "loading" | "ready" | "error";

function BusinessCard({ business }: { business: PublicBusiness }) {
  const count = business.productCount;
  return (
    <Link href={`/shop/${business.slug}`} className="sj-biz-card">
      <div className="sj-biz-logo">
        {business.logoUrl ? (
          <Image src={business.logoUrl} alt="" width={128} height={128} sizes="64px" />
        ) : (
          <span>{business.name.slice(0, 1)}</span>
        )}
      </div>
      <div className="sj-biz-info">
        <h3>{business.name}</h3>
        <p>
          {business.city}
          {business.category ? ` · ${business.category.name}` : ""}
        </p>
        {typeof count === "number" && (
          <small>{count} product{count === 1 ? "" : "s"}</small>
        )}
      </div>
      <span className="sj-biz-arrow" aria-hidden="true">→</span>
    </Link>
  );
}

export default function FeaturedBusinesses() {
  const [items, setItems] = useState<PublicBusiness[]>([]);
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    let cancelled = false;
    fetchShops({ page: 1, limit: 6 })
      .then((data) => {
        if (cancelled) return;
        setItems(data.items ?? []);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="sj-band sj-band-sand" aria-labelledby="featured-title">
      <div className="sj-container sj-featured">
        <div className="sj-featured-intro">
          <p className="sj-eyebrow"><i aria-hidden="true" />FEATURED SHOPS</p>
          <h2 id="featured-title">Local favourites, ready to discover.</h2>
          <p>Hand-picked, approved shops from cities across Pakistan. Open a store to see its products, location and contact details.</p>
          <Link href="/shops" className="sj-btn sj-btn-solid">View all shops <span aria-hidden="true">→</span></Link>
        </div>

        <div className="sj-biz-grid" aria-live="polite" aria-busy={status === "loading"}>
          {status === "loading" &&
            Array.from({ length: 4 }, (_, index) => <div key={index} className="sj-biz-card sj-biz-skeleton" aria-hidden="true"><div className="sj-biz-logo" /><div className="sj-biz-info"><i /><i /></div></div>)}
          {status === "ready" && items.map((business) => <BusinessCard key={business.id} business={business} />)}
          {(status === "error" || (status === "ready" && items.length === 0)) && (
            <div className="sj-biz-empty">
              <h3>{status === "error" ? "Shops are taking a moment to load." : "New shops are joining soon."}</h3>
              <p>{status === "error" ? "Please refresh in a little while, or browse the full directory." : "Be one of the first local stores on Sab aik jaga."}</p>
              <Link href={status === "error" ? "/shops" : "/register-business"} className="sj-text-link">
                {status === "error" ? "Open the directory" : "Register your business"} →
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
