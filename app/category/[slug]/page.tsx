import { notFound } from "next/navigation";
import { categories, products } from "../../catalog";
import CategoryWorld from "../../components/category-world";
export function generateStaticParams(){return categories.map(c=>({slug:c.slug}));}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const c=categories.find(c=>c.slug===slug);return {title:c?`${c.name} — Sab aik jaga`:"World not found"};}
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const category=categories.find(c=>c.slug===slug);if(!category)notFound();return <CategoryWorld key={slug} category={category} items={products.filter(p=>p.category===slug)}/>;}
