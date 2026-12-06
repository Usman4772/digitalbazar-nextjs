"use client";
import Link from "next/link";
import { categories, type Product } from "../catalog";
import { Arrow, Photo } from "./store";
import CategoryHero from "./category-hero";
import CategoryLiveCollection from "./category-live-collection";

export default function CategoryWorld({category:c,items}:{category:typeof categories[number];items:Product[]}) {
 return <main id="main" className={`category-page category-${c.slug}`} style={{"--world-color":c.color} as React.CSSProperties}>
  <div className="shell">
   <nav className="breadcrumb" aria-label="Breadcrumb"><Link href="/">All worlds</Link><span>/</span><span aria-current="page">{c.name}</span></nav>
   <CategoryHero category={c} items={items}/>
   <CategoryLiveCollection slug={c.slug} name={c.name}/>
   <section className="next-world"><div><p className="eyebrow">FOLLOW YOUR CURIOSITY</p><h2>Another world is waiting.</h2></div><Link className="inline-link" href="/">Back to all worlds <Arrow/></Link><div className="next-grid">{categories.filter(w=>w.slug!==c.slug).slice(-3).map(w=><Link href={`/category/${w.slug}`} key={w.slug}><div><Photo photo={w.photo} alt={w.name}/></div><span>{w.name}<Arrow/></span></Link>)}</div></section>
  </div>
 </main>;
}
