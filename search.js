import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const sw = (localStorage.getItem("zune_language") || "sw") !== "en";
const state = {
  query: new URLSearchParams(location.search).get("q") || "",
  tab: "all", view: "grid", sort: "relevance",
  products: [], stores: [], categories: [], ratings: new Map(),
  visibleProducts: [], compare: [], filters: {}, remoteMatches: [], remoteQuery: "", remoteStores: [], remoteStoreQuery: "", visibleCount: 30,
  user: null, historyKey: "zune_search_history:guest",
  catalogReady: false, currentMatches: [], sponsoredProducts: [], sponsoredStores: [], sponsoredCampaignIds: new Set(), scannerStream: null, scannerFrame: 0
};
const money = value => new Intl.NumberFormat(sw ? "sw-TZ" : "en-TZ").format(Number(value||0)) + " TSh";
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normalize = value => String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu," ").replace(/\s+/g," ").trim();
const imageOf = p => p.image_url || (Array.isArray(p.image_urls)?p.image_urls[0]:"") || "";
const discountOf = p => Math.max(0,Math.min(100,Number(p.discount_percent||0)));
const finalPrice = p => Number(p.price||0) * (1-discountOf(p)/100);
const storeFor = p => state.stores.find(s=>String(s.owner_id)===String(p.vendor_id));
const ratingFor = id => state.ratings.get(String(id)) || {average:0,count:0};
const toast = message => {const el=$("#zs-toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);};

function historyRead(){try{return JSON.parse(localStorage.getItem(state.historyKey)||"[]").filter(x=>typeof x==="string");}catch(_){return[];}}
function historySave(q){const value=String(q||"").trim();if(value.length<2)return;const rows=[value,...historyRead().filter(x=>normalize(x)!==normalize(value))];try{localStorage.setItem(state.historyKey,JSON.stringify(rows));}catch(_){toast("Kumbukumbu ya kifaa imejaa.");}}
function historyRender(){
 const host=$("#zs-history"),rows=historyRead();
 host.innerHTML=rows.length?rows.slice(0,14).map(q=>'<button type="button" class="zs-chip" data-run-query="'+esc(q)+'">◷ '+esc(q)+'</button>').join(""):'<span class="zs-muted">Utafutaji wako utaonekana hapa.</span>';
}
function discoveryRender(){
 historyRender();
 const cats=state.categories.slice(0,12);
 $("#zs-popular-categories").innerHTML=cats.length?cats.map(c=>'<button type="button" class="zs-chip" data-run-query="'+esc(c.name)+'">'+esc(c.name)+'</button>').join(""):'<span class="zs-muted">Makundi yatapatikana baada ya data kupakiwa.</span>';
 const ideas=["Simu za bei nafuu","Viatu vya michezo","Friji","Laptop","Nguo za watoto","Samani za nyumbani"];
 $("#zs-trending").innerHTML=ideas.map(q=>'<button type="button" class="zs-chip" data-run-query="'+esc(q)+'">✦ '+esc(q)+'</button>').join("");
}
function rankScore(product,q){
 const hay=normalize([product.title,product.brand,product.category,product.description,product.sku,product.barcode].join(" "));
 const title=normalize(product.title),brand=normalize(product.brand),query=normalize(q);
 const tokens=query.split(" ").filter(Boolean);
 let score=0;
 if(title===query)score+=100;
 if(title.includes(query))score+=55;
 if(brand&&brand===query)score+=70;
 if(brand&&brand.includes(query))score+=35;
 for(const token of tokens){if(title.includes(token))score+=12;if(brand.includes(token))score+=11;if(normalize(product.category).includes(token))score+=7;if(hay.includes(token))score+=2;}
 return score;
}
function getMatches(q){
 const query=normalize(q);
 if(!query)return [...state.products];
 const indexed=state.remoteQuery===String(q||"").trim()&&state.remoteMatches.length>0;
 const source=indexed?state.remoteMatches:state.products;
 return source.map(p=>({...p,__score:rankScore(p,query)})).filter(p=>indexed||p.__score>0).sort((a,b)=>b.__score-a.__score);
}
function applyFilters(rows){
 const f=state.filters;
 return rows.filter(p=>{
  const s=storeFor(p),r=ratingFor(p.id),price=finalPrice(p);
  if(f.min&&price<Number(f.min))return false;
  if(f.max&&price>Number(f.max))return false;
  if(f.category&&String(p.category_id||"")!==f.category)return false;
  if(Array.isArray(f.categoryIds)&&f.categoryIds.length&&!f.categoryIds.includes(String(p.category_id||"")))return false;
  if(f.brand&&!normalize(p.brand).includes(normalize(f.brand)))return false;
  if(f.store&&String(p.vendor_id)!==f.store)return false;
  if(f.location&&!normalize([s?.region,s?.district,s?.address].join(" ")).includes(normalize(f.location)))return false;
  if(f.rating&&r.average<Number(f.rating))return false;
  if(f.discount&&!discountOf(p))return false;
  if(f.stock&&Number(p.stock_quantity||0)<=0)return false;
  if(f.condition&&String(p.condition||"new")!==f.condition)return false;
  return true;
 });
}
function sortProducts(rows){
 const list=[...rows];
 switch(state.sort){
  case "newest":return list.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  case "price_low":return list.sort((a,b)=>finalPrice(a)-finalPrice(b));
  case "price_high":return list.sort((a,b)=>finalPrice(b)-finalPrice(a));
  case "popular":return list.sort((a,b)=>ratingFor(b.id).count-ratingFor(a.id).count);
  case "rating":return list.sort((a,b)=>ratingFor(b.id).average-ratingFor(a.id).average);
  case "discount":return list.sort((a,b)=>discountOf(b)-discountOf(a));
  case "best_selling":return list.sort((a,b)=>Number(b.sales_count||b.sold_count||0)-Number(a.sales_count||a.sold_count||0));
  default:return list.sort((a,b)=>(b.__score||0)-(a.__score||0));
 }
}
function productCard(p){
 const s=storeFor(p),r=ratingFor(p.id),price=finalPrice(p),image=imageOf(p),old=Number(p.price||0);
 return '<article class="zs-product-card" data-product-card="'+esc(p.id)+'"><div class="zs-product-media">'+(image?'<img src="'+esc(image)+'" alt="'+esc(p.title)+'" loading="lazy" onerror="this.style.display=\'none\'">':'<span class="zs-empty-icon">▧</span>')+(discountOf(p)?'<span class="zs-product-badge">-'+Math.round(discountOf(p))+'%</span>':'')+'</div><div class="zs-product-info"><strong class="zs-product-title">'+esc(p.title)+'</strong><div class="zs-product-price">'+money(price)+(old>price?'<del class="zs-product-old">'+money(old)+'</del>':'')+'</div><div class="zs-product-store">'+esc(s?.store_name||"ZUNE Store")+'</div><div class="zs-product-meta"><span>'+(r.average?'★ '+r.average.toFixed(1):'☆ —')+'</span><span>'+(Number(p.stock_quantity)>0?'In stock':'Out of stock')+'</span></div></div><div class="zs-card-actions"><button type="button" data-quick="'+esc(p.id)+'">Quick View</button><button type="button" data-favorite="'+esc(p.id)+'">♡</button><button type="button" data-compare="'+esc(p.id)+'">⇄</button><button type="button" class="primary" data-add-cart="'+esc(p.id)+'">＋</button></div></article>';
}
function storeCard(s){
 return '<button type="button" class="zs-store-card" data-open-store="'+esc(s.owner_id)+'">'+(s.logo_url?'<img src="'+esc(s.logo_url)+'" alt="" loading="lazy">':'<span class="zs-category-card-icon">Ⓩ</span>')+'<span><strong>'+esc(s.store_name)+'</strong><small>'+esc([s.category,s.region,s.district].filter(Boolean).join(" · ")||"ZUNE Store")+'</small></span></button>';
}
function categoryCard(c){
 return '<button type="button" class="zs-category-card" data-run-query="'+esc(c.name)+'">'+(c.image_url?'<img src="'+esc(c.image_url)+'" alt="" loading="lazy">':'<span class="zs-category-card-icon">▦</span>')+'<span><strong>'+esc(c.name)+'</strong><small>Angalia bidhaa</small></span></button>';
}
function brandCard(brand,count){
 return '<button type="button" class="zs-brand-card" data-run-query="'+esc(brand)+'"><span class="zs-category-card-icon">✦</span><span><strong>'+esc(brand)+'</strong><small>'+count+' bidhaa</small></span></button>';
}
function filteredStores(){
 const q=normalize(state.query);if(state.remoteStoreQuery===state.query&&state.remoteStores.length)return state.remoteStores;
 return state.stores.filter(s=>!q||normalize([s.store_name,s.description,s.category,s.region,s.district].join(" ")).includes(q));
}
function filteredCategories(){
 const q=normalize(state.query);return state.categories.filter(c=>!q||normalize([c.name,c.slug,c.description].join(" ")).includes(q));
}
function filteredBrands(){
 const map=new Map();state.products.forEach(p=>{const b=String(p.brand||"").trim();if(b)map.set(b,(map.get(b)||0)+1);});
 const q=normalize(state.query);return [...map.entries()].filter(([b])=>!q||normalize(b).includes(q)).sort((a,b)=>b[1]-a[1]);
}
function render(){
 const q=state.query.trim();$("#zs-discovery").hidden=!!q;$("#zs-results-section").hidden=!q;
 $("#zs-results-title").textContent=q?'“'+q+'”':"Matokeo";
 const productRows=sortProducts(applyFilters(getMatches(q)));
 state.currentMatches=productRows;
 const stores=filteredStores(),categories=filteredCategories(),brands=filteredBrands();
 const allCount=productRows.length+stores.length+categories.length+brands.length;
 $("#zs-results-count").textContent=allCount+" matokeo yanayolingana";
 $("#zs-sort").value=state.sort;
 $$("#zs-tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===state.tab));
 const host=$("#zs-results");host.className="zs-product-grid"+(state.view==="list"?" list":"");
 let html="";
 if(state.tab==="all"||state.tab==="products")html+=renderSearchSponsored();
 if(state.tab==="all"||state.tab==="products")html+=productRows.slice(0,state.visibleCount).map(productCard).join("");
 if(state.tab==="all"||state.tab==="stores")html+=state.sponsoredStores.map(renderSponsoredStoreCard).join("")+stores.slice(0,60).map(storeCard).join("");
 if(state.tab==="all"||state.tab==="categories")html+=categories.slice(0,60).map(categoryCard).join("");
 if(state.tab==="all"||state.tab==="brands")html+=brands.slice(0,60).map(([b,n])=>brandCard(b,n)).join("");
 host.innerHTML=html;
 bindSearchAdClicks();
 const canLoadMore=(state.tab==="all"||state.tab==="products")&&productRows.length>state.visibleCount;
 $("#zs-load-more").hidden=!canLoadMore;
 const noRows=!html;
 $("#zs-empty").hidden=!noRows;
 
 if(noRows){
  const tokens=q.split(/\s+/).filter(x=>x.length>2);
  $("#zs-recovery").innerHTML=[...new Set(tokens)].map(x=>'<button type="button" data-run-query="'+esc(x)+'">'+esc(x)+'</button>').join("");
 }
 renderActiveFilters();
}
function renderActiveFilters(){
 const labels=[];
 for(const [k,v] of Object.entries(state.filters)){if(v&&v!==false)labels.push([k,v]);}
 $("#zs-active-filters").innerHTML=labels.map(([k,v])=>'<button type="button" data-clear-filter="'+esc(k)+'">'+esc(k)+': '+esc(v)+' ×</button>').join("");
}
function renderFilterOptions(){
 $("#zs-category-filter").innerHTML='<option value="">Makundi yote</option>'+state.categories.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join("");
 $("#zs-store-filter").innerHTML='<option value="">Stores zote</option>'+state.stores.map(s=>'<option value="'+esc(s.owner_id)+'">'+esc(s.store_name)+'</option>').join("");
}
function openFilter(){
 const f=state.filters;
 $("#zs-min-price").value=f.min||"";$("#zs-max-price").value=f.max||"";
 $("#zs-category-filter").value=f.category||"";$("#zs-brand-filter").value=f.brand||"";
 $("#zs-store-filter").value=f.store||"";$("#zs-location-filter").value=f.location||"";
 $("#zs-rating-filter").value=f.rating||"0";$("#zs-condition-filter").value=f.condition||"";
 $("#zs-discount-filter").checked=!!f.discount;$("#zs-stock-filter").checked=!!f.stock;
 $("#zs-filter-overlay").hidden=false;
}
function closeOverlay(id){$(id).hidden=true;}
function quickView(id){
 const p=state.products.find(x=>String(x.id)===String(id));if(!p)return;
 const s=storeFor(p),r=ratingFor(id),image=imageOf(p);
 $("#zs-quick-view").innerHTML='<section class="zs-modal" role="dialog" aria-modal="true"><div class="zs-sheet-head"><span class="zs-section-kicker">ZUNE PRODUCT VIEW</span><button type="button" class="zs-close" data-close-overlay>×</button></div>'+(image?'<img class="zs-modal-image" src="'+esc(image)+'" alt="'+esc(p.title)+'">':'')+'<h2>'+esc(p.title)+'</h2><strong class="zs-product-price">'+money(finalPrice(p))+'</strong><p>'+esc(p.description||"Maelezo ya bidhaa hayajaongezwa.")+'</p><p><b>Store:</b> '+esc(s?.store_name||"ZUNE Store")+' · <b>Rating:</b> '+(r.average?r.average.toFixed(1)+" / 5":"Haijakadiriwa")+' · <b>Stock:</b> '+Number(p.stock_quantity||0)+'</p><div class="zs-modal-actions"><button class="primary" data-add-cart="'+esc(p.id)+'">Add to Cart</button><button data-favorite="'+esc(p.id)+'">♡ Favorite</button><button data-compare="'+esc(p.id)+'">Compare</button><button data-share="'+esc(p.id)+'">Share</button><button data-save-later="'+esc(p.id)+'">Save for Later</button></div></section>';
 $("#zs-quick-view").hidden=false;
}
function addCart(id){
 const p=state.products.find(x=>String(x.id)===String(id));if(!p)return;
 if(Number(p.stock_quantity||0)<=0){toast("Bidhaa haipo stokini kwa sasa.");return;}
 if(!state.user){toast("Ingia kwenye akaunti ili kuhifadhi kikapu chako.");return;}
 const key="zune_cart:"+state.user.id;let items=[];try{items=JSON.parse(localStorage.getItem(key)||"[]");}catch(_){}
 const row=items.find(x=>String(x.productId)===String(id));if(row)row.quantity=Math.min(99,Number(row.quantity||1)+1);else items.push({productId:String(id),quantity:1});
 localStorage.setItem(key,JSON.stringify(items));toast("Bidhaa imeongezwa kwenye kikapu.");
}
function toggleFavorite(id){
 if(!state.user){toast("Ingia ili kuhifadhi Favorites zako.");return;}
 const key="zune_favorites:"+state.user.id;let rows=[];try{rows=JSON.parse(localStorage.getItem(key)||"[]");}catch(_){}
 const value=String(id);const exists=rows.includes(value);rows=exists?rows.filter(x=>x!==value):[value,...rows];
 localStorage.setItem(key,JSON.stringify(rows));toast(exists?"Imeondolewa kwenye Favorites.":"Imeongezwa kwenye Favorites.");
}
function saveLater(id){
 if(!state.user){toast("Ingia ili kuhifadhi bidhaa.");return;}
 const key="zune_saved_for_later:"+state.user.id;let rows=[];try{rows=JSON.parse(localStorage.getItem(key)||"[]");}catch(_){}
 if(!rows.includes(String(id)))rows.push(String(id));localStorage.setItem(key,JSON.stringify(rows));toast("Bidhaa imehifadhiwa kwa baadaye.");
}
function addCompare(id){
 if(state.compare.includes(String(id))){toast("Bidhaa tayari ipo kwenye Compare.");return;}
 if(state.compare.length>=5){toast("Unaweza kulinganisha bidhaa zisizozidi 5.");return;}
 state.compare.push(String(id));toast("Bidhaa imeongezwa kwenye Compare ("+state.compare.length+"/5).");
 if(state.compare.length>=2)renderCompare();
}
function renderCompare(){
 const rows=state.compare.map(id=>state.products.find(p=>String(p.id)===id)).filter(Boolean);if(rows.length<2)return;
 const fields=[["Bei",p=>money(finalPrice(p))],["Brand",p=>p.brand||"—"],["Category",p=>p.category||"—"],["Condition",p=>p.condition==="used"?"Used":"New"],["Stock",p=>Number(p.stock_quantity||0)],["Store",p=>storeFor(p)?.store_name||"—"],["Rating",p=>ratingFor(p.id).average.toFixed(1)]];
 $("#zs-compare-view").innerHTML='<section class="zs-modal" role="dialog" aria-modal="true"><div class="zs-sheet-head"><div><span class="zs-section-kicker">ADVANCED COMPARISON</span><h2>Linganisha bidhaa</h2></div><button type="button" class="zs-close" data-close-overlay>×</button></div><table class="zs-compare-table"><thead><tr><th>Kipengele</th>'+rows.map(p=>'<th>'+esc(p.title)+'</th>').join("")+'</tr></thead><tbody>'+fields.map(([name,fn])=>'<tr><th>'+name+'</th>'+rows.map(p=>'<td>'+esc(fn(p))+'</td>').join("")+'</tr>').join("")+'</tbody></table><div class="zs-modal-actions"><button data-close-overlay>Funga</button><button id="zs-clear-compare">Ondoa zote</button></div></section>';
 $("#zs-compare-view").hidden=false;
}
async function shareProduct(id){
 const p=state.products.find(x=>String(x.id)===String(id));if(!p)return;
 const url=location.origin+location.pathname+"?q="+encodeURIComponent(p.title);
 try{if(navigator.share)await navigator.share({title:p.title,text:"Angalia bidhaa hii ZUNE Marketplace",url});else{await navigator.clipboard.writeText(url);toast("Kiungo kimenakiliwa.");}}catch(_){}
}
function openScanner(){
 const host=$("#zs-scanner-view");
 host.innerHTML='<section class="zs-modal" role="dialog" aria-modal="true"><div class="zs-sheet-head"><div><span class="zs-section-kicker">SMART BARCODE & QR</span><h2>Scanner ya ZUNE</h2></div><button type="button" class="zs-close" data-close-overlay>×</button></div><div class="zs-scanner-frame"><video id="zs-scanner-video" class="zs-scanner-video" autoplay muted playsinline></video></div><p id="zs-scanner-status">Elekeza kamera kwenye barcode au QR code.</p><label class="zs-filter-grid"><span>Au ingiza barcode</span><input id="zs-barcode-manual" inputmode="numeric" placeholder="EAN / UPC / SKU"></label><div class="zs-modal-actions"><button id="zs-barcode-search" class="primary">Tafuta barcode</button><button data-close-overlay>Funga</button></div></section>';
 host.hidden=false;
 startScanner();
}
async function startScanner(){
 const video=$("#zs-scanner-video"),status=$("#zs-scanner-status");if(!video)return;
 if(!("BarcodeDetector" in window)){status.textContent="Kamera ya barcode haijaungwa mkono na kivinjari hiki. Ingiza namba ya barcode hapo chini.";return;}
 try{
  const detector=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128","code_39","qr_code","itf"]});
  state.scannerStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
  video.srcObject=state.scannerStream;await video.play();
  const scan=async()=>{if($("#zs-scanner-view").hidden||!video.srcObject)return;try{const codes=await detector.detect(video);if(codes.length){stopScanner();await lookupBarcode(codes[0].rawValue);return;}}catch(e){console.warn("Barcode scan:",e);}state.scannerFrame=requestAnimationFrame(scan);};
  state.scannerFrame=requestAnimationFrame(scan);
 }catch(error){status.textContent="Kamera haikupatikana. Ruhusu camera au ingiza barcode mwenyewe.";}
}
function stopScanner(){
 if(state.scannerFrame)cancelAnimationFrame(state.scannerFrame);state.scannerFrame=0;
 state.scannerStream?.getTracks().forEach(t=>t.stop());state.scannerStream=null;
 const video=$("#zs-scanner-video");if(video)video.srcObject=null;
}
async function lookupBarcode(code){
 const value=String(code||"").trim();if(!value)return toast("Ingiza barcode kwanza.");
 let lookup=value,qrProductId="";
 try{const url=new URL(value);lookup=url.searchParams.get("barcode")||url.searchParams.get("sku")||url.searchParams.get("code")||value;const candidate=url.searchParams.get("id")||url.searchParams.get("product");if(candidate&&/^[0-9a-f-]{36}$/i.test(candidate))qrProductId=candidate;}catch(_){}
 let product=null;
 if(qrProductId){const byId=await supabase.from("products").select("*").eq("id",qrProductId).eq("moderation_status","approved").is("removed_at",null).maybeSingle();if(!byId.error)product=byId.data||null;}
 if(!product){
  const byBarcode=await supabase.from("products").select("*").eq("barcode",lookup).eq("moderation_status","approved").is("removed_at",null).limit(1);
  if(byBarcode.error){toast("Imeshindikana kutafuta barcode. Jaribu tena.");return;}
  product=byBarcode.data?.[0]||null;
 }
 if(!product){
  const bySku=await supabase.from("products").select("*").eq("sku",lookup).eq("moderation_status","approved").is("removed_at",null).limit(1);
  if(!bySku.error)product=bySku.data?.[0]||null;
 }
 if(!product){
  const variant=await supabase.from("product_variants").select("product_id").eq("barcode",lookup).eq("is_active",true).maybeSingle();
  if(variant.data?.product_id){const cached=state.products.find(p=>String(p.id)===String(variant.data.product_id));if(cached)product=cached;else{const fetched=await supabase.from("products").select("*").eq("id",variant.data.product_id).eq("moderation_status","approved").is("removed_at",null).maybeSingle();if(!fetched.error)product=fetched.data||null;}}
 }
 closeOverlay("#zs-scanner-view");
 await recordSearchEvent(lookup,"barcode",product?1:0,0);
 if(product){state.query=product.title;$("#zs-query").value=product.title;historySave(product.title);render();quickView(product.id);}
 else{state.query=lookup;$("#zs-query").value=lookup;render();toast("Barcode au QR haijaunganishwa na bidhaa ya ZUNE.");}
}
function openVisualPicker(){$("#zs-image-file").click();}
function descriptor(image){
 const canvas=document.createElement("canvas");canvas.width=24;canvas.height=24;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,0,0,24,24);
 const data=ctx.getImageData(0,0,24,24).data;let r=0,g=0,b=0,gray=[];
 for(let y=0;y<6;y++)for(let x=0;x<6;x++){let rr=0,gg=0,bb=0,n=0;for(let yy=0;yy<4;yy++)for(let xx=0;xx<4;xx++){const i=(((y*4+yy)*24)+(x*4+xx))*4;rr+=data[i];gg+=data[i+1];bb+=data[i+2];n++;}rr/=n;gg/=n;bb/=n;r+=rr;g+=gg;b+=bb;gray.push(.299*rr+.587*gg+.114*bb);}
 const avg=gray.reduce((a,v)=>a+v,0)/gray.length;return {bits:gray.map(v=>v>avg?1:0),color:[r/36,g/36,b/36]};
}
function distance(a,b){let d=0;for(let i=0;i<a.bits.length;i++)if(a.bits[i]!==b.bits[i])d++;return d/36*.8+Math.sqrt(a.color.reduce((n,v,i)=>n+(v-b.color[i])**2,0))/441.67*.2;}
async function visualSearch(file){
 if(!file)return;const url=URL.createObjectURL(file);
 try{
  const uploaded=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{try{resolve(descriptor(img));}catch(e){reject(e);}};img.onerror=reject;img.src=url;});
  const matches=[];
  for(const p of state.products.slice(0,120)){const image=imageOf(p);if(!image)continue;try{const candidate=await new Promise((resolve,reject)=>{const img=new Image();img.crossOrigin="anonymous";img.onload=()=>{try{resolve(descriptor(img));}catch(e){reject(e);}};img.onerror=reject;img.src=image;});matches.push({p,score:distance(uploaded,candidate)});}catch(_){}}
  matches.sort((a,b)=>a.score-b.score);
  state.query="";$("#zs-query").value="";$("#zs-discovery").hidden=true;$("#zs-results-section").hidden=false;
  state.tab="products";state.currentMatches=matches.slice(0,15).map(x=>({...x.p,__score:1-x.score}));state.sort="relevance";
  $("#zs-results-title").textContent="Bidhaa zinazofanana na picha";
  $("#zs-results-count").textContent=state.currentMatches.length+" zinazofanana zaidi";
  $("#zs-results").className="zs-product-grid";$("#zs-results").innerHTML=state.currentMatches.map(productCard).join("");
  $("#zs-empty").hidden=!!state.currentMatches.length;$("#zs-tabs").hidden=true;
  await recordSearchEvent("visual image search","visual",state.currentMatches.length,0);
 }catch(error){toast("Picha haikuweza kuchambuliwa. Jaribu picha nyingine.");}
 finally{URL.revokeObjectURL(url);}
}
function voiceSearch(){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){toast("Voice Search haijaungwa mkono na browser hii.");return;}
 const rec=new SR();rec.lang=sw?"sw-TZ":"en-TZ";rec.interimResults=false;rec.maxAlternatives=1;
 $("#zs-voice").classList.add("is-listening");
 rec.onresult=e=>{const q=e.results?.[0]?.[0]?.transcript||"";$("#zs-query").value=q;applyQuery(q,"voice");};
 rec.onerror=()=>toast("Sauti haikusikika. Ruhusu microphone kisha jaribu tena.");
 rec.onend=()=>$("#zs-voice").classList.remove("is-listening");
 try{rec.start();}catch(_){$("#zs-voice").classList.remove("is-listening");}
}
function aiOpen(){
 const host=$("#zs-ai-view");
 host.innerHTML='<section class="zs-modal" role="dialog" aria-modal="true"><div class="zs-sheet-head"><div><span class="zs-section-kicker">ZUNE AI</span><h2>AI Shopping Assistant</h2></div><button type="button" class="zs-close" data-close-overlay>×</button></div><p>Eleza unachohitaji, bajeti yako au sifa unazotafuta. Msaidizi atatumia katalogi ya ZUNE inayopatikana.</p><div id="zs-ai-messages" class="zs-ai-messages"><div class="zs-ai-message assistant">Karibu! Unatafuta bidhaa gani leo?</div></div><form id="zs-ai-form" class="zs-ai-form"><input id="zs-ai-prompt" class="zs-ai-input" maxlength="500" placeholder="Mfano: simu chini ya TSh 500,000..." required><button type="submit">Tuma</button></form></section>';
 host.hidden=false;
}
async function askAi(prompt){
 const messages=$("#zs-ai-messages");messages.insertAdjacentHTML("beforeend",'<div class="zs-ai-message user">'+esc(prompt)+'</div>');
 const submit=$("#zs-ai-form button");submit.disabled=true;
 try{
  const {data,error}=await supabase.functions.invoke("zune-shopping-assistant",{body:{prompt,language:sw?"sw":"en"}});
  if(error)throw error;
  messages.insertAdjacentHTML("beforeend",'<div class="zs-ai-message assistant">'+esc(data?.answer||"Sijapata jibu kwa sasa.")+'</div>');
  const ids=Array.isArray(data?.product_ids)?data.product_ids:[];
  const rows=ids.map(id=>state.products.find(p=>String(p.id)===String(id))).filter(Boolean);
  await recordSearchEvent(prompt,"assistant",rows.length,0);
  if(rows.length)messages.insertAdjacentHTML("beforeend",'<div class="zs-ai-message assistant">'+rows.map(p=>'<button type="button" class="zs-chip" data-quick="'+esc(p.id)+'">'+esc(p.title)+' · '+money(finalPrice(p))+'</button>').join(" ")+'</div>');
 }catch(error){messages.insertAdjacentHTML("beforeend",'<div class="zs-ai-message assistant">AI Assistant haipatikani sasa. Hakikisha umeingia kwenye akaunti, kisha jaribu tena.</div>');}
 finally{submit.disabled=false;messages.scrollTop=messages.scrollHeight;}
}
async function recordSearchEvent(query,surface,resultCount,latencyMs){
 try{
  const {error}=await supabase.rpc("zune_record_search_event",{
   p_query_text:String(query||"").trim().slice(0,200),
   p_search_surface:surface||"marketplace",
   p_result_count:Math.max(0,Number(resultCount)||0),
   p_latency_ms:Number.isFinite(Number(latencyMs))?Math.max(0,Math.round(Number(latencyMs))):null
  });
  if(error)console.warn("ZUNE Search telemetry:",error.message);
 }catch(error){console.warn("ZUNE Search telemetry unavailable:",error);}
}
function adVisitorKey(){try{let key=localStorage.getItem("zune_ads_visitor_key");if(!key){key=crypto.randomUUID();localStorage.setItem("zune_ads_visitor_key",key);}return key;}catch(_){return crypto.randomUUID();}}
function recordSearchAdEvent(campaignId,eventType){if(!campaignId)return;supabase.from("ad_events").insert({campaign_id:campaignId,event_type:eventType,event_key:crypto.randomUUID(),visitor_key:adVisitorKey(),placement:"search",metadata:{source:"marketplace_search"}}).then(({error})=>{if(error)console.warn("Search ad event:",error.message);});}
function renderSponsoredStoreCard(item){const store=item.store||{};return '<article class="zs-sponsored-store-card" data-search-ad="'+esc(item.campaign.id)+'"><span class="zs-sponsored-tag">Sponsored Store</span><button type="button" class="zs-sponsored-store-open" data-open-store="'+esc(store.owner_id)+'">'+(store.logo_url?'<img src="'+esc(store.logo_url)+'" alt="" loading="lazy">':'<span class="zs-sponsored-store-logo">Ⓩ</span>')+'<span><strong>'+esc(store.store_name||"ZUNE Store")+'</strong><small>'+esc([store.category,store.region,store.district].filter(Boolean).join(" · ")||"Duka lililodhaminiwa")+'</small></span><b>Tembelea duka</b></button></article>';}
function renderSearchSponsored(){const items=state.sponsoredProducts||[];if(!items.length)return "";return '<section class="zs-sponsored-search"><div class="zs-sponsored-heading"><span>Sponsored</span><strong>Bidhaa zilizodhaminiwa</strong></div><div class="zs-sponsored-grid">'+items.map(item=>'<article class="zs-sponsored-search-card" data-search-ad="'+esc(item.campaign.id)+'"><span class="zs-sponsored-tag">Sponsored</span>'+productCard(item.product)+'</article>').join("")+'</div></section>';}
async function loadSearchSponsored(){state.sponsoredProducts=[];state.sponsoredStores=[];const query=state.query.trim();if(query.length<2)return;try{const now=new Date().toISOString();const {data:campaigns,error}=await supabase.from("ad_campaigns").select("id,store_id,seller_id,product_id,campaign_type,placement,starts_at,ends_at").eq("status","approved").eq("placement","search").order("created_at",{ascending:false}).limit(60);if(error)throw error;const live=(campaigns||[]).filter(c=>(!c.starts_at||c.starts_at<=now)&&(!c.ends_at||c.ends_at>now));const pc=live.filter(c=>["sponsored_product","combo"].includes(c.campaign_type)&&c.product_id);const ids=[...new Set(pc.map(c=>c.product_id))];if(ids.length){const {data:products,error:pe}=await supabase.from("products").select("*").in("id",ids).eq("moderation_status","approved").is("removed_at",null);if(pe)throw pe;const byId=new Map((products||[]).map(p=>[String(p.id),p]));state.sponsoredProducts=pc.filter(c=>byId.has(String(c.product_id))).map(c=>({campaign:c,product:byId.get(String(c.product_id))})).filter(x=>rankScore(x.product,query)>0).slice(0,4);}const sc=live.filter(c=>c.campaign_type==="sponsored_store"&&c.store_id);const storeIds=[...new Set(sc.map(c=>c.store_id))];if(storeIds.length){const {data:stores,error:se}=await supabase.from("stores").select("id,owner_id,store_name,logo_url,verification_status,category,region,district,is_active").in("id",storeIds).eq("is_active",true);if(se)throw se;const byId=new Map((stores||[]).map(x=>[String(x.id),x]));state.sponsoredStores=sc.filter(c=>byId.has(String(c.store_id))).map(c=>({campaign:c,store:byId.get(String(c.store_id))})).filter(x=>normalize([x.store.store_name,x.store.category,x.store.region,x.store.district].join(" ")).includes(normalize(query))).slice(0,3);}}catch(error){console.warn("ZUNE Search sponsored ads unavailable:",error);}}
function bindSearchAdClicks(){$("#zs-results").querySelectorAll("[data-search-ad]").forEach(card=>{if(card.dataset.adClickBound)return;card.dataset.adClickBound="1";const id=card.dataset.searchAd;if("IntersectionObserver" in window&&!state.sponsoredCampaignIds.has(id)){const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){state.sponsoredCampaignIds.add(id);recordSearchAdEvent(id,"impression");observer.disconnect();}},{threshold:.5});observer.observe(card);}else if(!("IntersectionObserver" in window)&&!state.sponsoredCampaignIds.has(id)){state.sponsoredCampaignIds.add(id);recordSearchAdEvent(id,"impression");}card.querySelector("[data-quick]")?.addEventListener("click",()=>recordSearchAdEvent(id,"click"),{once:true});card.querySelector("[data-open-store]")?.addEventListener("click",()=>recordSearchAdEvent(id,"store_visit"),{once:true});});}
(function(){if(document.getElementById("zune-sponsored-search-styles"))return;const style=document.createElement("style");style.id="zune-sponsored-search-styles";style.textContent=".zs-sponsored-search{grid-column:1/-1;margin:4px 0 16px;padding:13px;border:1px solid #eadfcf;border-radius:18px;background:linear-gradient(135deg,#fffaf1,#fff)}.zs-sponsored-heading{display:grid;gap:3px;margin-bottom:10px}.zs-sponsored-heading span,.zs-sponsored-tag{width:max-content;padding:4px 8px;border-radius:999px;background:#fff0d9;color:#92530b;font-size:9px;font-weight:900}.zs-sponsored-heading strong{font-size:14px}.zs-sponsored-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.zs-sponsored-search-card{min-width:0}.zs-sponsored-search-card .zs-product-card{height:calc(100% - 22px)}.zs-sponsored-store-card{grid-column:1/-1;padding:10px;border:1px solid #eadfcf;border-radius:15px;background:#fff}.zs-sponsored-store-open{width:100%;display:flex;align-items:center;gap:10px;padding:4px;border:0;background:transparent;text-align:left;color:inherit;cursor:pointer}.zs-sponsored-store-open img,.zs-sponsored-store-logo{width:48px;height:48px;flex:0 0 48px;object-fit:cover;border-radius:14px;background:#edf5ef;display:grid;place-items:center;font-weight:900;color:#087a55}.zs-sponsored-store-open>span:nth-child(2){display:grid;gap:4px;min-width:0;flex:1}.zs-sponsored-store-open strong{font-size:12px}.zs-sponsored-store-open small{font-size:10px;color:#718079}.zs-sponsored-store-open>b{font-size:10px;color:#087a55;white-space:nowrap}@media(max-width:360px){.zs-sponsored-grid{grid-template-columns:1fr}}";document.head.append(style);})();
async function applyQuery(q,surface="marketplace"){
 const startedAt=performance.now();
 state.query=String(q||"").trim();$("#zs-query").value=state.query;const categoryScope=state.filters.categoryIds||[];state.tab=categoryScope.length?"products":"all";state.sort="relevance";state.filters=categoryScope.length?{categoryIds:categoryScope}:{};state.visibleCount=30;state.remoteMatches=[];state.remoteQuery="";state.remoteStores=[];state.remoteStoreQuery="";state.requestId=(state.requestId||0)+1;const requestId=state.requestId;$("#zs-tabs").hidden=false;
 if(state.query)historySave(state.query);
 render();if(state.query)$("#zs-results-section").scrollIntoView({behavior:"smooth",block:"start"});
 if(state.query.length<2)return;
 try{
  const [productSearch,storeSearch,semanticSearch]=await Promise.all([
   supabase.from("products").select("*").eq("moderation_status","approved").is("removed_at",null).is("seller_archived_at",null).textSearch("search_document",state.query,{type:"websearch",config:"simple"}).limit(180),
   supabase.from("stores").select("owner_id,store_name,description,category,region,district,address,logo_url,verification_status,is_active").eq("is_active",true).textSearch("search_document",state.query,{type:"websearch",config:"simple"}).limit(80),
   supabase.functions.invoke("zune-semantic-search",{body:{query:state.query,limit:40}})
  ]);
  if(requestId!==state.requestId)return;
  const semanticRows=!semanticSearch.error&&Array.isArray(semanticSearch.data?.products)?semanticSearch.data.products:[];
  if(semanticSearch.error)console.warn("ZUNE semantic search fallback:",semanticSearch.error.message);
  const lexicalRows=!productSearch.error&&Array.isArray(productSearch.data)?productSearch.data:[];
  const mergedRows=[...semanticRows,...lexicalRows];
  if(mergedRows.length){
   const unique=new Map();mergedRows.forEach(p=>unique.set(String(p.id),p));
   state.remoteMatches=[...unique.values()];state.remoteQuery=state.query;
   const byId=new Map(state.products.map(p=>[String(p.id),p]));state.remoteMatches.forEach(p=>byId.set(String(p.id),p));state.products=[...byId.values()];
  }
  if(!storeSearch.error&&Array.isArray(storeSearch.data)&&storeSearch.data.length){
   state.remoteStores=storeSearch.data;state.remoteStoreQuery=state.query;
   const byOwner=new Map(state.stores.map(x=>[String(x.owner_id),x]));storeSearch.data.forEach(x=>byOwner.set(String(x.owner_id),x));state.stores=[...byOwner.values()];
  }
  await loadSearchSponsored();
  render();
  bindSearchAdClicks();
  const productCount=applyFilters(getMatches(state.query)).length;
  const storeCount=storeSearch.error||!(storeSearch.data||[]).length?filteredStores().length:storeSearch.data.length;
  const categoryCount=filteredCategories().length;
  const brandCount=filteredBrands().length;
  await recordSearchEvent(state.query,surface,productCount+storeCount+categoryCount+brandCount,performance.now()-startedAt);
 }catch(error){
  console.warn("ZUNE indexed search fallback:",error);
  const count=applyFilters(getMatches(state.query)).length+filteredStores().length+filteredCategories().length+filteredBrands().length;
  await recordSearchEvent(state.query,surface,count,performance.now()-startedAt);
 }
}
async function loadCatalog(){
 $("#zs-results").innerHTML='<div class="zs-loading">Inapakia bidhaa...</div>';
 try{
  const [products,stores,categories,reviews,user]=await Promise.all([
   supabase.from("products").select("*").eq("moderation_status","approved").is("removed_at",null).is("seller_archived_at",null).order("created_at",{ascending:false}).limit(500),
   supabase.from("stores").select("owner_id,store_name,description,category,region,district,address,logo_url,verification_status,is_active").eq("is_active",true).limit(300),
   supabase.from("product_categories").select("id,name,slug,parent_id,image_url,sort_order").eq("is_active",true).is("deleted_at",null).order("sort_order",{ascending:true}).limit(300),
   supabase.from("product_reviews").select("product_id,rating").eq("moderation_status","approved").eq("is_visible",true).limit(2500),
   supabase.auth.getUser()
  ]);
  if(products.error)throw products.error;
  state.products=products.data||[];state.stores=stores.error?[]:(stores.data||[]);state.categories=categories.error?[]:(categories.data||[]);
  const requestedCategory=new URLSearchParams(location.search).get("category_id");
  if(requestedCategory){const root=state.categories.find(c=>String(c.id)===requestedCategory||c.slug===requestedCategory);if(root){const ids=[String(root.id)],queue=[String(root.id)];while(queue.length){const parent=queue.shift();state.categories.filter(c=>String(c.parent_id||"")===parent).forEach(child=>{if(!ids.includes(String(child.id))){ids.push(String(child.id));queue.push(String(child.id));}});}state.filters.categoryIds=ids;state.query=state.query||root.name;state.tab="products";}}
  (reviews.data||[]).forEach(r=>{const key=String(r.product_id),old=state.ratings.get(key)||{sum:0,count:0,average:0};old.sum+=Number(r.rating||0);old.count++;old.average=old.sum/old.count;state.ratings.set(key,old);});
  state.user=user.data?.user||null;state.historyKey="zune_search_history:"+(state.user?.id||"guest");
  state.catalogReady=true;renderFilterOptions();discoveryRender();
  if(state.query){const initialQuery=state.query;$("#zs-query").value=initialQuery;await applyQuery(initialQuery,new URLSearchParams(location.search).get("source")==="home"?"home":"marketplace");}else render();
  if(new URLSearchParams(location.search).get("scan")==="barcode")openScanner();
 }catch(error){
  console.error("ZUNE Search catalog:",error);
  $("#zs-results").innerHTML='<div class="zs-empty">Imeshindikana kupakia katalogi ya ZUNE. Tafadhali jaribu tena.</div>';
  toast("Search haijaweza kuunganishwa na katalogi.");
 }
}
function bindEvents(){
 $("#zs-search-form").addEventListener("submit",e=>{e.preventDefault();applyQuery($("#zs-query").value);});
 $("#zs-query").addEventListener("input",()=>{
  const q=$("#zs-query").value.trim(),host=$("#zs-live-suggestions");
  if(q.length<2){host.hidden=true;return;}
  const matches=getMatches(q).slice(0,5);
  host.innerHTML=matches.map(p=>'<button type="button" data-run-query="'+esc(p.title)+'">⌕ '+esc(p.title)+' <small>'+money(finalPrice(p))+'</small></button>').join("")||'<button type="button" data-run-query="'+esc(q)+'">Tafuta “'+esc(q)+'”</button>';
  host.hidden=false;
 });
 $("#zs-query").addEventListener("keydown",e=>{if(e.key==="Escape")$("#zs-live-suggestions").hidden=true;});
 $("#zs-live-suggestions").addEventListener("click",e=>{const b=e.target.closest("[data-run-query]");if(b)applyQuery(b.dataset.runQuery);});
 $("#zs-results").addEventListener("click",e=>{
  const q=e.target.closest("[data-quick]");if(q){quickView(q.dataset.quick);return;}
  const fav=e.target.closest("[data-favorite]");if(fav){toggleFavorite(fav.dataset.favorite);return;}
  const c=e.target.closest("[data-compare]");if(c){addCompare(c.dataset.compare);return;}
  const a=e.target.closest("[data-add-cart]");if(a){addCart(a.dataset.addCart);return;}
  const sh=e.target.closest("[data-share]");if(sh){shareProduct(sh.dataset.share);return;}
  const sl=e.target.closest("[data-save-later]");if(sl){saveLater(sl.dataset.saveLater);return;}
  const st=e.target.closest("[data-open-store]");if(st){location.href="./store.html?owner="+encodeURIComponent(st.dataset.openStore);}
 });
 document.body.addEventListener("click",e=>{
  const run=e.target.closest("[data-run-query]");if(run){applyQuery(run.dataset.runQuery);return;}
  const close=e.target.closest("[data-close-overlay]");if(close){["#zs-filter-overlay","#zs-quick-view","#zs-compare-view","#zs-scanner-view","#zs-ai-view"].forEach(closeOverlay);stopScanner();return;}
  const clear=e.target.closest("[data-clear-filter]");if(clear){delete state.filters[clear.dataset.clearFilter];render();return;}
  const quick=e.target.closest("[data-quick]");if(quick){quickView(quick.dataset.quick);return;}
  const favorite=e.target.closest("[data-favorite]");if(favorite){toggleFavorite(favorite.dataset.favorite);return;}
  const compare=e.target.closest("[data-compare]");if(compare){addCompare(compare.dataset.compare);return;}
  const add=e.target.closest("[data-add-cart]");if(add){addCart(add.dataset.addCart);return;}
  const share=e.target.closest("[data-share]");if(share){shareProduct(share.dataset.share);return;}
  const save=e.target.closest("[data-save-later]");if(save){saveLater(save.dataset.saveLater);return;}
  const store=e.target.closest("[data-open-store]");if(store){location.href="./store.html?owner="+encodeURIComponent(store.dataset.openStore);return;}
  if(e.target.id==="zs-clear-compare"){state.compare=[];closeOverlay("#zs-compare-view");return;}
  if(e.target.id==="zs-barcode-search"){lookupBarcode($("#zs-barcode-manual")?.value);return;}
 });
 $("#zs-clear-history").addEventListener("click",()=>{localStorage.removeItem(state.historyKey);historyRender();toast("Historia imefutwa kwenye kifaa hiki.");});
 $("#zs-filter-open").addEventListener("click",openFilter);
 $("#zs-apply-filters").addEventListener("click",()=>{
  const min=$("#zs-min-price").value,max=$("#zs-max-price").value;
  if(min&&max&&Number(min)>Number(max)){toast("Bei ya chini haiwezi kuzidi bei ya juu.");return;}
  state.filters={min,max,category:$("#zs-category-filter").value,categoryIds:state.filters.categoryIds||[],brand:$("#zs-brand-filter").value.trim(),store:$("#zs-store-filter").value,location:$("#zs-location-filter").value.trim(),rating:$("#zs-rating-filter").value,condition:$("#zs-condition-filter").value,discount:$("#zs-discount-filter").checked,stock:$("#zs-stock-filter").checked};
  closeOverlay("#zs-filter-overlay");render();
 });
 $("#zs-reset-filters").addEventListener("click",()=>{const keep=state.filters.categoryIds||[];state.filters=keep.length?{categoryIds:keep}:{};openFilter();});
 $("#zs-sort").addEventListener("change",e=>{state.sort=e.target.value;render();});
 $("#zs-load-more-button").addEventListener("click",()=>{state.visibleCount+=30;render();});
 $("#zs-tabs").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(!b)return;state.tab=b.dataset.tab;render();});
 $$(".zs-view-toggle button").forEach(b=>b.addEventListener("click",()=>{state.view=b.dataset.view;$$(".zs-view-toggle button").forEach(x=>x.classList.toggle("active",x===b));render();}));
 $("#zs-visual").addEventListener("click",openVisualPicker);
 $("#zs-image-file").addEventListener("change",e=>{const file=e.target.files?.[0];if(file)visualSearch(file);e.target.value="";});
 $("#zs-voice").addEventListener("click",voiceSearch);
 $("#zs-barcode").addEventListener("click",openScanner);
 $("#zs-ai-launch").addEventListener("click",aiOpen);
 $("#zs-filter-overlay").addEventListener("click",e=>{if(e.target.id==="zs-filter-overlay")closeOverlay("#zs-filter-overlay");});
 $("#zs-quick-view").addEventListener("click",e=>{if(e.target.id==="zs-quick-view")closeOverlay("#zs-quick-view");});
 $("#zs-compare-view").addEventListener("click",e=>{if(e.target.id==="zs-compare-view")closeOverlay("#zs-compare-view");});
 $("#zs-scanner-view").addEventListener("click",e=>{if(e.target.id==="zs-scanner-view"){closeOverlay("#zs-scanner-view");stopScanner();}});

 $("#zs-ai-view").addEventListener("submit",e=>{if(e.target.id!=="zs-ai-form")return;e.preventDefault();const input=$("#zs-ai-prompt"),q=input.value.trim();if(q){input.value="";askAi(q);}});
 $("#zs-notify").addEventListener("click",()=>{if(!state.user){toast("Ingia kwenye akaunti ili kuweka arifa.");return;}const key="zune_search_alerts:"+state.user.id;let rows=[];try{rows=JSON.parse(localStorage.getItem(key)||"[]");}catch(_){}rows.unshift({query:state.query,created_at:new Date().toISOString()});localStorage.setItem(key,JSON.stringify(rows));toast("Ombi limehifadhiwa kwenye kifaa hiki. Arifa za push zinahitaji kuunganishwa.");});
}
bindEvents();
loadCatalog();
