export type Product = { id: string; name: string; detail: string; price: number; photo: string; type: string; category: string };
export const categories = [
  {slug:"shoes", name:"Shoes", line:"Find your stride.", description:"Everyday sneakers, easy slip-ons and the pairs that take you somewhere new.", photo:"photo-1542291026-7eec264c27ff", color:"#a94430", mood:"MOVEMENT, REIMAGINED", tags:["Sneakers","Casual","Everyday"]},
  {slug:"handbags", name:"Bags & handbags", line:"Carry a little character.", description:"From the daily carry to your going-out companion. Find a bag that feels like you.", photo:"photo-1548036328-c9fa89d128fa", color:"#776047", mood:"TAKE YOUR WORLD WITH YOU", tags:["Handbags","Backpacks","Totes"]},
  {slug:"furniture", name:"Furniture & home", line:"Make yourself at home.", description:"Considered shapes, softer corners and pieces that make your space your own.", photo:"photo-1600210492486-724fe5c67fb0", color:"#526450", mood:"ROOM FOR SOMETHING GOOD", tags:["Seating","Lighting","Decor"]},
  {slug:"clothing", name:"Clothing", line:"Dress like yourself.", description:"The layers you live in. Explore relaxed silhouettes and wardrobe possibilities.", photo:"photo-1445205170230-053b83016050", color:"#71615e", mood:"YOUR EVERYDAY, WELL DRESSED", tags:["Knitwear","Essentials","Outerwear"]},
  {slug:"perfumes", name:"Perfumes", line:"Leave a little mystery.", description:"Warm woods, fresh mornings, soft florals. A world of scents to make your own.", photo:"photo-1541643600914-78b084683601", color:"#714346", mood:"AN INVISIBLE SIGNATURE", tags:["Woody","Floral","Fresh"]},
  {slug:"audio", name:"Tech & audio", line:"Find your frequency.", description:"Headphones, compact sound and little upgrades for your everyday soundtrack.", photo:"photo-1505740420928-5e560c06d30e", color:"#695c35", mood:"A WORLD OF YOUR OWN", tags:["Headphones","Earbuds","Speakers"]},
  {slug:"jewelry", name:"Jewelry & accessories", line:"Little things. Lasting sparkle.", description:"Rings, bracelets, necklaces and earrings. Thoughtful details that make an everyday look your own.", photo:"photo-1515562141207-7a88fb7ce338", color:"#64584c", mood:"THE FINISHING TOUCH", tags:["Rings","Bracelets","Necklaces","Earrings"]},
  {slug:"gifts", name:"Gifts", line:"Make their day.", description:"A small gesture. A big smile. Discover gift boxes, thoughtful keepsakes and little reasons to celebrate.", photo:"photo-1549465220-1a8b9238cd48", color:"#855354", mood:"A LITTLE JOY, WRAPPED UP", tags:["Gift boxes","Gift sets","Personal gifts"]},
];
const items: Record<string, [string,string,number,string,string][]> = {
 shoes:[
 ["Red track sneakers","Red · Sizes 36–44",5800,"photo-1542291026-7eec264c27ff","Sneakers"],
 ["Everyday low-top sneakers","Warm orange · Sizes 37–43",4900,"photo-1549298916-b41d501d3772","Everyday"],
 ["Street-style trainers","Neutral tones · Sizes 36–44",6500,"photo-1600269452121-4f2416e55c28","Sneakers"],
 ["Classic casual shoes","Everyday fit · Sizes 38–44",4200,"photo-1560343090-f0409e92791a","Casual"]],
 handbags:[
 ["Structured everyday handbag","Warm brown · Medium",4600,"photo-1548036328-c9fa89d128fa","Handbags"],
 ["Adventure daypack","Everyday carry · 18 L",3200,"photo-1553062407-98eeb64c6a62","Backpacks"],
 ["Minimal leather carryall","Soft leather look · Large",5900,"photo-1584917865442-de89df76afd3","Totes"],
 ["City shoulder bag","Compact shape · Adjustable strap",3800,"photo-1559563458-527698bf5295","Handbags"]],
 furniture:[
 ["Lounge accent chair","Soft upholstery · Single seat",24500,"photo-1567538096630-e0c55bd6374c","Seating"],
 ["Sculptural side chair","Natural finish · Single seat",18900,"photo-1598300042247-d088f8ab3a91","Seating"],
 ["Warm light pendant","Soft ambient light · Ceiling mount",6800,"photo-1507473885765-e6ed057f782c","Lighting"],
 ["Ceramic table piece","Hand-finished look · 24 cm",2450,"photo-1578749556568-bc2c40e68b61","Decor"]],
 clothing:[
 ["Soft-knit everyday sweater","Earth tones · S–XL",3200,"photo-1434389677669-e08b4cac3105","Knitwear"],
 ["Everyday cotton tee","Soft cotton · S–XXL",1850,"photo-1521572163474-6864f9cf17ab","Essentials"],
 ["The denim layer","Classic blue · S–XL",5900,"photo-1543076447-215ad9ba6923","Outerwear"],
 ["Relaxed wardrobe edit","Neutral palette · S–XL",2850,"photo-1489987707025-afc232f7ea0f","Essentials"]],
 perfumes:[
 ["Amber & wood","Eau de parfum · 50 ml",4200,"photo-1541643600914-78b084683601","Woody"],
 ["Soft petals","Floral eau de parfum · 50 ml",3650,"photo-1594035910387-fea47794261f","Floral"],
 ["Morning air","Fresh eau de parfum · 75 ml",5100,"photo-1615634260167-c8cdede054de","Fresh"],
 ["After hours","Warm woody blend · 50 ml",4800,"photo-1587017539504-67cfbddac569","Woody"]],
 audio:[
 ["Studio over-ear headphones","Wireless · Warm yellow",6900,"photo-1505740420928-5e560c06d30e","Headphones"],
 ["Everyday wireless headphones","Over-ear · Deep black",5400,"photo-1583394838336-acd977736f90","Headphones"],
 ["Pocket wireless earbuds","Charging case · White",3900,"photo-1606220945770-b5b6c2c55bf1","Earbuds"],
 ["Portable room speaker","Compact sound · Wireless",7200,"photo-1608043152269-423dbba4e7e1","Speakers"]],
 jewelry:[
 ["Everyday stacking ring","Gold-tone look · Adjustable",1800,"photo-1605100804763-247f67b3557e","Rings"],
 ["Sparkle-link bracelet","Gold-tone look · Linked detail",2400,"photo-1611591437281-460bfbe1220a","Bracelets"],
 ["Layered necklace edit","Gold-tone look · Layered",3200,"photo-1515562141207-7a88fb7ce338","Necklaces"],
 ["Statement earrings","Sculptural detail · A pair",2100,"photo-1617038220319-276d3cfab638","Earrings"]],
 gifts:[
 ["The little celebration box","Wrapped gift selection · Sample set",3500,"photo-1549465220-1a8b9238cd48","Gift boxes"],
 ["Just because gift set","Thoughtful little surprises · Sample set",4800,"photo-1513201099705-a9746e1e201f","Gift sets"],
 ["A personal little gesture","Keepsake gift · Sample selection",2200,"photo-1513885535751-8b9238bd345a","Personal gifts"],
 ["The special occasion box","Celebration-ready · Sample selection",6200,"photo-1607344645866-009c320b63e0","Gift boxes"]],
};
export const products: Product[] = Object.entries(items).flatMap(([category, rows]) => rows.map(([name,detail,price,photo,type],i) => ({id:`${category}-${i}`,name,detail,price,photo,type,category})));
export const money = (price:number) => `PKR ${price.toLocaleString("en-PK")}`;
export const image = (photo:string) => `/catalog/${photo}.jpg`;
