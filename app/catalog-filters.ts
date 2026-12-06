import type { Product } from "./catalog";
export const priceBands = [
  {value:"all",label:"Any price",min:0,max:Infinity},
  {value:"under-3000",label:"Under PKR 3,000",min:0,max:2999},
  {value:"3000-6000",label:"PKR 3,000–6,000",min:3000,max:6000},
  {value:"6000-10000",label:"PKR 6,001–10,000",min:6001,max:10000},
  {value:"over-10000",label:"Over PKR 10,000",min:10001,max:Infinity},
];
export type CustomPrice = { min:number|null; max:number|null };
export function parseCustomPrice(minText:string,maxText:string):{range:CustomPrice|null;error:string|null}{
 const values=[minText.trim(),maxText.trim()];
 const parsed:(number|null)[]=[];
 for(const [index,text] of values.entries()){
  const field=index===0?"Minimum":"Maximum";
  if(text===""){parsed.push(null);continue;}
  if(text.startsWith("-"))return {range:null,error:`${field} price cannot be negative.`};
  if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)||!Number.isFinite(Number(text)))return {range:null,error:`${field} price must be a valid, finite PKR amount (for example, 2500).`};
  parsed.push(Number(text));
 }
 const [min,max]=parsed;
 if(min!==null&&max!==null&&min>max)return {range:null,error:"Minimum price cannot be higher than maximum price."};
 return {range:min===null&&max===null?null:{min,max},error:null};
}
export function customPriceLabel(range:CustomPrice){
 const amount=(value:number)=>value.toLocaleString("en-PK",{maximumFractionDigits:20});
 if(range.min!==null&&range.max!==null)return `PKR ${amount(range.min)}–${amount(range.max)}`;
 if(range.min!==null)return `PKR ${amount(range.min)} and above`;
 if(range.max!==null)return `Up to PKR ${amount(range.max)}`;
 return "Any price";
}
export function filterProducts(items:Product[],types:string[],price:string,search:string,sort:string,custom:CustomPrice|null=null){
 const preset=priceBands.find(b=>b.value===price)??priceBands[0];
 const band=custom?{min:custom.min??0,max:custom.max??Infinity}:preset;
 return items.filter(p=>(types.length===0||types.includes(p.type))&&p.price>=band.min&&p.price<=band.max&&`${p.name} ${p.detail} ${p.type}`.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>sort==="low"?a.price-b.price:sort==="high"?b.price-a.price:sort==="name"?a.name.localeCompare(b.name):0);
}
