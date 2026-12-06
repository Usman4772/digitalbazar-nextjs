import Image from "next/image";
import Link from "next/link";
import { categories } from "./catalog";
import FeaturedBusinesses from "./components/featured-businesses";
import HomeHero from "./components/home-hero";

const tints: Record<string, string> = {
  shoes: "#E4EEE8",
  handbags: "#F7E3DA",
  furniture: "#E6E8F1",
  clothing: "#E3EEE8",
  perfumes: "#F6E4D9",
  audio: "#ECE7F3",
  jewelry: "#E2EDE7",
  gifts: "#F7E1D5",
};

const ownerBenefits = [
  {
    title: "List products in minutes",
    text: "Add photos, prices in PKR and sizes from one simple dashboard.",
    icon: <path d="M4 7h16M4 12h10M4 17h7M17 14v6m-3-3h6" />,
  },
  {
    title: "Show up on the map & directory",
    text: "Shoppers in your city find your store, location and WhatsApp in one tap.",
    icon: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
  },
  {
    title: "Zero upfront platform fee",
    text: "Create your business page for free and grow at your own pace.",
    icon: <><circle cx="12" cy="12" r="8.5" /><path d="M9 12.5l2 2 4-4.5" /></>,
  },
];

const trust = [
  {
    title: "Verified local businesses",
    text: "Every store is reviewed before it goes live, so you browse with confidence.",
    icon: <><path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></>,
  },
  {
    title: "Direct city & map discovery",
    text: "Filter by your city and see exactly where each business is on the map.",
    icon: <><path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Z" /><path d="M9 4v13m6-10.5v13" /></>,
  },
  {
    title: "Curated categories in PKR",
    text: "Eight clear categories with honest prices in rupees. No clutter, no guesswork.",
    icon: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
  },
];

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export default function Home() {
  return (
    <main id="main" className="sj-home">
      <HomeHero />

      <section id="categories" className="sj-band sj-band-paper" aria-labelledby="categories-title">
        <div className="sj-container">
          <div className="sj-section-head">
            <div>
              <p className="sj-eyebrow"><i aria-hidden="true" />POPULAR CATEGORIES</p>
              <h2 id="categories-title">Shop by what you love.</h2>
            </div>
            <Link href="/shops" className="sj-text-link">Browse all shops →</Link>
          </div>
          <div className="sj-cat-grid">
            {categories.map((category, index) => (
              <Link key={category.slug} href={`/category/${category.slug}`} className="sj-cat-card">
                <div className="sj-cat-art" style={{ backgroundColor: tints[category.slug] ?? "#EFEBE4" }}>
                  <Image
                    src={`/worlds/${category.slug}.png`}
                    alt=""
                    width={800}
                    height={800}
                    sizes="(max-width: 640px) 46vw, (max-width: 1000px) 30vw, 280px"
                    loading={index < 4 ? "eager" : "lazy"}
                  />
                </div>
                <div className="sj-cat-label">
                  <h3>{category.name}</h3>
                  <span aria-hidden="true">→</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <FeaturedBusinesses />

      <section id="for-businesses" className="sj-band sj-band-paper" aria-labelledby="owners-title">
        <div className="sj-container">
          <div className="sj-owner-card">
            <div className="sj-owner-copy">
              <p className="sj-eyebrow"><i aria-hidden="true" />FOR BUSINESS OWNERS</p>
              <h2 id="owners-title">Bring your store to every phone in your city.</h2>
              <p className="sj-owner-lead">
                Whether you run a boutique in Lahore or a gift shop in Jhelum, Sab aik jaga puts your products in front of shoppers who are looking for them.
              </p>
              <ul className="sj-owner-list">
                {ownerBenefits.map((benefit) => (
                  <li key={benefit.title}>
                    <span className="sj-owner-icon"><Icon>{benefit.icon}</Icon></span>
                    <div>
                      <h3>{benefit.title}</h3>
                      <p>{benefit.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="sj-owner-actions">
                <Link href="/register-business" className="sj-btn sj-btn-solid">Register your business</Link>
                <Link href="/login" className="sj-text-link">Seller sign in →</Link>
              </div>
            </div>
            <div className="sj-owner-visual" aria-hidden="true">
              <div className="sj-owner-mock">
                <div className="sj-mock-head">
                  <span className="sj-mock-logo">A</span>
                  <div>
                    <strong>Aanchal Boutique</strong>
                    <small>Jhelum · Clothing</small>
                  </div>
                  <em>Live</em>
                </div>
                <div className="sj-mock-grid">
                  <span style={{ background: "#F3D5DC" }} />
                  <span style={{ background: "#D6E4F3" }} />
                  <span style={{ background: "#DAE8DA" }} />
                  <span style={{ background: "#F5DBC8" }} />
                </div>
                <div className="sj-mock-row"><span>Products listed</span><b>24</b></div>
                <div className="sj-mock-row"><span>Platform fee</span><b>PKR 0</b></div>
              </div>
              <div className="sj-owner-chip sj-chip-a">On the city map</div>
              <div className="sj-owner-chip sj-chip-b">Approved business</div>
            </div>
          </div>
        </div>
      </section>

      <section className="sj-band sj-band-sand" aria-labelledby="why-title">
        <div className="sj-container">
          <div className="sj-section-head sj-section-head-center">
            <div>
              <p className="sj-eyebrow"><i aria-hidden="true" />WHY SAB AIK JAGA</p>
              <h2 id="why-title">Everything local, finally in one place.</h2>
            </div>
          </div>
          <div className="sj-trust-grid">
            {trust.map((item) => (
              <div key={item.title} className="sj-trust-item">
                <span className="sj-trust-icon"><Icon>{item.icon}</Icon></span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
