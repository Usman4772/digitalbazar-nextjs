// Run: node tests/hero-selection.test.mjs
import assert from "node:assert/strict";
import { readFileSync,existsSync } from "node:fs";
import Module from "node:module";
import ts from "typescript";
function load(file){const instance=new Module(file);instance._compile(ts.transpileModule(readFileSync(new URL(file,import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);return instance.exports;}
const {heroVariants,selectHero,createHeroVisitStore,isHeroVariant}=load("../app/hero-selection.ts");
const {categories,products}=load("../app/catalog.ts");
let checks=0;
const equal=(a,b)=>{assert.deepEqual(a,b);checks++;};
equal(heroVariants.length,5);
equal([...new Set([0,.2,.4,.6,.8].map(n=>selectHero(null,n)))],heroVariants);
for(const prev of heroVariants){
 const results=[0,.25,.5,.75].map(n=>selectHero(prev,n));
 equal(new Set(results).size,4);
 equal(results.includes(prev),false);
 for(let i=0;i<=100;i++)equal(selectHero(prev,i/100)!==prev,true);
}
for(const corrupt of [null,undefined,"junk","{}","0","",4,{},[]])equal(isHeroVariant(selectHero(corrupt,.99)),true);
for(const entropy of [NaN,Infinity,-Infinity,-1,0,1,99])equal(isHeroVariant(selectHero("stage",entropy)),true);
const data=new Map();const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
const store=createHeroVisitStore();let notifications=0;const unsubscribe=store.subscribe(()=>notifications++);
equal(store.getSnapshot("jewelry"),null);
store.visitPath("/category/jewelry",storage,0);const first=store.getSnapshot("jewelry");equal(first,"sculpture");
store.visitPath("/category/jewelry",storage,.9);equal(store.getSnapshot("jewelry"),first);equal(notifications,1); // Strict effects/rerenders do not reroll.
store.visitPath("/",storage,.9);store.visitPath("/category/jewelry",storage,0);const second=store.getSnapshot("jewelry");equal(second!==first,true);
const restored=createHeroVisitStore();restored.visitPath("/category/jewelry",storage,0);equal(restored.getSnapshot("jewelry")!==second,true); // Reload reads session history.
const before=store.getSnapshot("jewelry");store.visitPath("/category/jewelry",storage,0,true);equal(store.getSnapshot("jewelry")!==before,true); // BFCache restoration.
store.visitPath("/category/shoes",storage,.7);equal(store.getSnapshot("jewelry")!==null,true);equal(data.has("sij:hero:last:v1:shoes"),true);
unsubscribe();const count=notifications;store.visitPath("/category/gifts",storage,.5);equal(notifications,count);
const blocked={getItem:()=>{throw Error("blocked");},setItem:()=>{throw Error("blocked");}};
for(const persistence of [null,blocked,{getItem:()=>"corrupt-json",setItem:()=>{}}]){
 const fallback=createHeroVisitStore();fallback.visitPath("/category/audio",persistence,0);const old=fallback.getSnapshot("audio");fallback.visitPath("/",persistence,0);fallback.visitPath("/category/audio",persistence,0);equal(fallback.getSnapshot("audio")!==old,true);
}
for(const c of categories){
 const relevant=products.filter(p=>p.category===c.slug);
 equal(relevant.length>=3,true);
 equal(existsSync(new URL(`../public/catalog/${c.photo}.jpg`,import.meta.url)),true);
 for(const p of relevant)equal(existsSync(new URL(`../public/catalog/${p.photo}.jpg`,import.meta.url)),true);
 for(const entropy of [0,.2,.4,.6,.8]){const instance=createHeroVisitStore();instance.visitPath(`/category/${c.slug}`,null,entropy);equal(isHeroVariant(instance.getSnapshot(c.slug)),true);}
}
console.log(`PASS: ${checks} assertions — all five layouts reachable, immediate-repeat exclusion, route reentry/reload/back restoration, blocked/corrupt storage, stable rerenders, eight-category assets.`);
