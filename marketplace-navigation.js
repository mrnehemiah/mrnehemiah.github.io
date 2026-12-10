// ZUNE Universal Marketplace Navigation — shared standalone-page controller.
import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";
const path=location.pathname.split("/").pop()||"index.html";
const requestedTab=new URLSearchParams(location.search).get("tab")||"home";
// Reels keeps its agreed independent full-screen experience without bottom navigation.
if(path==="index.html"&&requestedTab==="reels") document.documentElement.classList.add("zune-reels-navigation-independent");
let active=path==="account.html"?"account":path==="index.html"&&["home","stores","categories","saved"].includes(requestedTab)?requestedTab:"";
if(!(path==="index.html"&&requestedTab==="reels")){
const en=localStorage.getItem("zune_language")==="en";
const labels=en?["Home","Stores","Categories","Wishlist","Account"]:["Nyumbani","Maduka","Makundi","Wishlist","Akaunti"];
const tabs=[
 ["home","./index.html",'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>'],
 ["stores","./index.html?tab=stores",'<path d="M3 10h18l-1.5-6h-15L3 10Z"/><path d="M5 10v10h14V10M9 20v-6h6v6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>'],
 ["categories","./index.html?tab=categories",'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'],
 ["saved","./index.html?tab=saved",'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>'],
 ["account","./account.html",'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>']
];
const nav=document.createElement("nav");
nav.className="z-bottom-nav z-main-marketplace-nav";
nav.setAttribute("aria-label",en?"Main navigation":"Urambazaji mkuu");
nav.innerHTML=tabs.map(([id,url,svg],i)=>'<a class="z-nav-item '+(active===id?"active":"")+'" href="'+url+'" '+(active===id?'aria-current="page"':"")+'><span class="z-nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg+'</svg></span><small>'+labels[i]+'</small></a>').join("");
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
  accountIcon.innerHTML = avatarObjectUrl
    ? '<img class="z-nav-avatar" src="' + avatarObjectUrl + '" alt="" aria-hidden="true">'
    : '<span class="z-nav-avatar-fallback" aria-hidden="true">' + fallbackInitials(name).replace(/[&<>"]/g, "") + '</span>';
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
      .select("full_name,avatar_path").eq("id", user.id).maybeSingle();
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
nav.addEventListener("click",event=>{
 const link=event.target.closest(".z-nav-item.active");
 if(!link)return;
 event.preventDefault();
 window.scrollTo({top:0,behavior:"smooth"});
 window.dispatchEvent(new CustomEvent("zune:refresh-active-page",{detail:{page:active}}));
});
// Smart badges are only displayed when a page supplies a real, current count.
window.addEventListener("zune:navigation-badge",event=>{
 const detail=event.detail||{},target=nav.querySelector('[data-nav-badge="'+String(detail.destination||"")+'"]');
 if(!target)return;
 const count=Math.max(0,Math.floor(Number(detail.count)||0));
 target.textContent=count>99?"99+":String(count);target.hidden=count===0;
});
// Keep navigation out of the way during movement in either direction.
// Reveal it as soon as scrolling settles, with scrollend plus a short fallback.
let scrollStopTimer=null;
const revealNavigation=()=>nav.classList.remove("is-hidden");
const hideNavigation=()=>nav.classList.add("is-hidden");
window.addEventListener("scroll",()=>{
 hideNavigation();
 if(scrollStopTimer!==null)window.clearTimeout(scrollStopTimer);
 scrollStopTimer=window.setTimeout(revealNavigation,140);
},{passive:true});
window.addEventListener("scrollend",()=>{
 if(scrollStopTimer!==null){window.clearTimeout(scrollStopTimer);scrollStopTimer=null;}
 revealNavigation();
},{passive:true});
// A tap near the bottom edge is an explicit, easy-to-find navigation reveal.
const revealFromBottomEdge=event=>{
 const y=event.clientY??event.touches?.[0]?.clientY;
 if(typeof y==="number"&&y>=window.innerHeight-112)revealNavigation();
};
document.addEventListener("pointerdown",revealFromBottomEdge,{passive:true});
document.addEventListener("touchstart",revealFromBottomEdge,{passive:true});
nav.addEventListener("focusin",revealNavigation);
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
import("./marketplace-navigation-state.js?v=20261207-adaptive-state-1").catch(error=>console.warn("ZUNE navigation state module:",error));

}
