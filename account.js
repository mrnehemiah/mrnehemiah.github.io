import { supabase } from "./supabase.js";

const root = document.getElementById("account-root");
const logoutButton = document.getElementById("account-logout");
const LANG_KEY = "zune_language";
const THEME_KEY = "zune_theme";
const ZUNE_THEMES = [
  {id:"emerald",sw:"Emerald Green",en:"Emerald Green",color:"#087A55"},
  {id:"luxury",sw:"Luxury Dark",en:"Luxury Dark",color:"#C69B36"},
  {id:"ocean",sw:"Ocean Blue",en:"Ocean Blue",color:"#1676C5"},
  {id:"royal",sw:"Royal Purple",en:"Royal Purple",color:"#7546B8"},
  {id:"nature",sw:"Nature",en:"Nature",color:"#426B3D"},
  {id:"blossom",sw:"Blossom Pink",en:"Blossom Pink",color:"#D94F83"},
  {id:"sunset",sw:"Sunset",en:"Sunset",color:"#D65B3C"},
  {id:"minimal",sw:"Minimal Light",en:"Minimal Light",color:"#424B57"}
];
let lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "sw";
const storedTheme = localStorage.getItem(THEME_KEY);
let themeMode = ["system","light","dark"].includes(storedTheme) || ZUNE_THEMES.some(theme => theme.id === storedTheme) ? storedTheme : "system";
const copy = {
  sw: {eyebrow:"AKAUNTI YANGU",profile:"Tazama wasifu",quick:"Njia za haraka",myProfile:"Wasifu",verification:"Uthibitishaji",orders:"Oda zangu",wishlist:"Wishlist",shopping:"Ununuzi",benefits:"Faida za ZUNE",tools:"Zana za ununuzi",cart:"Kikapu cha manunuzi",addresses:"Anwani zangu",recent:"Bidhaa ulizotazama",reviews:"Maoni na tathmini",wallet:"Payments & Wallet",available:"Salio linalopatikana",spending:"Jumla iliyotoka",transactions:"Historia ya miamala",paymentMethods:"Njia za malipo",seller:"Seller Centre",become:"Kuwa Muuzaji",pending:"Maombi yametumwa",pendingText:"Ombi lako la kufungua duka linasubiri kukaguliwa.",approved:"Duka lako limeidhinishwa",sellerText:"Simamia bidhaa, oda na biashara yako.",dashboard:"Fungua Seller Dashboard",settings:"Mipangilio ya Akaunti",personal:"Taarifa binafsi",security:"Password, 2FA na vifaa",notifications:"Notifications",language:"Lugha",appearance:"Muonekano",privacy:"Faragha na usalama",support:"Msaada na Support",about:"Kuhusu ZUNE",logout:"Toka kwenye akaunti",system:"Fuata simu",light:"Light Mode",dark:"Dark Mode",save:"Hifadhi",cancel:"Ghairi",close:"Funga",chooseLanguage:"Chagua lugha",chooseTheme:"Chagua muonekano",active:"Inatumika",customer:"Mteja",sellerRole:"Muuzaji",id:"ZUNE ID",copy:"Nakili",copied:"Imenakiliwa",walletEmpty:"Wallet haijawezeshwa bado.",notReady:"Sehemu hii bado haipatikani.",signIn:"Ingia au jisajili",signInText:"Ingia ili kusimamia akaunti yako.",logoutConfirm:"Una uhakika unataka kutoka kwenye akaunti?",totalIn:"Jumla iliyoingia"},
  en: {eyebrow:"MY ACCOUNT",profile:"View profile",quick:"Quick Access",myProfile:"My Profile",verification:"Verification",orders:"My Orders",wishlist:"Wishlist",shopping:"Shopping",benefits:"ZUNE Benefits",tools:"Shopping Tools",cart:"Shopping Cart",addresses:"My Addresses",recent:"Recently Viewed",reviews:"Reviews & Ratings",wallet:"Payments & Wallet",available:"Available Balance",spending:"Total Spending",transactions:"Transaction History",paymentMethods:"Payment Methods",seller:"Seller Centre",become:"Become a Seller",pending:"Application submitted",pendingText:"Your seller application is waiting for review.",approved:"Your store is approved",sellerText:"Manage your products, orders and business.",dashboard:"Open Seller Dashboard",settings:"Account Settings",personal:"Personal Information",security:"Password, 2FA and devices",notifications:"Notifications",language:"Language",appearance:"Appearance",privacy:"Privacy & Security",support:"Help & Support",about:"About ZUNE",logout:"Log out",system:"Follow device",light:"Light Mode",dark:"Dark Mode",save:"Save",cancel:"Cancel",close:"Close",chooseLanguage:"Choose language",chooseTheme:"Choose appearance",active:"Active",customer:"Customer",sellerRole:"Seller",id:"ZUNE ID",copy:"Copy",copied:"Copied",walletEmpty:"Wallet is not enabled yet.",notReady:"This feature is not available yet.",signIn:"Sign in or create an account",signInText:"Sign in to manage your account.",logoutConfirm:"Are you sure you want to log out?",totalIn:"Total received"}
};
const t = key => copy[lang][key] || key;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = value => new Intl.NumberFormat(lang==="sw"?"sw-TZ":"en-TZ",{style:"currency",currency:"TZS",maximumFractionDigits:0}).format(Number(value)||0);
const systemThemeQuery = window.matchMedia?.("(prefers-color-scheme: dark)");
function applyTheme(){
  const selected = ZUNE_THEMES.find(theme => theme.id === themeMode) || ZUNE_THEMES[0];
  const isSystem = themeMode === "system";
  const isDark = themeMode === "dark" || (isSystem && !!systemThemeQuery?.matches) || selected.id === "luxury";
  const themeId = ["system","light","dark"].includes(themeMode) ? "emerald" : selected.id;
  document.documentElement.setAttribute("data-theme", themeId);
  document.documentElement.dataset.accountTheme = isDark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#0a1711" : selected.color);
}
systemThemeQuery?.addEventListener?.("change", () => { if (themeMode === "system") applyTheme(); });
applyTheme();
function verifiedBadge(){return '<span class="account-name-verified" role="img" aria-label="Verified Account" title="Verified Account"><svg viewBox="-30 -30 60 60" aria-hidden="true"><g fill="#F28C28"><rect x="-22" y="-22" width="44" height="44" rx="6"/><rect x="-22" y="-22" width="44" height="44" rx="6" transform="rotate(30)"/><rect x="-22" y="-22" width="44" height="44" rx="6" transform="rotate(60)"/></g><path d="M-9 0 L-3 6 L10 -7" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';}
function icon(symbol){
  const paths={
    "▣":'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 8h8v8H8z"/>',
    "⌖":'<path d="M12 22s7-6.2 7-13a7 7 0 1 0-14 0c0 6.8 7 13 7 13Z"/><circle cx="12" cy="9" r="2.3"/>',
    "♙":'<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    "⌑":'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    "♧":'<path d="M12 21v-8"/><path d="M12 13C5 13 4 7 7 5c2-1 4 0 5 3 1-3 3-4 5-3 3 2 2 8-5 8Z"/>',
    "⛨":'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    "?":'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.2 1-1.8 1.4-1.8 3"/><path d="M12 17h.01"/>',
    "Ⓩ":'<path d="M5 7h14L5 17h14"/>',
    "文":'<path d="M4 6h16M8 3h8M10 6c0 7-3 10-6 12m6-7 5 5m-1-5 4 6"/>',
    "◐":'<path d="M12 3a9 9 0 1 0 0 18V3Z"/><path d="M12 3a9 9 0 0 1 0 18"/>',
    "↗":'<path d="M7 17 17 7M8 7h9v9"/>',
    "▦":'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2h-2zM18 14h2v6h-6v-2M7 7h.01M17 7h.01M7 17h.01"/>'
  };
  return '<span class="account-row-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(paths[symbol]||'<circle cx="12" cy="12" r="8"/>')+'</svg></span>';
}
function row(symbol,title,description,href,disabled=false){return '<a class="account-list-row account-link-row" href="'+esc(href||"./index.html")+'" '+(disabled?'aria-disabled="true" tabindex="-1"':'')+'>'+icon(symbol)+'<span class="account-row-copy"><b>'+title+'</b><small>'+description+'</small></span><span class="account-row-arrow" aria-hidden="true">›</span></a>';}
function group(title,rows,extraClass=""){return '<section class="account-section account-list-section '+extraClass+'"><h2>'+title+'</h2><div class="account-list-card">'+rows.join("")+'</div></section>';}
function renderGuest(){root.innerHTML='<section class="account-guest"><div class="account-guest-mark">Ⓩ</div><h1>Karibu ZUNE</h1><p>'+t("signInText")+'</p><a class="account-primary-button" href="./index.html">'+t("signIn")+'</a></section>';}
async function init(){
  const {data:{session},error:sessionError}=await supabase.auth.getSession();
  if(sessionError)throw sessionError;
  if(!session?.user){renderGuest();return;}
  const user=session.user;
  const [profileResult,applicationResult,storeResult]=await Promise.all([
    supabase.from("profiles").select("full_name,is_verified,zune_id,role,avatar_path,account_status,removed_at").eq("id",user.id).maybeSingle(),
    supabase.from("seller_applications").select("id,store_name,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(1).maybeSingle(),
    supabase.from("stores").select("id,store_name,logo_url,is_active").eq("owner_id",user.id).maybeSingle()
  ]);
  for(const result of [profileResult,applicationResult,storeResult])if(result.error)throw result.error;
  const profile=profileResult.data||{}, application=applicationResult.data, store=storeResult.data;
  const name=profile.full_name||user.user_metadata?.full_name||user.email?.split("@")[0]||"ZUNE Customer";
  const initials=name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
  const verified=profile.is_verified===true;
  const role=String(profile.role||"customer").toLowerCase();
  const accountStatus=String(profile.account_status||"active").toLowerCase();
  const applicationStatus=String(application?.status||"").toLowerCase();
  const isSeller=role==="vendor"&&accountStatus==="active"&&!profile.removed_at&&applicationStatus==="approved"&&store?.is_active===true;
  const pending=!!application&&["pending","submitted","under_review"].includes(String(application.status||"").toLowerCase());
  let avatar='<span>'+esc(initials)+'</span>';
  if(profile.avatar_path){try{const {data,error}=await supabase.storage.from("zune-avatars").download(profile.avatar_path);if(!error&&data){const url=URL.createObjectURL(data);avatar='<img src="'+url+'" alt="Profile photo">';}}catch(e){console.warn("ZUNE account avatar:",e);}}
  const storeTitle=esc(store?.store_name||application?.store_name||name+"'s Store");
  const storePhoto=String(store?.logo_url||"").trim();
  const safeStorePhoto=/^https:\/\//i.test(storePhoto)?esc(storePhoto):"";
  const sellerBlock=isSeller?'<section class="account-seller-card account-seller-card-modern"><div class="account-seller-cover">'+(safeStorePhoto?'<img class="account-seller-cover-image" src="'+safeStorePhoto+'" alt="'+t("seller")+'" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><div class="account-seller-cover-fallback" hidden>'+icon("▣")+'</div>':'<div class="account-seller-cover-fallback">'+icon("▣")+'</div>')+'<span class="account-seller-cover-shade"></span><span class="account-seller-cover-label">ZUNE · SELLER CENTRE</span><span class="account-approved"><b>✓</b> '+t("approved")+'</span></div><div class="account-seller-body"><div class="account-seller-store-mark">'+icon("▣")+'</div><small class="account-seller-eyebrow">'+(lang==="sw"?"BIASHARA YAKO":"YOUR BUSINESS")+'</small><h3>'+storeTitle+'</h3><p>'+t("sellerText")+'</p><a href="https://mrnehemiah.github.io/zuneacts/" class="account-primary-button account-static-action">'+t("dashboard")+' <span aria-hidden="true">↗</span></a></div></section>':role==="vendor"&&applicationStatus==="approved"?'<section class="account-seller-card is-pending"><div class="account-seller-top"><span class="account-seller-icon">⚠</span><div><b>'+(lang==="sw"?"Duka linahitaji kuhakikiwa":"Store setup needs attention")+'</b><small>'+esc(application.store_name||"ZUNE Store")+'</small></div></div><p>'+(lang==="sw"?"Ombi limeidhinishwa, lakini duka halijathibitishwa kuwa tayari na hai. Wasiliana na Support.":"Your application is approved, but an active store is not available. Contact Support.")+'</p><a href="./support.html" class="account-primary-button account-static-action">'+t("support")+'</a></section>':applicationStatus==="approved"?'<section class="account-seller-card is-pending"><div class="account-seller-top"><span class="account-seller-icon">◷</span><div><b>'+(lang==="sw"?"Ombi limeidhinishwa":"Application approved")+'</b><small>'+(lang==="sw"?"Akaunti ya muuzaji inasubiri kuwekwa tayari":"Seller account setup is still being completed")+'</small></div></div><p>'+(lang==="sw"?"Usitume ombi jingine. Wasiliana na Support ikiwa hali hii itaendelea.":"Do not submit another application. Contact Support if this continues.")+'</p><a href="./support.html" class="account-primary-button account-static-action">'+t("support")+'</a></section>':pending?'<section class="account-seller-card is-pending"><div class="account-seller-top"><span class="account-seller-icon">◷</span><div><b>'+t("pending")+'</b><small>'+esc(application.store_name||"ZUNE Store")+'</small></div></div><p>'+t("pendingText")+'</p><span class="account-status-pill">'+t("pending")+'</span></section>':'<a href="./seller-application.html" class="account-become-seller account-static-action"><span class="account-seller-icon">＋</span><span><b>'+t("become")+'</b><small>'+ (lang==="sw"?"Anzisha duka lako ZUNE":"Start your ZUNE store")+'</small></span><span class="account-row-arrow">›</span></a>';
  root.innerHTML=
    '<section class="account-identity-card"><button type="button" class="account-identity-toggle" aria-expanded="false" aria-controls="account-identity-details"><span class="account-avatar">'+avatar+'</span><span class="account-identity-main"><small class="account-eyebrow">'+t("eyebrow")+'</small><span class="account-name">'+esc(name)+(verified?verifiedBadge():"")+'</span><small class="account-identity-hint">'+t("profile")+'</small></span><span class="account-expand-icon" aria-hidden="true">⌄</span></button><div class="account-identity-details" id="account-identity-details" hidden><span><small>'+t("id")+'</small><b>'+esc(profile.zune_id||"—")+'</b><button type="button" class="account-copy-id" data-copy-id="'+esc(profile.zune_id||"")+'" '+(!profile.zune_id?'disabled':'')+'>'+t("copy")+'</button></span><span><small>Email / Phone</small><b>'+esc(user.email||user.phone||"—")+'</b></span><span><small>'+t("active")+'</small><b>'+esc(profile.account_status||"active")+'</b></span><span><small>Account type</small><b>'+ (isSeller?t("sellerRole"):t("customer"))+'</b></span></div></section>'+
    '<section class="account-section account-quick-section"><h2>'+t("quick")+'</h2><div class="account-quick-grid"><a href="./messages.html" aria-label="Chats">'+icon("▣")+'<small>Chats</small></a><a href="./qr-code.html" aria-label="QR Code">'+icon("▦")+'<small>QR Code</small></a><a href="./orders.html">'+icon("⌑")+'<small>'+t("orders")+'</small></a><a href="./index.html?tab=stores">'+icon("⌖")+'<small>'+(lang==="sw"?"Maduka":"Stores")+'</small></a><a href="./profile.html">'+icon("♙")+'<small>'+t("myProfile")+'</small></a><a href="./verification.html">'+icon("⛨")+'<small>'+t("verification")+'</small></a></div></section>'+
    group(t("shopping"),[
      row("⌖",t("addresses"),lang==="sw"?"Anwani za kupokea bidhaa":"Delivery addresses","./addresses.html"),
      row("♡",t("wishlist"),lang==="sw"?"Bidhaa ulizohifadhi":"Products you have saved","./index.html?tab=saved")
    ],"account-shopping-section")+
    group(t("benefits"),[
      row("◆","ZUNE Rewards",lang==="sw"?"Pointi na zawadi zako":"Your points and rewards","./index.html?tab=features&tool=rewards"),
      row("↗","Referral Program",lang==="sw"?"Alika marafiki na pata zawadi":"Invite friends and earn rewards","./index.html?tab=features&tool=referrals")
    ],"account-benefits-section")+
    group("FINANCE",[row("▤","Finance",lang==="sw"?"Wallet, malipo na historia ya miamala":"Wallet, payments and transaction history","./wallet.html")],"account-finance-section")+

    '<section class="account-section"><h2>'+t("seller")+'</h2>'+sellerBlock+'</section>'+
    group(t("settings"),[
      row("♙",t("personal"),lang==="sw"?"Jina, simu na picha ya wasifu":"Name, phone and profile photo","./profile.html"),
      row("♧",t("notifications"),lang==="sw"?"Taarifa na arifa zako":"Your alerts and updates","./notifications.html"),
      '<button class="account-list-row account-action-row" type="button" data-account-action="language">'+icon("文")+'<span class="account-row-copy"><b>'+t("language")+'</b><small>'+(lang==="sw"?"Kiswahili":"English")+'</small></span><span class="account-row-arrow">›</span></button>',
      '<button class="account-list-row account-action-row" type="button" data-account-action="theme">'+icon("◐")+'<span class="account-row-copy"><b>'+t("appearance")+'</b><small>'+t(themeMode)+'</small></span><span class="account-row-arrow">›</span></button>',
      row("⛨",t("privacy"),lang==="sw"?"Password, 2FA, vifaa, faragha na taarifa zako":"Password, 2FA, devices, privacy and your data","./privacy-security.html")
    ],"account-settings-section")+
    group(t("support"),[
      row("?",t("support"),lang==="sw"?"Pata majibu, tuma ombi na fuatilia msaada":"Find answers, submit a request and track support","./support.html"),
      row("Ⓩ",t("about"),lang==="sw"?"Taarifa rasmi za ZUNE":"Official ZUNE information","./about-zune.html"),
      '<button class="account-list-row account-action-row account-logout-row" type="button" data-account-action="logout">'+icon("↗")+'<span class="account-row-copy"><b>'+t("logout")+'</b></span><span class="account-row-arrow">›</span></button>'
    ],"account-support-section");
  // Click handling is delegated once on #account-root (outside init) so re-renders
  // never stack duplicate listeners.
}
function showChoice(type){
  const isLang=type==="language";
  const options=isLang?[["sw","Kiswahili"],["en","English"]]:[["system",t("system")],["light",t("light")],["dark",t("dark")],...ZUNE_THEMES.filter(theme=>theme.id!=="emerald").map(theme=>[theme.id,lang==="sw"?theme.sw:theme.en])];
  const title=isLang?t("chooseLanguage"):(lang==="sw"?"Chagua mandhari ya ZUNE":"Choose ZUNE theme");
  const current=isLang?lang:themeMode;
  const dialog=document.createElement("dialog");dialog.className="account-choice-dialog";
  dialog.innerHTML='<form method="dialog"><header><b>'+title+'</b><button value="cancel" aria-label="'+t("close")+'">×</button></header>'+options.map(([value,label])=>'<label><input type="radio" name="choice" value="'+value+'" '+(current===value?"checked":"")+'><span>'+label+'</span></label>').join("")+'<button class="account-primary-button" value="save">'+t("save")+'</button></form>';
  document.body.append(dialog);dialog.showModal();
  dialog.addEventListener("close",()=>{const value=dialog.querySelector('input[name="choice"]:checked')?.value;dialog.remove();if(dialog.returnValue!=="save"||!value)return;if(isLang){lang=value;localStorage.setItem(LANG_KEY,value);}else{themeMode=value;localStorage.setItem(THEME_KEY,value);applyTheme();}init().catch(err=>{console.error(err);});});
}
async function logout(){const buttons=root.querySelectorAll('[data-account-action="logout"]');buttons.forEach(b=>b.disabled=true);const {error}=await supabase.auth.signOut();if(error){buttons.forEach(b=>b.disabled=false);alert(error.message||"Logout failed");return;}location.replace("./index.html");}

root.addEventListener("click", async event => {
  const toggle = event.target.closest(".account-identity-toggle");
  if (toggle && root.contains(toggle)) {
    const details = document.getElementById(toggle.getAttribute("aria-controls"));
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    toggle.closest(".account-identity-card")?.classList.toggle("is-expanded", !expanded);
    if (details) details.hidden = expanded;
    return;
  }
  const copyButton = event.target.closest("[data-copy-id]");
  if (copyButton && root.contains(copyButton)) {
    const id = copyButton.dataset.copyId;
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
      copyButton.textContent = t("copied");
    } catch {
      alert(id);
    }
    return;
  }
  const action = event.target.closest("[data-account-action]")?.dataset.accountAction;
  if (action === "language") showChoice("language");
  if (action === "theme") showChoice("theme");
  if (action === "logout" && await window.ZUNE_DIALOG.confirm(t("logoutConfirm"),{title:t("logout"),confirmText:t("logout"),cancelText:t("cancel")})) await logout();
});

init().catch(error=>{console.error("ZUNE Account:",error);root.innerHTML='<section class="account-error" role="alert"><p>Imeshindikana kupakia akaunti. Tafadhali hakikisha intaneti kisha ujaribu tena.</p><button type="button" class="account-primary-button" id="account-retry">Jaribu tena</button></section>';
  root.querySelector("#account-retry")?.addEventListener("click",()=>location.reload());});
