// Run with: node tests/catalog-filters.test.mjs (no browser or added test dependency).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module from "node:module";
import ts from "typescript";
function load(file) {
 const compiled=ts.transpileModule(readFileSync(new URL(file,import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const compiledModule=new Module(file);
 compiledModule._compile(compiled,file);
 return compiledModule.exports;
}
const {parseCustomPrice,customPriceLabel,filterProducts,priceBands}=load("../app/catalog-filters.ts");
const {categories,products}=load("../app/catalog.ts");
let assertions=0;
function equal(actual,expected){assert.deepEqual(actual,expected);assertions++;}
for(const [min,max,range] of [["","",null],["  "," ",null],["0","",{min:0,max:null}],["","0",{min:null,max:0}],["1000","",{min:1000,max:null}],["","5000",{min:null,max:5000}],["1000","5000",{min:1000,max:5000}],["2500","2500",{min:2500,max:2500}],[" 0 "," 5000 ",{min:0,max:5000}],[".50","2500.75",{min:.5,max:2500.75}]]){
 equal(parseCustomPrice(min,max),{range,error:null});
}
for(const [min,max] of [["-1",""],["","-5"],["abc",""],["","NaN"],["Infinity",""],["","Infinity"],["1e309",""],["9".repeat(400),""],["1,000",""],["3000","2000"],["12.3.4",""],["","25abc"]]){
 const result=parseCustomPrice(min,max);equal(result.range,null);equal(typeof result.error,"string");
}
equal(customPriceLabel({min:0,max:null}),"PKR 0 and above");
equal(customPriceLabel({min:null,max:0}),"Up to PKR 0");
equal(customPriceLabel({min:1000,max:5000}),"PKR 1,000–5,000");
equal(customPriceLabel({min:2500,max:2500}),"PKR 2,500–2,500");
const synthetic=[0,999,1000,2500,5000,5001].map(price=>({id:String(price),name:`Item ${price}`,detail:"sample",type:"Example",price,photo:"",category:"test"}));
const prices=(min,max)=>filterProducts(synthetic,[],"custom","","low",parseCustomPrice(min,max).range).map(p=>p.price);
equal(prices("1000","5000"),[1000,2500,5000]); // Both boundaries inclusive.
equal(prices("","0"),[0]);
equal(prices("0",""),[0,999,1000,2500,5000,5001]);
equal(prices("2500",""),[2500,5000,5001]);
equal(prices("","2500"),[0,999,1000,2500]);
equal(prices("2500","2500"),[2500]);
equal(filterProducts(synthetic,[],"under-3000","","low",null).map(p=>p.price),[0,999,1000,2500]); // Preset selection clears custom.
const applied=parseCustomPrice("1000","5000").range;
parseCustomPrice("6000","1000");
equal(filterProducts(synthetic,[],"custom","","low",applied).map(p=>p.price),[1000,2500,5000]); // Invalid drafts do not mutate applied range.
equal(filterProducts(synthetic,[],"all","","low",parseCustomPrice("","").range).length,6); // Empty apply clears limits.
equal(filterProducts(synthetic,[],"custom","ITEM 2500","high",applied).map(p=>p.price),[2500]);
for(const c of categories){
 const items=products.filter(p=>p.category===c.slug);
 equal(items.length,4);
 for(const tag of c.tags){equal(filterProducts(items,[tag],"custom","","featured",{min:0,max:null}).every(p=>p.type===tag),true);}
 for(const band of priceBands){equal(filterProducts(items,[],band.value,"","featured").every(p=>p.price>=band.min&&p.price<=band.max),true);}
 equal(filterProducts(items,[],"custom","","low",{min:0,max:10000}).map(p=>p.price),items.filter(p=>p.price<=10000).map(p=>p.price).sort((a,b)=>a-b));
 equal(filterProducts(items,[],"all","missing-product-xyz","featured").length,0);
}
console.log(`PASS: ${assertions} assertions — custom price validation, inclusive bounds, zero/empty values, invalid draft safety, labels, preset reset and all 8 worlds.`);
