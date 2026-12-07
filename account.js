import { supabase } from "./supabase.js";

const root = document.getElementById("account-root");
const LANG_KEY = "zune_language";
const THEME_KEY = "zune_theme";
const THEMES = [
  {id:"emerald",sw:"Emerald Green",en:"Emerald Green",color:"#087A55"},
  {id:"luxury",sw:"Luxury Dark",en:"Luxury Dark",color:"#C69B36"},
  {id:"ocean",sw:"Ocean Blue",en:"Ocean Blue",color:"#1676C5"},
  {id:"royal",sw:"Royal Purple",en:"Royal Purple",color:"#7546B8"},
  {id:"nature",sw:"Nature",en:"Nature",color:"#426B3D"},
  {id:"blossom",sw:"Blossom Pink",en:"Blossom Pink",color:"#D94F83"},
  {id:"sunset",sw:"Sunset",en:"Sunset",color:"#D65B3C"},
  {id:"minimal",sw:"Minimal Light",en:"Minimal Light",color:"#424B57"}
];
let lang = localStorage.getItem(LANG_KEY)==="en" ? "en" : "sw";
let themeMode = localStorage.getItem(THEME_KEY) || "system";
if(!["system","light","dark",...THEMES.map(x=>x.id)].includes(themeMode)) themeMode="system";
const words={
 sw:{eyebrow:"AKAUNTI YA MNUNUZI",title:"Akaunti yangu",subtitle:"Simamia ununuzi na taarifa zako zote sehemu moja.",profile:"Tazama wasifu",edit:"Hariri wasifu",quick:"Njia za haraka",orders:"Oda zangu",wishlist:"Wishlist",messages:"Ujumbe",coupons:"QR Code yangu",shopping:"Ununuzi na Uwasilishaji",cart:"Kikapu cha manunuzi",track:"Fuatilia oda",payments:"Malipo na Wallet",returns:"Marejesho na Refunds",myAccount:"Akaunti yangu",personal:"Taarifa binafsi",addresses:"Anwani zangu",qr:"QR Code yangu",stores:"Maduka ninayofuatilia",settings:"Mipangilio na Msaada",security:"Usalama na Faragha",notifications:"Mipangilio ya arifa",appearance:"Muonekano na Mandhari",support:"Msaada na Support",about:"Kuhusu ZUNE",logout:"Toka kwenye akaunti",id:"ZUNE ID",copy:"Nakili",copied:"Imenakiliwa",verified:"Akaunti imethibitishwa",notVerified:"Akaunti haijathibitishwa",active:"Hali ya akaunti",customer:"Mnunuzi",system:"Fuata simu",light:"Light Mode",dark:"Dark Mode",save:"Hifadhi",cancel:"Ghairi",close:"Funga",chooseLanguage:"Chagua lugha",chooseTheme:"Chagua mandhari",logoutConfirm:"Una uhakika unataka kutoka kwenye akaunti?",signIn:"Ingia au jisajili",signInText:"Ingia ili kuona na kusimamia akaunti yako.",guest:"Karibu ZUNE",error:"Imeshindikana kupakia akaunti. Hakikisha intaneti kisha ujaribu tena.",retry:"Jaribu tena"},
 en:{eyebrow:"BUYER ACCOUNT",title:"My Account",subtitle:"Manage your shopping and personal details in one place.",profile:"View profile",edit:"Edit profile",quick:"Quick Access",orders:"My Orders",wishlist:"Wishlist",messages:"Messages",coupons:"My QR Code",shopping:"Shopping & Delivery",cart:"Shopping Cart",track:"Track Orders",payments:"Payments & Wallet",returns:"Returns & Refunds",myAccount:"My Account",personal:"Personal Information",addresses:"My Addresses",qr:"My QR Code",stores:"Following Stores",settings:"Settings & Support",security:"Security & Privacy",notifications:"Notification Settings",appearance:"Appearance & Theme",support:"Help & Support",about:"About ZUNE",logout:"Log out",id:"ZUNE ID",copy:"Copy",copied:"Copied",verified:"Account verified",notVerified:"Account not verified",active:"Account status",customer:"Buyer",system:"Follow device",light:"Light Mode",dark:"Dark Mode",save:"Save",cancel:"Cancel",close:"Close",chooseLanguage:"Choose language",chooseTheme:"Choose theme",logoutConfirm:"Are you sure you want to log out?",signIn:"Sign in or create an account",signInText:"Sign in to view and manage your account.",guest:"Welcome to ZUNE",error:"Could not load your account. Check your connection and try again.",retry:"Try again"}
};
const t=k=>words[lang][k]||k;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const icons={
 orders:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
 heart:'<path d="M20.8 8.8c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/>',
 chat:'<path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.8 8.8 0 0 1-3.6-.8L4 20l1.2-3.5A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z"/><path d="M8 11h8M8 14h5"/>',
 ticket:'<path d="M4 7a2 2 0 0 0 0 4v2a2 2 0 0 0 0 4h16a2 2 0 0 0 0-4v-2a2 2 0 0 0 0-4Z"/><path d="M14 7v2m0 3v2m0 3v1"/>',
 cart:'<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
 truck:'<path d="M3 6h11v11H3zM14 10h4l3 3v4h-7z"/><circle cx="7.5" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/>',
 wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/>',
 return:'<path d="M4 8h10a6 6 0 1 1-5.7 8"/><path d="m8 4-4 4 4 4"/>',
 user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>',
 pin:'<path d="M20 10c0 5.5-8 11-8 11S4 15.5 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 qr:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2v6h-6v-2"/>',
 store:'<path d="M4 10v10h16V10M3 10l2-6h14l2 6"/><path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 20v-6h6v6"/>',
 shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
 bell:'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 palette:'<path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.4-3.4 1.8 1.8 0 0 1 1.3-3.1H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z"/><path d="M7.5 10h.01M11 7h.01M15.5 8.5h.01"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-1.2 1-1.7 1.4-1.7 3M12 17h.01"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
 logout:'<path d="M10 17l5-5-5-5M15 12H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
 search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>'
};
function ico(key){return '<span class="account-row-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(icons[key]||icons.info)+'</svg></span>';}
function row(key,title,desc,url){return '<a class="account-list-row account-link-row" href="'+esc(url)+'">'+ico(key)+'<span class="account-row-copy"><b>'+esc(title)+'</b><small>'+esc(desc)+'</small></span><span class="account-row-arrow" aria-hidden="true">›</span></a>';}
function group(title,items,cls=""){return '<section class="account-section account-list-section '+cls+'"><h2>'+title+'</h2><div class="account-list-card">'+items.join("")+'</div></section>';}
function badge(){return '<span class="account-name-verified" role="img" aria-label="Verified account" title="Verified account"><svg viewBox="-30 -30 60 60" aria-hidden="true"><g fill="#F28C28"><rect x="-22" y="-22" width="44" height="44" rx="6"/><rect x="-22" y="-22" width="44" height="44" rx="6" transform="rotate(30)"/><rect x="-22" y="-22" width="44" height="44" rx="6" transform="rotate(60)"/></g><path d="M-9 0  -3 6 10 -7" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';}
const media=window.matchMedia?.("(prefers-color-scheme: dark)");
function applyTheme(){const selected=THEMES.find(x=>x.id===themeMode)||THEMES[0];const dark=themeMode==="dark"||(themeMode==="system"&&!!media?.matches)||selected.id==="luxury";document.documentElement.dataset.theme=["system","light","dark"].includes(themeMode)?"emerald":selected.id;document.documentElement.dataset.accountTheme=dark?"dark":"light";document.querySelector('meta[name="theme-color"]')?.setAttribute("content",dark?"#0a1711":selected.color);}
media?.addEventListener?.("change",()=>{if(themeMode==="system")applyTheme();});
applyTheme();
function guest(){root.innerHTML='<section class="account-guest"><div class="account-guest-mark">Ⓩ</div><h1>'+t("guest")+'</h1><p>'+t("signInText")+'</p><a class="account-primary-button" href="./index.html">'+t("signIn")+'</a></section>';}
async function init(){
 const {data:{user},error}=await supabase.auth.getUser();if(error)throw error;if(!user){guest();return;}
 const {data:profile,error:profileError}=await supabase.from("profiles").select("full_name,is_verified,zune_id,avatar_path,account_status").eq("id",user.id).maybeSingle();if(profileError){console.warn("ZUNE profile details unavailable; using signed-in account metadata.",profileError);profile=null;}
 const name=profile?.full_name||user.user_metadata?.full_name||user.email?.split("@")[0]||"ZUNE Customer";
 const initials=name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
 let avatar='<span>'+esc(initials)+'</span>';
 if(profile?.avatar_path){try{const {data,error}=await supabase.storage.from("zune-avatars").download(profile.avatar_path);if(!error&&data)avatar='<img src="'+URL.createObjectURL(data)+'" alt="Profile photo">';}catch(e){console.warn("ZUNE profile image:",e);}}
 const verified=profile?.is_verified===true;
 root.innerHTML=
 '<section class="account-identity-card account-buyer-identity"><div class="account-buyer-cover"><span class="account-cover-wordmark">ⓏⓊⓃⒺ</span><span class="account-cover-caption">'+t("eyebrow")+'</span></div><div class="account-buyer-profile"><div class="account-avatar account-tanzania-avatar">'+avatar+'</div><div class="account-buyer-details"><div class="account-name">'+esc(name)+(verified?badge():"")+'</div><small>'+esc(user.email||user.phone||"")+'</small><span class="account-verification-line">'+(verified?'● '+t("verified"):'○ '+t("notVerified"))+'</span></div><a class="account-edit-profile" href="./profile.html">'+t("edit")+'</a></div><button type="button" class="account-identity-toggle account-identity-toggle-buyer" aria-expanded="false" aria-controls="account-identity-details"><span>'+t("profile")+'</span><span class="account-expand-icon">⌄</span></button><div class="account-identity-details" id="account-identity-details" hidden><span><small>'+t("id")+'</small><b>'+esc(profile?.zune_id||"—")+'</b><button type="button" class="account-copy-id" data-copy-id="'+esc(profile?.zune_id||"")+'" '+(!profile?.zune_id?"disabled":"")+'>'+t("copy")+'</button></span><span><small>'+t("active")+'</small><b>'+esc(profile?.account_status||"active")+'</b></span><span><small>Account type</small><b>'+t("customer")+'</b></span></div></section>'+
 '<section class="account-section account-quick-section"><div class="account-section-heading"><h2>'+t("quick")+'</h2><a href="./orders.html">'+(lang==="sw"?"Zote":"View all")+' ›</a></div><div class="account-quick-grid">'+
 '<a href="./orders.html">'+ico("orders")+'<small>'+t("orders")+'</small></a><a href="./index.html?tab=saved">'+ico("heart")+'<small>'+t("wishlist")+'</small></a><a href="./messages.html">'+ico("chat")+'<small>'+t("messages")+'</small></a><a href="./qr-code.html">'+ico("qr")+'<small>'+t("coupons")+'</small></a></div></section>'+
 group(t("shopping"),[
 row("cart",t("cart"),lang==="sw"?"Bidhaa ulizoweka tayari kununua":"Items ready for checkout","./cart.html"),
 row("truck",t("track"),lang==="sw"?"Hali ya oda na safari ya mzigo":"Order status and delivery progress","./orders.html"),
 row("wallet",t("payments"),lang==="sw"?"Salio na historia ya miamala":"Balance and transaction history","./wallet.html"),
 row("return",t("returns"),lang==="sw"?"Omba au fuatilia marejesho":"Request or track a return","./orders.html")
 ],"account-shopping-section")+
 group(t("myAccount"),[
 row("user",t("personal"),lang==="sw"?"Jina, simu na picha ya wasifu":"Name, phone and profile photo","./profile.html"),
 row("pin",t("addresses"),lang==="sw"?"Anwani za kupokea bidhaa":"Where your orders are delivered","./addresses.html"),
 row("qr",t("qr"),lang==="sw"?"Kitambulisho chako cha QR":"Your account QR identity","./qr-code.html"),
 row("store",t("stores"),lang==="sw"?"Maduka unayoyapenda":"Stores you follow","./index.html?tab=stores")
 ],"account-personal-section")+
 group(t("settings"),[
 row("shield",t("security"),lang==="sw"?"Password, faragha na vifaa vilivyounganishwa":"Password, privacy and connected devices","./privacy-security.html"),
 row("bell",t("notifications"),lang==="sw"?"Dhibiti arifa za akaunti":"Manage your account alerts","./notifications.html"),
 '<button class="account-list-row account-action-row" type="button" data-account-action="theme">'+ico("palette")+'<span class="account-row-copy"><b>'+t("appearance")+'</b><small>'+t(themeMode)+'</small></span><span class="account-row-arrow">›</span></button>'
 ],"account-settings-section")+
 group(t("support"),[
 row("help",t("support"),lang==="sw"?"Pata msaada na tuma ombi":"Get help and contact support","./support.html"),
 row("info",t("about"),lang==="sw"?"Taarifa rasmi za ZUNE":"Official ZUNE information","./about-zune.html"),
 '<button class="account-list-row account-action-row" type="button" data-account-action="language">'+ico("globe")+'<span class="account-row-copy"><b>'+(lang==="sw"?"Lugha":"Language")+'</b><small>'+(lang==="sw"?"Kiswahili":"English")+'</small></span><span class="account-row-arrow">›</span></button>',
 '<button class="account-list-row account-action-row account-logout-row" type="button" data-account-action="logout">'+ico("logout")+'<span class="account-row-copy"><b>'+t("logout")+'</b></span><span class="account-row-arrow">›</span></button>'
 ],"account-support-section");
}
function choose(type){
 const language=type==="language";const options=language?[["sw","Kiswahili"],["en","English"]]:[["system",t("system")],["light",t("light")],["dark",t("dark")],...THEMES.filter(x=>x.id!=="emerald").map(x=>[x.id,lang==="sw"?x.sw:x.en])];
 const current=language?lang:themeMode;const dialog=document.createElement("dialog");dialog.className="account-choice-dialog";
 dialog.innerHTML='<form method="dialog"><header><b>'+(language?t("chooseLanguage"):t("chooseTheme"))+'</b><button value="cancel" aria-label="'+t("close")+'">×</button></header>'+options.map(([v,label])=>'<label><input type="radio" name="choice" value="'+v+'" '+(current===v?"checked":"")+'><span>'+label+'</span></label>').join("")+'<button class="account-primary-button" value="save">'+t("save")+'</button></form>';
 document.body.append(dialog);dialog.showModal();dialog.addEventListener("close",()=>{const value=dialog.querySelector('input[name="choice"]:checked')?.value;const saved=dialog.returnValue==="save";dialog.remove();if(!saved||!value)return;if(language){lang=value;localStorage.setItem(LANG_KEY,value);}else{themeMode=value;localStorage.setItem(THEME_KEY,value);applyTheme();}init().catch(console.error);});
}
async function logout(){if(window.ZUNE_DIALOG?.confirm){if(!await window.ZUNE_DIALOG.confirm(t("logoutConfirm"),{title:t("logout"),confirmText:t("logout"),cancelText:t("cancel")}))return;}else if(!confirm(t("logoutConfirm")))return;const {error}=await supabase.auth.signOut();if(error){alert(error.message);return;}location.replace("./index.html");}
root.addEventListener("click",async event=>{
 const toggle=event.target.closest(".account-identity-toggle");if(toggle&&root.contains(toggle)){const details=root.querySelector("#account-identity-details");const expanded=toggle.getAttribute("aria-expanded")==="true";toggle.setAttribute("aria-expanded",String(!expanded));toggle.closest(".account-identity-card")?.classList.toggle("is-expanded",!expanded);if(details)details.hidden=expanded;return;}
 const copy=event.target.closest("[data-copy-id]");if(copy){try{await navigator.clipboard.writeText(copy.dataset.copyId);copy.textContent=t("copied");}catch{alert(copy.dataset.copyId);}return;}
 const action=event.target.closest("[data-account-action]")?.dataset.accountAction;if(action==="theme"||action==="language")choose(action);if(action==="logout")await logout();
});
init().catch(error=>{console.error("ZUNE Buyer Account:",error);root.innerHTML='<section class="account-error" role="alert"><p>'+t("error")+'</p><button type="button" class="account-primary-button" id="account-retry">'+t("retry")+'</button></section>';root.querySelector("#account-retry")?.addEventListener("click",()=>location.reload());});
