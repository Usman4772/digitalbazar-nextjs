export const heroVariants = ["sculpture", "arches", "orbit", "stage", "noir"] as const;
export type HeroVariant = typeof heroVariants[number];
export type HeroStorage = { getItem:(key:string)=>string|null; setItem:(key:string,value:string)=>void };
export function isHeroVariant(value:unknown):value is HeroVariant {
 return typeof value === "string" && (heroVariants as readonly string[]).includes(value);
}
/** Pure selection: entropy is supplied by a browser route-entry effect, never render/SSR. */
export function selectHero(previous:unknown,sample:number):HeroVariant {
 const choices=heroVariants.filter(value=>value!==previous);
 const unit=Number.isFinite(sample)?Math.max(0,Math.min(sample,1-Number.EPSILON)):0;
 return choices[Math.floor(unit*choices.length)];
}
export function createHeroVisitStore(){
 const snapshots=new Map<string,HeroVariant>();
 const listeners=new Set<()=>void>();
 let activePath:string|null=null;
 return {
  subscribe(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};},
  getSnapshot(slug:string){return snapshots.get(slug)??null;},
  visitPath(path:string,storage:HeroStorage|null,sample:number,force=false){
   // Strict Mode and ordinary rerenders must not count as another entry.
   if(path===activePath&&!force)return;
   activePath=path;
   const match=/^\/category\/([^/]+)\/?$/.exec(path);
   if(!match)return;
   const slug=match[1],key=`sij:hero:last:v1:${slug}`;
   let previous:unknown=snapshots.get(slug);
   if(!previous){try{const stored=storage?.getItem(key);if(isHeroVariant(stored))previous=stored;}catch{/* Storage may be blocked. In-memory history still works. */}}
   const variant=selectHero(previous,sample);
   snapshots.set(slug,variant);
   try{storage?.setItem(key,variant);}catch{/* Do not block category discovery. */}
   listeners.forEach(listener=>listener());
  },
 };
}
export const heroVisits=createHeroVisitStore();
