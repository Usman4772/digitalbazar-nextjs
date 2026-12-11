"use client";
import { Select } from "antd";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PAKISTAN_CITIES } from "../lib/pakistan-cities";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";

const ROTATE_MS = 6500;

const SLIDES = [
  {
    key: "rose",
    label: "Fashion & Handbags",
    image: "/hero/hero-rose.png",
    alt: "Woman in a dusty rose kurta holding a black handbag and phone",
    gradient: "linear-gradient(118deg, #FAF7F5 0%, #F3D5DC 56%, #EED9E0 100%)",
    accent: "#B84A62",
  },
  {
    key: "blue",
    label: "Sneakers & Tech",
    image: "/hero/hero-blue.png",
    alt: "Man in a slate blue shirt with headphones holding a white sneaker",
    gradient: "linear-gradient(118deg, #F6F9FC 0%, #D6E4F3 56%, #C7D8EA 100%)",
    accent: "#355C8A",
  },
  {
    key: "sage",
    label: "Jewelry & Perfumes",
    image: "/hero/hero-sage.png",
    alt: "Woman in a sage green shawl holding a perfume bottle",
    gradient: "linear-gradient(118deg, #F8FAF6 0%, #DAE8DA 56%, #CBE0CE 100%)",
    accent: "#3E6B52",
  },
  {
    key: "terracotta",
    label: "Home & Gifts",
    image: "/hero/hero-terracotta.png",
    alt: "Woman in a terracotta sweater holding a ceramic vase and a gift box",
    gradient: "linear-gradient(118deg, #FBF7F2 0%, #F5DBC8 56%, #ECC5AA 100%)",
    accent: "#B85A34",
  },
] as const;

const POPULAR_CITIES = [
  "Lahore",
  "Karachi",
  "Islamabad",
  "Rawalpindi",
  "Faisalabad",
  "Multan",
  "Peshawar",
  "Quetta",
  "Sialkot",
  "Gujranwala",
  "Gujrat",
  "Jhelum",
  "Hyderabad",
];

/** Big cities first, then every other city and town alphabetically (the select is searchable). */
export const HERO_CITIES: string[] = [
  ...POPULAR_CITIES,
  ...PAKISTAN_CITIES.filter((name) => !POPULAR_CITIES.includes(name)),
];

export default function HomeHero() {
  const router = useRouter();
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const slide = SLIDES[active];

  // Restarting the timer whenever the slide changes keeps manual picks on screen for a full cycle.
  useEffect(() => {
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % SLIDES.length), ROTATE_MS);
    return () => window.clearTimeout(timer);
  }, [active]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (city) params.set("city", city);
    const qs = params.toString();
    router.push(qs ? `/shops?${qs}` : "/shops");
  };

  return (
    <section
      className="sj-hero"
      aria-label="Welcome to Sakoon Mart"
      style={{ "--hero-accent": slide.accent, "--hero-ms": `${ROTATE_MS}ms` } as CSSProperties}
    >
      <div className="sj-hero-bgs" aria-hidden="true">
        {SLIDES.map((item, index) => (
          <div key={item.key} className={`sj-hero-bg${index === active ? " is-active" : ""}`} style={{ backgroundImage: item.gradient }} />
        ))}
        <div className="sj-hero-glow" />
      </div>

      <div className="sj-container sj-hero-inner">
        <div className="sj-hero-copy">
          <h1>
            Every local store.
            <span>One effortless bazaar.</span>
          </h1>
          <p className="sj-hero-sub">
            Discover verified businesses across Pakistan, from fashion and tech to home and gifts.
            <br className="sj-br-desktop" /> Find what you love, right in your city.
          </p>

          {/* Mobile only: the navbar collapses these into the menu, so surface the two main destinations here. */}
          <div className="sj-hero-ctas">
            <Link className="sj-hero-cta is-primary" href="/shopping">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 7h14l1 14H4L5 7Z" /><path d="M8 8V6a4 4 0 0 1 8 0v2" /></svg>
              Start shopping
            </Link>
            <Link className="sj-hero-cta is-secondary" href="/sales">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.3" /></svg>
              Sales
            </Link>
          </div>

          <form className="sj-hero-search" onSubmit={submit} role="search">
            <label className="sj-hero-field sj-hero-query">
              <span className="sj-sr">Search products or businesses</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products or businesses…" />
            </label>
            <label className="sj-hero-field sj-hero-city">
              <span className="sj-sr">City</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></svg>
              <Select
                className="sj-hero-city-select"
                variant="borderless"
                value={city || undefined}
                placeholder="All Pakistan"
                allowClear
                showSearch={{ optionFilterProp: "label" }}
                notFoundContent="No city or town matches"
                listHeight={280}
                popupMatchSelectWidth={false}
                getPopupContainer={() => document.body}
                onChange={(value) => setCity(value ?? "")}
                options={HERO_CITIES.map((name) => ({ value: name, label: name }))}
                aria-label="City"
              />
            </label>
            <button type="submit" className="sj-hero-submit">Search</button>
          </form>
        </div>
      </div>

      <div className="sj-hero-figure" aria-hidden="true">
        {SLIDES.map((item, index) => (
          <Image
            key={item.key}
            src={item.image}
            alt=""
            width={825}
            height={1100}
            sizes="(max-width: 900px) 70vw, 560px"
            loading="eager"
            fetchPriority={index === 0 ? "high" : "low"}
            className={index === active ? "is-active" : undefined}
          />
        ))}
      </div>
      <p className="sj-sr" aria-live="polite">Now showing: {slide.label}. {slide.alt}.</p>
    </section>
  );
}
