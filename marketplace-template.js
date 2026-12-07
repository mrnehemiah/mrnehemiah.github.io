import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const FALLBACK = {preset:"classic",primary:"#087a55",accent:"#d9b66c",page:"#f4f7f5",surface:"#ffffff",text:"#17251f",muted:"#74827a",radius:"16px",font:"Manrope",cards:"soft"};
const PRESETS = {
  classic:{primary:"#087a55",accent:"#d9b66c",page:"#f4f7f5",surface:"#ffffff",text:"#17251f",muted:"#74827a",radius:"16px",font:"Manrope",cards:"soft"},
  emerald:{primary:"#087a55",accent:"#f0c66d",page:"#f1f7f3",surface:"#ffffff",text:"#14251d",muted:"#6f8176",radius:"20px",font:"Manrope",cards:"elevated"},
  midnight:{primary:"#16243b",accent:"#8fd9c0",page:"#edf1f7",surface:"#ffffff",text:"#172033",muted:"#707d91",radius:"14px",font:"DM Sans",cards:"sharp"},
  luxury:{primary:"#242124",accent:"#c9a96e",page:"#f5f2ed",surface:"#fffdfa",text:"#272321",muted:"#857b70",radius:"8px",font:"Manrope",cards:"luxury"},
  minimal:{primary:"#30343b",accent:"#8b929c",page:"#f7f8fa",surface:"#ffffff",text:"#20242a",muted:"#858b94",radius:"10px",font:"DM Sans",cards:"flat"},
  boutique:{primary:"#713f5d",accent:"#d69aaf",page:"#fbf2f6",surface:"#ffffff",text:"#34212c",muted:"#8b7380",radius:"22px",font:"Manrope",cards:"elevated"},
  deals:{primary:"#b52c2c",accent:"#f0a33b",page:"#fff6ee",surface:"#ffffff",text:"#2b2020",muted:"#8c7470",radius:"12px",font:"DM Sans",cards:"bold"},
  stories:{primary:"#245b55",accent:"#d8b878",page:"#f3f5ef",surface:"#ffffff",text:"#202b27",muted:"#77827b",radius:"18px",font:"Manrope",cards:"editorial"}
};
const validColor = value => /^#[0-9a-f]{6}$/i.test(String(value || ""));
function cleanTheme(raw={}) {
  const base=PRESETS[raw.preset]||FALLBACK, theme={...base};
  ["primary","accent","page","surface","text","muted"].forEach(k=>{if(validColor(raw[k]))theme[k]=raw[k];});
  if(["8px","10px","12px","14px","16px","18px","20px","22px","24px"].includes(raw.radius))theme.radius=raw.radius;
  if(["Manrope","DM Sans","Arial"].includes(raw.font))theme.font=raw.font;
  if(["soft","elevated","sharp","flat","luxury","bold","editorial"].includes(raw.cards))theme.cards=raw.cards;
  theme.preset=PRESETS[raw.preset]?raw.preset:"classic";
  return theme;
}
function applyTheme(theme,title="ZUNE Classic",key="classic",surfaceThemes={}) {
  const root=document.documentElement;
  root.dataset.zuneTemplate=key;
  if(document.body)document.body.dataset.zuneTemplate=key;
  const vars={
    "--zune-theme-primary":theme.primary,"--zune-theme-accent":theme.accent,
    "--zune-theme-page":theme.page,"--zune-theme-surface":theme.surface,
    "--zune-theme-text":theme.text,"--zune-theme-muted":theme.muted,
    "--zune-theme-radius":theme.radius,"--zune-theme-font":'"'+theme.font+'",sans-serif'
  };
  Object.entries(vars).forEach(([name,value])=>root.style.setProperty(name,value));
  let style=document.getElementById("zune-active-marketplace-theme");
  if(!style){style=document.createElement("style");style.id="zune-active-marketplace-theme";document.head.appendChild(style);}
  let shadow="0 10px 28px #14251d12";
  if(theme.cards==="flat")shadow="none";
  if(theme.cards==="sharp")shadow="0 2px 8px #0000000a";
  if(theme.cards==="luxury")shadow="0 8px 24px #3b2d2010, inset 0 0 0 1px var(--zune-theme-accent)";
  if(theme.cards==="bold")shadow="0 8px 24px #b52c2c18";
  style.textContent=[
    ":root{color-scheme:light;--primary:var(--zune-theme-primary);--primary-dark:var(--zune-theme-primary);--secondary:var(--zune-theme-accent);--background:var(--zune-theme-page);--surface:var(--zune-theme-surface);--text:var(--zune-theme-text);--text-muted:var(--zune-theme-muted);--border:color-mix(in srgb,var(--zune-theme-muted) 22%,transparent);--radius-sm:var(--zune-theme-radius);--radius-md:var(--zune-theme-radius);--radius-lg:var(--zune-theme-radius);--shadow:"+shadow+"}",
    "body{background:var(--background)!important;color:var(--text)!important;font-family:var(--zune-theme-font)!important}",
    "#app{background:var(--background)!important;color:var(--text)!important}",
    "#app .z-marketplace{font-family:var(--zune-theme-font)!important;background:var(--zune-theme-page)!important;color:var(--zune-theme-text)!important}",
    "#app .z-marketplace .z-home,#app .z-marketplace .z-global-home-content,#app .z-marketplace .z-explore-page{background:var(--zune-theme-page)!important;color:var(--zune-theme-text)!important}",
    "#app .z-marketplace .z-global-header,#app .z-marketplace .z-header,#app .z-marketplace .z-market-header{background:var(--zune-theme-surface)!important;border-color:color-mix(in srgb,var(--zune-theme-muted) 20%,transparent)!important}",
    "#app .z-marketplace .z-global-logo,#app .z-marketplace .z-brand{color:var(--zune-theme-primary)!important}",
    "#app .z-marketplace :is(.z-primary-button,.z-global-primary-cta,.z-slide-cta,.zpc-reference-buy,.z-buy-now,.z-checkout-button){background:var(--zune-theme-primary)!important;border-color:var(--zune-theme-primary)!important;color:#fff!important}",
    "#app .z-marketplace :is(.z-nav-item.active,.z-nav-item.active .z-nav-icon,.z-category-nav button.active){color:var(--zune-theme-primary)!important}",
    "#app .z-marketplace :is(.z-product-card,.zpc-reference-card,.z-featured-store,.z-directory-store-card,.z-explore-category-card,.z-explore-store-card,.z-cart-summary,.z-account-card){border-radius:var(--zune-theme-radius)!important;background:var(--zune-theme-surface)!important;color:var(--zune-theme-text)!important}",
    "#app .z-marketplace :is(.z-product-card,.zpc-reference-card,.z-featured-store,.z-directory-store-card){border-color:color-mix(in srgb,var(--zune-theme-muted) 22%,transparent)!important;box-shadow:"+shadow+"!important}",
    "#app .z-marketplace :is(.z-section-heading h2,.z-page-title,.zpc-reference-title,.z-product-title){color:var(--zune-theme-text)!important}",
    "#app .z-marketplace :is(.zpc-reference-store,.z-product-meta,.z-global-section-kicker,.z-global-hero p){color:var(--zune-theme-muted)!important}",
    "#app .z-marketplace :is(.zpc-reference-price strong,.z-price,.z-discount-price){color:var(--zune-theme-primary)!important}",
    "#app .z-marketplace .z-global-deals{border-color:var(--zune-theme-accent)!important}",
    "#app .z-marketplace :is(button,a,input,select){font-family:var(--zune-theme-font)!important}",
    "#app .z-marketplace .z-bottom-nav{border-color:color-mix(in srgb,var(--zune-theme-muted) 22%,transparent)!important}"
  ].join("\n");
  const layoutRules={
    catalog:'#app .z-global-section .z-product-grid{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:16px!important}#app .z-global-categories-section .z-home-category-images{grid-template-columns:repeat(8,minmax(0,1fr))!important}@media(max-width:760px){#app .z-global-section .z-product-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}#app .z-global-categories-section .z-home-category-images{grid-template-columns:repeat(4,minmax(0,1fr))!important}}',
    compact:'#app .z-global-section .z-product-grid{grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:9px!important}#app .z-global-section .z-product-card,#app .z-global-section .zpc-reference-card{border-radius:10px!important}#app .z-global-section .zpc-reference-content{padding:8px!important}@media(max-width:760px){#app .z-global-section .z-product-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}}',
    stories:'#app .z-home-carousel{min-height:290px!important;border-radius:24px!important}#app .z-global-hero{min-height:300px!important;border-radius:24px!important}#app .z-global-categories-section .z-home-category-card{border-radius:20px!important}#app .z-global-section .z-product-card{border-radius:20px!important}',
    minimal:'#app .z-global-section .z-product-card,#app .z-global-section .zpc-reference-card,#app .z-global-section .z-featured-store{box-shadow:none!important;border-color:transparent!important}#app .z-global-section .z-product-grid{gap:18px!important}#app .z-global-section .zpc-reference-media{border-radius:8px!important}',
    boutique:'#app .z-global-section .zpc-reference-media,#app .z-global-section .z-product-card .product-image{aspect-ratio:4/5!important}#app .z-global-section .z-product-grid{gap:18px!important}#app .z-global-section .z-section-heading h2{letter-spacing:-.8px!important}#app .z-global-hero{border-radius:26px!important}',
    editorial:'#app .z-global-section .z-product-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:20px!important}#app .z-global-section .zpc-reference-media{aspect-ratio:4/5!important}#app .z-global-section .zpc-reference-content{padding:14px!important}#app .z-global-hero{min-height:340px!important}@media(max-width:760px){#app .z-global-section .z-product-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}}',
    deals:'#app .z-global-deals{background:linear-gradient(125deg,var(--zune-theme-surface),color-mix(in srgb,var(--zune-theme-accent) 18%,white))!important;border:1px solid var(--zune-theme-accent)!important}#app .z-global-deals .z-flash-deals-pill{background:var(--zune-theme-primary)!important;color:white!important}#app .z-global-section .zpc-reference-price strong{font-size:1.08em!important}',
    showcase:'#app .z-global-hero{min-height:360px!important;padding:48px!important;border-radius:26px!important}#app .z-global-hero h1{font-size:clamp(36px,5vw,58px)!important}#app .z-global-benefits>div{border-radius:16px!important;padding:16px!important}',
    hero:'#app .z-global-hero{min-height:420px!important;grid-template-columns:minmax(0,1.2fr) minmax(250px,.8fr)!important;border-radius:28px!important;padding:48px!important}#app .z-home-carousel{min-height:250px!important}@media(max-width:760px){#app .z-global-hero{min-height:240px!important;grid-template-columns:minmax(0,1fr) 90px!important;padding:20px!important}}'
  };
  style.textContent += layoutRules[key] || "";
  const store=surfaceThemes.storefront, product=surfaceThemes.product;
  if(store){
    style.textContent += ["#app :is(.z-store-profile,.z-storefront,.z-store-page,.z-store-header,.z-store-banner){background:var(--zune-store-page)!important;color:var(--zune-store-text)!important;font-family:var(--zune-store-font)!important}","#app :is(.z-store-profile,.z-storefront,.z-store-page) :is(.z-store-card,.z-store-product-card,.z-store-info-card){background:var(--zune-store-surface)!important;color:var(--zune-store-text)!important;border-radius:var(--zune-store-radius)!important;box-shadow:var(--zune-store-shadow)!important}","#app :is(.z-store-profile,.z-storefront,.z-store-page) :is(button,.z-primary-button,.z-follow-button){background:var(--zune-store-primary)!important;color:#fff!important;border-radius:var(--zune-store-radius)!important}","#app :is(.z-store-profile,.z-storefront,.z-store-page) :is(.z-store-name,.z-store-title,.z-store-product-price){color:var(--zune-store-primary)!important}"].join("\n");
    root.style.setProperty("--zune-store-primary",store.primary);root.style.setProperty("--zune-store-page",store.page);root.style.setProperty("--zune-store-surface",store.surface);root.style.setProperty("--zune-store-text",store.text);root.style.setProperty("--zune-store-radius",store.radius);root.style.setProperty("--zune-store-font",'"'+store.font+'",sans-serif');root.style.setProperty("--zune-store-shadow",store.cards==="flat"?"none":"0 8px 20px #0002");
  }
  if(product){
    style.textContent += ["#app :is(.z-product-detail,.z-product-page,.z-product-view){background:var(--zune-product-page)!important;color:var(--zune-product-text)!important;font-family:var(--zune-product-font)!important}","#app :is(.z-product-card,.zpc-reference-card,.z-product-detail-card,.z-product-info,.z-product-specifications){background:var(--zune-product-surface)!important;color:var(--zune-product-text)!important;border-radius:var(--zune-product-radius)!important;box-shadow:var(--zune-product-shadow)!important}","#app :is(.z-product-card,.zpc-reference-card) :is(.zpc-reference-price,.z-price,.z-discount-price){color:var(--zune-product-primary)!important}","#app :is(.z-product-detail,.z-product-page,.z-product-view) :is(button,.z-buy-now,.z-add-to-cart){background:var(--zune-product-primary)!important;color:#fff!important;border-radius:var(--zune-product-radius)!important}"].join("\n");
    root.style.setProperty("--zune-product-primary",product.primary);root.style.setProperty("--zune-product-page",product.page);root.style.setProperty("--zune-product-surface",product.surface);root.style.setProperty("--zune-product-text",product.text);root.style.setProperty("--zune-product-radius",product.radius);root.style.setProperty("--zune-product-font",'"'+product.font+'",sans-serif');root.style.setProperty("--zune-product-shadow",product.cards==="flat"?"none":product.cards==="bold"?"0 8px 24px #b52c2c18":"0 8px 20px #0002");
  }
  root.dataset.zuneThemeName=title;
  window.ZUNE_ACTIVE_MARKETPLACE_THEME={key,title,theme};
  window.dispatchEvent(new CustomEvent("zune:marketplace-theme-applied",{detail:{key,title,theme}}));
}
async function loadMarketplaceTheme() {
  try {
    const {data:deployments,error}=await supabase.from("zune_template_deployments").select("surface,theme_asset_id,is_active").eq("is_active",true).in("surface",["marketplace","storefront","product"]);
    if(error)throw error;
    const active=Object.fromEntries((deployments||[]).map(x=>[x.surface,x.theme_asset_id]));
    if(!active.marketplace){const legacy=await supabase.from("zune_marketplace_theme_settings").select("theme_asset_id").eq("id",1).maybeSingle();if(legacy.error)throw legacy.error;active.marketplace=legacy.data?.theme_asset_id||null;}
    const ids=[...new Set(Object.values(active).filter(Boolean))];
    if(!ids.length){applyTheme(FALLBACK);return;}
    const result=await supabase.from("zune_theme_assets").select("id,title,config,layout,status,version,asset_kind,scope").in("id",ids).eq("asset_kind","theme").eq("scope","official").eq("status","published");
    if(result.error)throw result.error;
    const rows=Object.fromEntries((result.data||[]).map(row=>[row.id,row]));
    const themeFor=id=>{const row=rows[id];if(!row)return null;const meta=row.config?.admin_manager||{};const key=String(meta.template_key||row.config?.template_id||row.layout?.template_id||"classic").toLowerCase().replace(/[^a-z0-9-]/g,"");const legacyPreset={catalog:"emerald",compact:"minimal",stories:"stories",minimal:"minimal",boutique:"boutique",editorial:"luxury",deals:"deals",showcase:"emerald",hero:"midnight",classic:"classic"};return {title:row.title,key,theme:cleanTheme(meta.marketplace_theme||{preset:legacyPreset[key]||key})};};
    const market=themeFor(active.marketplace),store=themeFor(active.storefront),product=themeFor(active.product);
    const base=market||{title:"ZUNE Classic",key:"classic",theme:FALLBACK};
    applyTheme(base.theme,base.title,base.key,{storefront:store?.theme,product:product?.theme});
  } catch(error) {console.warn("ZUNE universal template deployments could not be loaded; using built-in theme.",error);applyTheme(FALLBACK);}
}
applyTheme(FALLBACK);
loadMarketplaceTheme();
window.addEventListener("online",loadMarketplaceTheme);
try { supabase.channel("zune-universal-template-live").on("postgres_changes",{event:"*",schema:"public",table:"zune_template_deployments"},loadMarketplaceTheme).on("postgres_changes",{event:"*",schema:"public",table:"zune_marketplace_theme_settings"},loadMarketplaceTheme).subscribe(); } catch(error) { console.warn("Live theme subscription unavailable; visibility refresh remains enabled.",error); }
document.addEventListener("visibilitychange",()=>{if(!document.hidden)loadMarketplaceTheme();});
