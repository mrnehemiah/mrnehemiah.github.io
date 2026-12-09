import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const DEFAULTS = {
  enabled:true, showWishlist:true, showQuickView:true, showAddToCart:true, showBuyNow:true,
  showShare:true, showCopyLink:true, showReport:true, showFollowStore:true, showStock:true, showBackInStock:true,
  showPriceAlert:true, showCompare:true, lowStockThreshold:5, animations:true,
  mobileCompact:true, desktopPremium:true, showProductImage:true, showProductName:true,
  showPrice:true, showDiscount:true, showRating:true, showSeller:true, showVerifiedBadge:true,
  showTanzaniaEdge:true, imageRatio:"square", titleLines:2, cardRadius:"rounded", density:"balanced"
};
let config={...DEFAULTS};
const cache=new Map();
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const sw=()=>document.documentElement.lang==="sw" || (localStorage.getItem("zune_language")||"sw")==="sw";
const t=(a,b)=>sw()?a:b;
const say=(message)=>{if(typeof window.ZUNE_TOAST==="function")window.ZUNE_TOAST(message);else alert(message);};
const signedUser=async()=>{const {data,error}=await supabase.auth.getUser();if(error)throw error;if(!data.user)throw new Error(t("Ingia kwanza kuendelea.","Please sign in to continue."));return data.user;};
async function getProduct(id){
  if(cache.has(String(id)))return cache.get(String(id));
  const {data,error}=await supabase.from("products").select("id,title,price,stock_quantity,vendor_id,image_url").eq("id",id).maybeSingle();
  if(error)throw error;if(!data)throw new Error(t("Bidhaa haipatikani.","Product not found."));
  cache.set(String(id),data);return data;
}
async function logEvent(id,type){
  const user=await supabase.auth.getUser().catch(()=>({data:{user:null}}));
  const {error}=await supabase.from("zune_product_card_events").insert({product_id:id,user_id:user.data?.user?.id||null,event_type:type,metadata:{source:"product_card"}});
  if(error&&error.code!=="42P01")console.debug("Product Card event log:",error.message);
}
async function copyLink(id){
  const url=new URL("./index.html?product="+encodeURIComponent(id),location.href).href;
  try{await navigator.clipboard.writeText(url);say(t("Kiungo kimenakiliwa.","Link copied."));}
  catch(_){await window.ZUNE_DIALOG.prompt(t("Nakili kiungo hiki:","Copy this link:"),{title:t("Shiriki kiungo","Share link"),defaultValue:url,selectAll:true,confirmText:t("Nimekili","Done")});}
}
async function share(id){
  const p=await getProduct(id);const url=new URL("./index.html?product="+encodeURIComponent(id),location.href).href;
  if(navigator.share)await navigator.share({title:p.title,text:p.title,url});else await copyLink(id);
  
}
async function follow(id,button){
  const user=await signedUser();const p=await getProduct(id);
  if(!p.vendor_id)throw new Error(t("Duka halijatambuliwa.","Store is unavailable."));
  const {data:store,error:storeError}=await supabase.from("stores").select("id").eq("owner_id",p.vendor_id).eq("is_active",true).maybeSingle();
  if(storeError)throw storeError;if(!store?.id)throw new Error(t("Duka halipatikani kwa sasa.","Store is not currently available."));
  const {data,error}=await supabase.from("zune_store_follows").select("id").eq("follower_id",user.id).eq("store_id",store.id).maybeSingle();
  if(error)throw error;
  if(data){const r=await supabase.from("zune_store_follows").delete().eq("id",data.id);if(r.error)throw r.error;button.textContent=t("Fuata duka","Follow store");}
  else{const r=await supabase.from("zune_store_follows").insert({follower_id:user.id,store_id:store.id});if(r.error&&r.error.code!=="23505")throw r.error;button.textContent=t("Unafuatilia","Following");}
}
async function report(id){
  const user=await signedUser();const reason=await window.ZUNE_DIALOG.prompt(t("Eleza sababu ya kuripoti bidhaa:","Why are you reporting this product?"),{title:t("Ripoti bidhaa","Report product"),placeholder:t("Andika sababu...","Describe the reason..."),multiline:true,required:true,confirmText:t("Tuma ripoti","Submit report")});
  if(!reason||reason.trim().length<4)return;
  const {error}=await supabase.from("zune_product_reports").insert({product_id:id,reporter_id:user.id,reason:reason.trim().slice(0,500)});
  if(error)throw error;say(t("Ripoti imetumwa kwa ukaguzi.","Report submitted for review."));
}
async function backInStock(id){
  const user=await signedUser();
  const {error}=await supabase.from("zune_back_in_stock_alerts").upsert({user_id:user.id,product_id:id,active:true},{onConflict:"user_id,product_id"});
  if(error)throw error;say(t("Tutakujulisha bidhaa ikipatikana.","We'll notify you when this product is available."));
}
async function priceAlert(id){
  const user=await signedUser();const value=await window.ZUNE_DIALOG.prompt(t("Weka bei unayotaka kupata arifa (acha wazi kwa bei yoyote):","Target price for alert (leave blank for any price):"),{title:t("Arifa ya bei","Price alert"),placeholder:t("Weka bei kwa TSh","Enter target price in TSh"),inputType:"number",inputMode:"decimal",confirmText:t("Hifadhi","Save")});
  if(value===null)return;const target=value.trim()===""?null:Number(value);
  if(target!==null&&(!Number.isFinite(target)||target<0))throw new Error(t("Bei si sahihi.","Invalid target price."));
  const {error}=await supabase.from("price_drop_alerts").upsert({user_id:user.id,product_id:id,target_price:target,active:true},{onConflict:"user_id,product_id"});
  if(error)throw error;say(t("Arifa ya bei imehifadhiwa.","Price alert saved."));
}
async function compare(id){
  const user=await signedUser();const {error}=await supabase.from("zune_comparison_items").insert({user_id:user.id,product_id:id});
  if(error&&error.code!=="23505")throw error;say(t("Bidhaa imeongezwa kwenye ulinganisho.","Product added to comparison."));
}
function actionButton(action,label,id,extra=""){
  const b=document.createElement("button");b.type="button";b.className="zpc-action";b.dataset.zpcAction=action;b.dataset.productId=id;b.textContent=label;b.setAttribute("aria-label",label);if(extra)b.classList.add(extra);return b;
}
async function decorate(card){
  const id=card.dataset.openProduct;if(!id)return;
  const visible=(selector,show)=>card.querySelectorAll(selector).forEach(node=>{node.hidden=!show;});
  visible(".z-product-media",config.showProductImage!==false);
  visible(".z-product-name,.zpc-reference-title",config.showProductName!==false);
  visible(".zpc-reference-store,.z-product-store",config.showSeller!==false);
  visible(".zpc-reference-price,.z-product-price-line,.zpc-reference-footer",config.showPrice!==false);
  visible(".zpc-reference-savings,.zpc-reference-badge.is-discount,.z-product-flag.discount",config.showDiscount!==false);
  visible(".z-product-rating,.zpc-reference-rating",config.showRating!==false);
  visible(".zpc-reference-buy",false);
  visible(".z-verified-account-mark,.z-product-store-verified,[data-verified-badge]",config.showVerifiedBadge!==false);
  card.classList.toggle("zpc-tanzania-edge",config.showTanzaniaEdge!==false);
  card.dataset.zpcImageRatio=config.imageRatio||"square";
  card.dataset.zpcTitleLines=String(Math.max(1,Math.min(3,Number(config.titleLines)||2)));
  card.dataset.zpcRadius=config.cardRadius||"rounded";
  card.dataset.zpcDensity=config.density||"balanced";
  card.classList.toggle("zpc-no-motion",config.animations===false);
  if(!config.enabled){card.querySelector(".zpc-actions")?.remove();visible(".zpc-reference-actions",false);card.dataset.zpcReady="";return;}
  visible(".zpc-reference-actions",true);
  const saved=$(".z-save-product",card);if(saved)saved.hidden=config.showWishlist===false;
  const stock=$(".z-product-stock",card);if(stock)stock.hidden=config.showStock===false;
  card.dataset.zpcDesktopLayout=config.desktopPremium===false?"compact":"premium";
  card.dataset.zpcMobileLayout=config.mobileCompact===false?"premium":"compact";
  card.dataset.zpcBadgeMode=config.badgeMode||"smart";
  if(card.dataset.zpcReady==="1")return;
  card.dataset.zpcReady="1";
  const inline=card.querySelector("[data-zpc-inline-shopping]");
  const quantityNode=$("[data-zpc-quantity]",card);
  const totalNode=$("[data-zpc-total]",card);
  const variantHost=$("[data-zpc-variant-host]",card);
  let variants=[];
  try{
    const result=await supabase.from("product_variants").select("id,label,price,stock_quantity").eq("product_id",id).eq("is_active",true).order("sort_order",{ascending:true});
    if(result.error)throw result.error;
    variants=result.data||[];
  }catch(error){console.warn("ZUNE card variants:",error.message||error);}
  const base=Number(card.dataset.cardBasePrice||0);
  const initialStock=card.dataset.cardStock===""?null:Number(card.dataset.cardStock);
  card.dataset.zpcQuantity="1";
  card.dataset.zpcVariantId="";
  card.dataset.zpcUnitPrice=String(base);
  card.dataset.zpcVariantStock=initialStock==null?"":String(initialStock);
  const updateTotal=()=>{
    const qty=Math.max(1,Math.min(99,Number(card.dataset.zpcQuantity)||1));
    if(quantityNode)quantityNode.textContent=String(qty);
    if(totalNode)totalNode.textContent=new Intl.NumberFormat(sw()?"sw-TZ":"en-TZ").format(Number(card.dataset.zpcUnitPrice||base)*qty)+" TSh";
    const priceNode=$(".z-product-price",card);if(priceNode)priceNode.textContent=new Intl.NumberFormat(sw()?"sw-TZ":"en-TZ").format(Number(card.dataset.zpcUnitPrice||base))+" TSh";
  };
  if(variants.length&&variantHost){
    variantHost.hidden=false;
    const label=document.createElement("div");
    label.className="zpc-variant-select-label";
    const caption=document.createElement("span");caption.textContent=t("Chaguo","Option");label.append(caption);
    const chips=document.createElement("div");chips.className="zpc-variant-chips";
    const discountRate=1-Math.max(0,Math.min(100,Number(card.dataset.cardDiscountPercent)||0))/100;
    variants.forEach(v=>{
      const choice=document.createElement("button");choice.type="button";choice.className="zpc-variant-chip";
      choice.textContent=v.label;choice.disabled=Number(v.stock_quantity)<=0;choice.dataset.variantId=String(v.id);
      choice.addEventListener("click",event=>{
        event.preventDefault();event.stopPropagation();
        const chosen=variants.find(item=>String(item.id)===choice.dataset.variantId);if(!chosen)return;
        card.dataset.zpcVariantId=String(chosen.id);
        card.dataset.zpcUnitPrice=String(Number(chosen.price||base)*discountRate);
        card.dataset.zpcVariantStock=String(chosen.stock_quantity??"");
        chips.querySelectorAll(".zpc-variant-chip").forEach(node=>node.classList.toggle("is-selected",node===choice));
        updateTotal();
      });
      chips.append(choice);
    });
    label.append(chips);variantHost.append(label);
  }
  card.querySelectorAll("[data-zpc-qty]").forEach(button=>button.addEventListener("click",event=>{
    event.preventDefault();event.stopPropagation();
    const current=Math.max(1,Number(card.dataset.zpcQuantity)||1);
    const next=Math.max(1,Math.min(99,current+Number(button.dataset.zpcQty||0)));
    const available=card.dataset.zpcVariantStock===""?null:Number(card.dataset.zpcVariantStock);
    if(available!==null&&next>available){say(t("Idadi imezidi stock iliyopo.","Quantity exceeds available stock."));return;}
    card.dataset.zpcQuantity=String(next);updateTotal();
  }));
  updateTotal();
  void getProduct(id).then(p=>{const node=$(".z-product-stock",card);if(node&&p.stock_quantity!=null&&Number(p.stock_quantity)>0&&config.showStock!==false){const low=Number(p.stock_quantity)<=Number(config.lowStockThreshold||5);node.textContent=low?t("Stock inakaribia kuisha · "+p.stock_quantity,"Low stock · "+p.stock_quantity):t("Inapatikana","In stock");node.classList.toggle("z-product-stock-low",low);}}).catch(()=>{});
  const host=document.createElement("div");host.className="zpc-actions";host.setAttribute("aria-label","Product actions");
  const stockText=$(".z-product-stock",card)?.textContent||"";
  const out=/out of stock|imeisha/i.test(stockText);
  const add=(target,key,swLabel,enLabel)=>{if(config[key]!==false)target.append(actionButton(key,t(swLabel,enLabel),id));};
  add(host,"showQuickView","Angalia","Quick view");
  if(out){add(host,"showBackInStock","Nijulishe","Notify");}
  else{add(host,"showAddToCart","Weka Cart","Add to cart");}
  const more=document.createElement("details");more.className="zpc-more";
  const summary=document.createElement("summary");summary.textContent=t("Zaidi","More");summary.setAttribute("aria-label",t("Vitendo vingine","More actions"));more.append(summary);
  const menu=document.createElement("div");menu.className="zpc-more-menu";menu.setAttribute("role","group");
  if(!out)add(menu,"showBuyNow","Nunua sasa","Buy now");
  add(menu,"showCompare","Linganisha","Compare");add(menu,"showPriceAlert","Arifa ya bei","Price alert");
  add(menu,"showShare","Shiriki","Share");add(menu,"showCopyLink","Nakili kiungo","Copy link");
  add(menu,"showFollowStore","Fuata duka","Follow store");add(menu,"showReport","Ripoti","Report");
  if(menu.childElementCount)more.append(menu);else more.hidden=true;
  host.append(more);card.append(host);
}
function refresh(){
  $$(".z-product-card[data-open-product]").forEach(decorate);
}
document.addEventListener("click",async event=>{
  if(event.target.closest(".zpc-more>summary")){event.stopPropagation();return;}
  const button=event.target.closest("[data-zpc-action]");if(!button)return;
  event.preventDefault();event.stopPropagation();const id=button.dataset.productId;const action=button.dataset.zpcAction;
  if(action==="showQuickView"||action==="showAddToCart"||action==="showBuyNow"){
    const card=button.closest(".z-product-card");const chosenVariant=card?.dataset.zpcVariantId||"";const chosenQty=Math.max(1,Number(card?.dataset.zpcQuantity)||1);card?.click();
    if(action!=="showQuickView")setTimeout(async()=>{
      const modal=$("#z-product-detail-overlay");
      const target=action==="showAddToCart"?$(".z-detail-add",modal):$(".z-detail-buy-now",modal);
      const variants=$("#z-detail-variants",modal);
      try{
        const variantSelect=$("#z-detail-variant-select",modal);
        if(chosenVariant&&variantSelect){variantSelect.value=chosenVariant;variantSelect.dispatchEvent(new Event("change",{bubbles:true}));}
        const quantityInput=$("#z-detail-quantity",modal);
        if(quantityInput){quantityInput.value=String(chosenQty);quantityInput.dispatchEvent(new Event("input",{bubbles:true}));}
        const {data,error}=await supabase.from("product_variants").select("id").eq("product_id",id).eq("is_active",true).limit(1);
        if(error||data?.length){if(chosenVariant&&target&&!target.disabled){target.click();}else{(variants||target)?.scrollIntoView({behavior:"smooth",block:"center"});}return;}
        if(target&&!target.disabled)target.click();
        else target?.scrollIntoView({behavior:"smooth",block:"center"});
      }catch(_){(variants||target)?.scrollIntoView({behavior:"smooth",block:"center"});}
    },500);
    void logEvent(id,action==="showBuyNow"?"buy_now_intent":action==="showAddToCart"?"add_to_cart_intent":"quick_view");return;
  }
  button.disabled=true;
  try{
    if(action==="showBackInStock")await backInStock(id);
    else if(action==="showCompare")await compare(id);
    else if(action==="showPriceAlert")await priceAlert(id);
    else if(action==="showShare")await share(id);
    else if(action==="showCopyLink")await copyLink(id);
    else if(action==="showFollowStore")await follow(id,button);
    else if(action==="showReport")await report(id);
    void logEvent(id,action==="showShare"?"share":action==="showCopyLink"?"copy_link":action);
  }catch(error){console.warn("ZUNE Product Card action:",error);say(error.message||t("Kitendo kimeshindwa.","Action failed."));}
  finally{button.disabled=false;button.closest(".zpc-more")?.removeAttribute("open");}
},true);
async function loadConfig(){
  try{
    const {data,error}=await supabase.from("zune_product_card_config").select("config").eq("id",true).maybeSingle();
    if(error&&error.code!=="42P01")throw error;
    if(data?.config){
      config={...DEFAULTS,...data.config};
      // Admin stores explicit layout names; normalize them to the runtime's legacy flags.
      config.desktopPremium = config.desktopLayout
        ? config.desktopLayout !== "compact"
        : config.desktopPremium !== false;
      config.mobileCompact = config.mobileLayout
        ? config.mobileLayout !== "premium"
        : config.mobileCompact !== false;
    }
  }catch(error){console.warn("Product Card config unavailable; safe defaults used.",error.message||error);}
  $(".z-product-card[data-open-product]").forEach(card=>{card.querySelector(".zpc-actions")?.remove();card.dataset.zpcReady="";});
  refresh();
}
const observer=new MutationObserver(refresh);
function start(){refresh();observer.observe(document.getElementById("app")||document.body,{childList:true,subtree:true});void loadConfig();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
