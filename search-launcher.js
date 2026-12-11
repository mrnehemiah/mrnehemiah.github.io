import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const searchExamples=["Tafuta simu za bei nafuu…","Tafuta viatu vya michezo…","Tafuta laptop…","Tafuta bidhaa zenye punguzo…","Tafuta maduka karibu nawe…"];
let placeholderIndex=0;
let userId=null;
supabase.auth.getUser().then(({data})=>{userId=data?.user?.id||null;}).catch(()=>{});

function goSearch(query="",extra={}){
 const params=new URLSearchParams();
 if(String(query||"").trim())params.set("q",String(query).trim());
 params.set("source","home");
 Object.entries(extra).forEach(([key,value])=>params.set(key,String(value)));
 location.assign("./search.html"+(params.toString()?"?"+params.toString():""));
}
function readHistory(){
 const key="zune_search_history:"+(userId||"guest");
 try{return JSON.parse(localStorage.getItem(key)||"[]").filter(x=>typeof x==="string");}catch(_){return[];}
}
function showDiscovery(input,box){
 const history=readHistory().slice(0,8);
 const categories=[...document.querySelectorAll(".z-global-category-nav [data-category]")].slice(0,8).map(x=>x.dataset.category||x.textContent.trim()).filter(Boolean);
 const stores=[...document.querySelectorAll("#z-featured-stores .z-featured-store strong")].slice(0,4).map(x=>x.textContent.trim()).filter(Boolean);
 const sw=(localStorage.getItem("zune_language")||"sw")!=="en";
 const chips=(rows,attr)=>rows.map(q=>'<button type="button" class="z-search-suggestion z-discovery-chip" '+attr+'="'+String(q).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'">'+String(q).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</button>').join("");
 box.innerHTML='<div class="z-search-discovery"><section><strong>'+(sw?"Ulichotafuta hivi karibuni":"Recent searches")+'</strong><div>'+ (history.length?chips(history,"data-discovery-query"):'<small>'+(sw?"Historia yako itaonekana hapa.":"Your recent searches will appear here.")+'</small>')+'</div></section><section><strong>'+(sw?"Makundi maarufu":"Popular categories")+'</strong><div>'+chips(categories,"data-discovery-query")+'</div></section><section><strong>'+(sw?"Maduka maarufu":"Popular stores")+'</strong><div>'+chips(stores,"data-discovery-query")+'</div></section><section><strong>'+(sw?"Mawazo ya utafutaji":"Search ideas")+'</strong><div>'+chips(["Simu za bei nafuu","Viatu vya michezo","Laptop","Friji"],"data-discovery-query")+'</div></section><button type="button" class="z-search-discovery-open" id="z-discovery-open">'+(sw?"Fungua Advanced Search →":"Open Advanced Search →")+'</button></div>';
 box.classList.add("open");input.setAttribute("aria-expanded","true");
}
function enhance(){
 const input=document.getElementById("z-home-search"),box=document.getElementById("z-search-suggestions");
 const row=document.querySelector(".z-search-premium-box");
 if(!input||!box||!row||row.dataset.enterpriseSearch==="1")return;
 row.dataset.enterpriseSearch="1";
 input.placeholder=(localStorage.getItem("zune_language")||"sw").toLowerCase().startsWith("en")?"Search products, stores or brands…":"Tafuta bidhaa, maduka au brands…";
 const searchRow=document.querySelector(".z-global-search-row")||row.parentElement;
 let dock=searchRow.querySelector(".z-search-tool-dock");
 if(!dock){dock=document.createElement("div");dock.className="z-search-tool-dock";dock.setAttribute("role","group");dock.setAttribute("aria-label","Search tools");row.insertAdjacentElement("afterend",dock);}
 const labelFor=(button)=>{
  const id=button.id||"";
  if(id.includes("visual")||id.includes("camera")||/picha|visual/i.test(button.title||button.getAttribute("aria-label")||""))return ["Tafuta kwa Picha","Visual Search"];
  if(id.includes("voice")||/sauti|voice/i.test(button.title||button.getAttribute("aria-label")||""))return ["Tafuta kwa Sauti","Voice Search"];
  if(id.includes("barcode")||/barcode|scanner|qr/i.test(button.title||button.getAttribute("aria-label")||""))return ["Barcode / QR","Barcode / QR"];
  if(id.includes("filter")||/filter|chujio/i.test(button.title||button.getAttribute("aria-label")||""))return ["Vichujio","Filters"];
  if(id.includes("open"))return ["Utafutaji wa Kina","Advanced Search"];\n  if(id.includes("ai")||id.includes("assistant"))return ["ZUNE AI","ZUNE AI"];
  return ["ZUNE AI","ZUNE AI"];
 };
 const isEnglish=(localStorage.getItem("zune_language")||"sw").toLowerCase().startsWith("en");
 searchRow.querySelectorAll(".z-search-tool").forEach(button=>{
  if(button.parentElement!==dock)dock.appendChild(button);
  const labels=labelFor(button);
  button.setAttribute("aria-label",labels[isEnglish?1:0]);
  button.title=labels[isEnglish?1:0];
  let caption=button.querySelector(".z-tool-label");
  if(!caption){caption=document.createElement("span");caption.className="z-tool-label";button.appendChild(caption);}
  caption.textContent=labels[isEnglish?1:0];
 });
 const makeButton=(id,label,title)=>{const b=document.createElement("button");b.type="button";b.id=id;b.className="z-search-tool z-search-enterprise-tool";b.setAttribute("aria-label",label);b.title=title;b.textContent=label==="Barcode Scanner"?"▦":"↗";return b;};
 const voice=document.getElementById("z-search-voice");
 const filter=document.getElementById("z-search-filter");
 if(voice)voice.insertAdjacentElement("afterend",makeButton("z-search-barcode","Barcode Scanner","Barcode na QR Scanner"));
 if(filter)filter.insertAdjacentElement("afterend",makeButton("z-search-open","Fungua Search","Fungua Advanced Search"));
 input.addEventListener("focus",()=>{if(!input.value.trim())showDiscovery(input,box);});
 input.addEventListener("click",()=>{if(!input.value.trim())showDiscovery(input,box);});
 const close=()=>{box.classList.remove("open");input.setAttribute("aria-expanded","false");};
 document.addEventListener("keydown",event=>{
  if(event.target===input&&event.key==="Enter"){event.preventDefault();event.stopImmediatePropagation();goSearch(input.value);}
 },true);
 document.addEventListener("click",event=>{
  const open=event.target.closest("#z-search-open,#z-discovery-open");
  if(open){event.preventDefault();event.stopImmediatePropagation();goSearch(input.value);return;}
  const scan=event.target.closest("#z-search-barcode");
  if(scan){event.preventDefault();event.stopImmediatePropagation();goSearch(input.value,{scan:"barcode"});return;}
  const discovery=event.target.closest("[data-discovery-query]");
  if(discovery){event.preventDefault();event.stopImmediatePropagation();goSearch(discovery.dataset.discoveryQuery);return;}
  const all=event.target.closest("[data-search-all]");
  if(all){event.preventDefault();event.stopImmediatePropagation();goSearch(all.dataset.searchAll);return;}
  if(!event.target.closest(".z-search-premium"))close();
 },true);
 const hint=document.querySelector(".z-search-premium .z-search-hint");\n if(hint)hint.textContent=isEnglish?"Search products, stores, brands or ask ZUNE":"Tafuta bidhaa, maduka, chapa au uliza ZUNE";\n const rotate=()=>{if(document.activeElement!==input&&!input.value.trim()){input.placeholder=(localStorage.getItem("zune_language")||"sw").toLowerCase().startsWith("en")?["Find affordable phones…","Find sports shoes…","Search laptops…","Find discounted items…","Discover popular stores…"][placeholderIndex++%5]:searchExamples[placeholderIndex++%searchExamples.length];}};
 const timer=window.setInterval(rotate,4300);
 window.addEventListener("pagehide",()=>clearInterval(timer),{once:true});
}
const observer=new MutationObserver(enhance);
observer.observe(document.getElementById("app")||document.body,{childList:true,subtree:true});
enhance();
