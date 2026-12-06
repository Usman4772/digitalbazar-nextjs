// Reproducible photographic cutouts from existing Unsplash demo assets, not generated artwork.
import sharp from "sharp";
import {writeFile} from "node:fs/promises";
const assets=[
 {slug:"shoes",photo:"photo-1600269452121-4f2416e55c28",rotate:-53,path:"M157.5 229.5 L185.6 210.0 L252.7 187.5 L279.6 164.1 L310.1 144.5 L352.9 125.0 L387.1 127.0 L422.5 147.5 L451.8 169.9 L470.1 207.0 L505.5 243.2 L559.2 271.5 L615.4 272.5 L663.0 270.5 L696.0 290.0 L725.3 313.5 L736.3 350.6 L733.8 407.2 L731.4 461.9 L736.3 502.0 L757.0 564.5 L786.3 633.8 L816.8 696.3 L829.1 750.0 L823.0 791.0 L802.2 819.3 L766.8 843.8 L738.7 840.8 L713.1 826.2 L667.9 784.2 L622.7 741.2 L575.1 693.4 L528.7 644.5 L479.9 597.7 L433.5 551.8 L385.8 503.9 L343.1 462.9 L299.1 418.9 L257.6 375.0 L222.2 336.9 L190.5 300.8 L168.5 267.6 L157.5 246.1Z"},
 {slug:"handbags",photo:"photo-1584917865442-de89df76afd3",dark:true,path:"M95 837 L157 712 185 455 204 381 265 331 298 344 Q410 49 605 227 Q699 305 722 337 L754 333 762 375 812 376 835 462 866 843 170 850 127 863Z M312 359 Q389 125 569 238 Q664 296 698 368Z",rule:"evenodd"},
 {slug:"furniture",photo:"photo-1567538096630-e0c55bd6374c",path:"M260 465 Q300 436 405 441 L581 440 Q704 433 755 459 L739 505 701 627 693 668 662 686 662 763 695 811 682 815 651 775 642 856 611 858 599 784 587 709 409 685 373 797 397 798 401 809 362 805 352 846 320 846 318 764 298 715 308 685 Q267 681 274 638 L284 591Z M414 687 L596 694 614 800 381 799Z",rule:"evenodd"},
 {slug:"clothing",photo:"photo-1434389677669-e08b4cac3105",path:"M173 321 L405 267 477 201 565 248 800 286 848 373 879 512 942 625 887 704 796 742 747 787 657 858 581 929 478 885 406 824 341 798 291 725 166 696 77 635 109 518 141 424Z"},
 {slug:"perfumes",photo:"photo-1541643600914-78b084683601",path:"M311 176 Q482 154 684 170 L683 242 591 270 591 295 596 304 592 349 749 352 786 370 788 839 Q472 862 210 838 L211 372 227 351 395 350 395 301 409 287 411 266 312 246Z"},
 {slug:"audio",photo:"photo-1505740420928-5e560c06d30e",path:"M0 0 H1000 V1000 H0 Z"},
 {slug:"jewelry",photo:"photo-1611591437281-460bfbe1220a",path:"M137 421 Q180 353 464 357 Q708 351 836 417 L853 484 Q816 687 506 737 Q234 713 155 567Z M200 437 Q397 397 666 424 L770 456 Q702 570 497 575 Q290 555 200 437Z",rule:"evenodd"},
 {slug:"gifts",photo:"photo-1513201099705-a9746e1e201f",path:"M126 407 L393 203 402 122 432 74 466 54 494 78 538 217 725 312 856 341 938 378 985 432 979 462 936 454 855 404 798 414 950 736 627 990 357 906 160 610 199 544Z"},
];
const records=[];
for(const a of assets){
 const input=`public/catalog/${a.photo}.jpg`;
 const {width,height}=await sharp(input).metadata();
 const mask=Buffer.from(`<svg width="${width}" height="${height}" viewBox="0 0 1000 1000" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="${a.path}" fill="white" fill-rule="${a.rule??"nonzero"}"/></svg>`);
 let process=sharp(input).ensureAlpha();
 if(a.dark)process=process.greyscale().linear(.42,0);
 const extracted=await process.composite([{input:mask,blend:"dest-in"}]).png().toBuffer();
 let clean=extracted;
 if(a.slug==="gifts"||a.slug==="audio"){
  const {data,info}=await sharp(extracted).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let i=0;i<data.length;i+=4){
   const r=data[i],g=data[i+1],b=data[i+2];
   if(a.slug==="gifts"&&Math.max(r,g,b)-Math.min(r,g,b)<26&&Math.min(r,g,b)>130)data[i+3]=0;
   if(a.slug==="audio"&&r>80&&g>50&&r>g*.9&&g>b*1.45&&r>b*1.8)data[i+3]=0;
  }
  clean=await sharp(data,{raw:{width:info.width,height:info.height,channels:4}}).png().toBuffer();
 }
 const trimmed=await sharp(clean).trim().toBuffer();
 await sharp(trimmed).rotate(a.rotate??0,{background:{r:0,g:0,b:0,alpha:0}}).resize(800,800,{fit:"contain",background:{r:0,g:0,b:0,alpha:0}}).png().toFile(`public/worlds/${a.slug}.png`);
 records.push({file:`${a.slug}.png`,source:`https://images.unsplash.com/${a.photo}`,localSource:input,transform:`Manual silhouette mask, transparent padding${a.rotate?", rotation":""}${a.dark?", charcoal monochrome treatment":""}. Illustrative category artwork only.`});
 console.log(`${a.slug}: transparent category artwork saved`);
}
await writeFile('public/worlds/sources.json',JSON.stringify({usage:'Existing demo photography, locally isolated for category navigation. No inventory, authenticity or supplier/brand relationship implied.',images:records},null,2));
