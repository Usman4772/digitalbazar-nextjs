import Link from "next/link";
import { categories } from "../catalog";
import BrandLogo from "./brand-logo";

export default function SiteFooter() {
  return (
    <footer className="sj-footer">
      <div className="sj-container">
        <div className="sj-footer-top">
          <div className="sj-footer-brand">
            <Link href="/" className="sj-footer-word" aria-label="Sakoon Mart home"><BrandLogo variant="light" /></Link>
            <p>Every local store. One effortless bazaar.<br />Discover trusted businesses across Pakistan.</p>
            <Link href="/register-business" className="sj-btn sj-btn-light">Register your business</Link>
          </div>
          <nav className="sj-footer-col" aria-label="Explore">
            <h3>Explore</h3>
            <Link href="/#categories">Categories</Link>
            <Link href="/shops">Shops</Link>
          </nav>
          <nav className="sj-footer-col" aria-label="For businesses">
            <h3>For businesses</h3>
            <Link href="/register-business">Register business</Link>
            <Link href="/login">Seller login</Link>
          </nav>
          <nav className="sj-footer-col" aria-label="Popular categories">
            <h3>Popular</h3>
            {categories.slice(0, 4).map((category) => (
              <Link key={category.slug} href={`/category/${category.slug}`}>{category.name}</Link>
            ))}
          </nav>
        </div>
        <div className="sj-footer-bottom">
          <span>© 2026 Sakoon Mart · Made for Pakistan</span>
          <span>Prices in PKR · Verified local businesses</span>
        </div>
      </div>
    </footer>
  );
}
