"use client";
import { useCallback, useSyncExternalStore } from "react";
import { categories, type Product } from "../catalog";
import { heroVisits } from "../hero-selection";
import { Arrow, Photo } from "./store";
const serverSnapshot=()=>null;
export default function CategoryHero({category,items}:{category:typeof categories[number];items:Product[]}){
 const snapshot=useCallback(()=>heroVisits.getSnapshot(category.slug),[category.slug]);
 const variant=useSyncExternalStore(heroVisits.subscribe,snapshot,serverSnapshot);
 const title=category.slug==="jewelry"?"Jewelry":category.name;
 const featured=items.slice(0,4);
 return <section className={`world-hero hero-${variant??"pending"}`} data-hero-variant={variant??"pending"} aria-labelledby={`world-title-${category.slug}`}>
  {variant&&<div className="hero-art" aria-hidden="true">
   {variant==="noir"?<div className="noir-photo"><Photo photo={category.photo} alt="" eager/></div>:<>
    {variant==="orbit"&&<svg className="orbit-lines" viewBox="0 0 1200 480" preserveAspectRatio="none" fill="none"><ellipse cx="600" cy="235" rx="500" ry="155" transform="rotate(-10 600 235)"/><ellipse cx="600" cy="235" rx="505" ry="152" transform="rotate(-9 600 235)"/></svg>}
    {variant==="stage"&&<div className="stage-surface"/>}
    {featured.slice(0,variant==="arches"||variant==="orbit"?3:4).map((p,i)=><div className={`hero-object object-${i+1}`} key={p.id}>
     <div className="object-frame"><Photo photo={p.photo} alt="" eager/></div>
     {(variant==="stage"||variant==="arches")&&<span className="object-plinth"/>}
    </div>)}
   </>}
  </div>}
  <div className="hero-heading"><h1 id={`world-title-${category.slug}`}>{title}</h1><a href="#collection" className="world-explore">Explore <Arrow/></a></div>
 </section>;
}
