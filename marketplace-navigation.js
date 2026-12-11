// ZUNE Universal Marketplace Navigation — shared standalone-page controller.
import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";
const path=location.pathname.split("/").pop()||"index.html";
const requestedTab=new URLSearchParams(location.search).get("tab")||"home";
// Reels keeps its agreed independent full-screen experience without bottom navigation.
if(path==="index.html"&&requestedTab==="reels") document.documentElement.classList.add("zune-reels-navigation-independent");
let active=path==="account.html"?"account":path==="cart.html"?"cart":path==="index.html"&&["home","categories","stores"].includes(requestedTab)?requestedTab:"home";
if(!(path==="index.html"&&requestedTab==="reels")){
const en=localStorage.getItem("zune_language")==="en";
const labels=en?["Home","Categories","Stores","Cart","Account"]:["Nyumbani","Makundi","Maduka","Kikapu","Akaunti"];
const tabs=[
 ["home","./index.html",'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>'],
 ["categories","./index.html?tab=categories",'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'],
 ["stores","./index.html?tab=stores",'<path d="M3 10h18l-1.5-6h-15L3 10Z"/><path d="M5 10v10h14V10M9 20v-6h6v6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>'],
 ["cart","./cart.html",'<path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.5L22 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/>'],
 ["account","./account.html",'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>']
];
const nav=document.createElement("nav");
nav.className="z-bottom-nav z-main-marketplace-nav";
nav.setAttribute("aria-label",en?"Main navigation":"Urambazaji mkuu");
nav.innerHTML=tabs.map(([id,url,svg],i)=>'<a class="z-nav-item '+(active===id?"active":"")+'" data-nav-destination="'+id+'" href="'+url+'" aria-label="'+labels[i]+'" title="'+labels[i]+'" '+(active===id?'aria-current="page"':"")+'><span class="z-nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg+'</svg></span><span class="z-nav-state-badge '+(id==="cart"?"z-cart-bubble":"")+'" data-nav-badge="'+id+'" hidden aria-live="polite"></span></a>').join("");
document.body.appendChild(nav);
window.addEventListener("zune:navigation-active",event=>{
 const page=String(event.detail?.page||"home");
 const selected=page==="me"?"account":page==="saved"?"saved":page==="categories"?"categories":page==="stores"?"stores":page==="home"?"home":"";
 active=selected;
 nav.querySelectorAll(".z-nav-item").forEach(link=>{
  const href=link.getAttribute("href")||"";
  const isActive=selected==="account"?href==="./account.html":selected==="home"?href==="./index.html":selected==="stores"?href==="./index.html?tab=stores":selected==="categories"?href==="./index.html?tab=categories":selected==="saved"?href==="./index.html?tab=saved":false;
  link.classList.toggle("active",isActive);
  if(isActive)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
 });
});

// Facebook-style Account destination: use the signed-in customer's real
// private avatar from profiles.avatar_path in the zune-avatars bucket.
const accountLink = nav.querySelector('.z-nav-item[href="./account.html"]');
const accountIcon = accountLink?.querySelector(".z-nav-icon");
let avatarObjectUrl = "";
let avatarChannel = null;
let avatarRequest = 0;
const fallbackInitials = name => String(name || "Z")
  .trim().split(/\\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase() || "Z";

function paintAccountAvatar(profile, email) {
  if (!accountLink || !accountIcon) return;
  const name = profile?.full_name || email?.split("@")[0] || "Account";
  accountLink.setAttribute("aria-label", (en ? "Account: " : "Akaunti: ") + name);
  accountLink.title = name;
  accountIcon.innerHTML = (avatarObjectUrl
    ? '<img class="z-nav-avatar" src="' + avatarObjectUrl + '" alt="" aria-hidden="true">'
    : '<span class="z-nav-avatar-fallback" aria-hidden="true">' + fallbackInitials(name).replace(/[&<>"]/g, "") + '</span>') + (profile?.is_verified ? '<span class="z-nav-verified" aria-label="Verified account">✓</span>' : "");
}

async function refreshAccountAvatar(user) {
  const request = ++avatarRequest;
  if (avatarObjectUrl) URL.revokeObjectURL(avatarObjectUrl);
  avatarObjectUrl = "";
  if (!user?.id) {
    paintAccountAvatar(null, "");
    if (avatarChannel) supabase.removeChannel(avatarChannel);
    avatarChannel = null;
    return;
  }
  paintAccountAvatar(user.user_metadata || {}, user.email);
  try {
    const { data, error } = await supabase.from("profiles")
      .select("full_name,avatar_path,is_verified").eq("id", user.id).maybeSingle();
    if (error) throw error;
    if (request !== avatarRequest) return;
    let nextUrl = "";
    if (data?.avatar_path) {
      const { data: blob, error: downloadError } = await supabase.storage
        .from("zune-avatars").download(data.avatar_path);
      if (!downloadError && blob && request === avatarRequest) nextUrl = URL.createObjectURL(blob);
      else if (downloadError) console.warn("ZUNE navigation avatar:", downloadError.message);
    }
    if (request !== avatarRequest) {
      if (nextUrl) URL.revokeObjectURL(nextUrl);
      return;
    }
    if (avatarObjectUrl) URL.revokeObjectURL(avatarObjectUrl);
    avatarObjectUrl = nextUrl;
    paintAccountAvatar(data || user.user_metadata || {}, user.email);
  } catch (error) {
    if (request === avatarRequest) console.warn("ZUNE navigation avatar load:", error?.message || error);
  }
}

(async () => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    await refreshAccountAvatar(user);
    if (user?.id) {
      avatarChannel = supabase.channel("zune-nav-profile-" + user.id)
        .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: "id=eq." + user.id }, async payload => {
          const latest = await supabase.auth.getUser();
          if (latest.data?.user?.id === user.id) await refreshAccountAvatar(latest.data.user);
        }).subscribe();
    }
    supabase.auth.onAuthStateChange(async (_event, session) => {
      if (avatarChannel) supabase.removeChannel(avatarChannel);
      avatarChannel = null;
      await refreshAccountAvatar(session?.user || null);
      if (session?.user?.id) {
        avatarChannel = supabase.channel("zune-nav-profile-" + session.user.id)
          .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: "id=eq." + session.user.id }, () => refreshAccountAvatar(session.user))
          .subscribe();
      }
    });
  } catch (error) {
    console.warn("ZUNE navigation avatar startup:", error?.message || error);
  }
})();
nav.addEventListener("click", event => {
 const link = event.target.closest(".z-nav-item");
 if (!link || !nav.contains(link)) return;
 event.preventDefault();
 const destination = link.dataset.navDestination || "";

 // Do not reload the current page when its tab is tapped again.
 if (link.classList.contains("active")) {
  if (destination === "home" || destination === "categories" || destination === "stores") {
   window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return;
 }

 // Public destinations must never wait for a network auth request.
 if (destination !== "cart" && destination !== "account") {
  window.location.assign(link.href);
  return;
 }

 // getSession reads the locally stored session; unlike getUser it does not
 // need a round trip to the Auth server before navigation can continue.
 void supabase.auth.getSession().then(({ data, error }) => {
  if (error) console.warn("ZUNE navigation session check:", error.message);
  const user = data?.session?.user;
  if (!user) {
   window.location.assign("./index.html?auth=login&next=" + destination);
   return;
  }
  window.location.assign(link.href);
 }).catch(error => {
  console.warn("ZUNE navigation session check:", error?.message || error);
  // A temporary Auth service issue must not leave the control unresponsive.
  window.location.assign(link.href);
 });
});
// Smart badges are only displayed when a page supplies a real, current count.
window.addEventListener("zune:navigation-badge",event=>{
 const detail=event.detail||{},target=nav.querySelector('[data-nav-badge="'+String(detail.destination||"")+'"]');
 if(!target)return;
 const count=Math.max(0,Math.floor(Number(detail.count)||0));
 target.textContent=count>99?"99+":String(count);target.hidden=count===0;
});
// Approved navigation remains visible while scrolling.
nav.classList.remove('is-hidden');
// Wallet has a compact adaptive header; other standalone pages retain their own page headers.
if(path==="wallet.html"&&!document.querySelector(".z-universal-wallet-header")){
 const header=document.createElement("header");header.className="z-universal-wallet-header";
 header.innerHTML='<a href="./index.html" class="z-universal-wallet-brand" aria-label="ZUNE Home">ZUNE</a><div><a href="./cart.html" aria-label="Cart" class="z-universal-wallet-action"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.5L22 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/></svg></a><a href="./notifications.html" aria-label="Notifications" class="z-universal-wallet-action"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 8a6 6 0 0 0-12 0c0 4.8-1.6 6.5-2.7 7.8A1 1 0 0 0 4 17.5h16a1 1 0 0 0 .7-1.7C19.6 14.5 18 12.8 18 8ZM9.5 20a2.5 2.5 0 0 0 5 0"/></svg></a></div>';
 document.body.insertBefore(header,document.body.firstChild);
}
// Cart shortcut is placed in the current page header when that header has an action area.
const actionHost=document.querySelector(".orders-top-actions,.account-top-actions,.z-home-actions,.zdt-top");
if(actionHost&&!actionHost.querySelector("[data-universal-cart]")&&path!=="cart.html"){
 const cart=document.createElement("a");cart.href="./cart.html";cart.className="z-icon-button zun-global-cart-shortcut";cart.dataset.universalCart="1";cart.setAttribute("aria-label",en?"Cart":"Kikapu");
 cart.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.5L22 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/></svg><span class="z-cart-badge" data-cart-count hidden>0</span>';
 actionHost.prepend(cart);
}
// Read only the active user's local cart cache; never display another account's cart count.
(async()=>{
 try{
  const {supabase}=await import("./supabase.js?v=jsdelivr-sdk-20261128");
  const {data:{user}}=await supabase.auth.getUser();
  if(!user?.id)return;
  const raw=localStorage.getItem("zune_cart:"+user.id);
  const items=raw?JSON.parse(raw):[];
  const count=Array.isArray(items)?items.reduce((sum,item)=>sum+Math.max(0,Number(item.quantity)||0),0):0;
  document.querySelectorAll("[data-cart-count]").forEach(badge=>{badge.textContent=count>99?"99+":String(count);badge.hidden=count===0;});
 }catch(error){console.warn("ZUNE navigation cart badge:",error?.message||error);}
})();

// Account-scoped adaptive counts, realtime refresh and offline read-only fallback.
import("./marketplace-navigation-state.js?v=20261211-cart-tab-badges").catch(error=>console.warn("ZUNE navigation state module:",error));

}
