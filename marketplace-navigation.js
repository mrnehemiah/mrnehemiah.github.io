// ZUNE Marketplace — one shared buyer navigation for standalone marketplace pages.
const path = location.pathname.split("/").pop() || "index.html";
const requestedTab = new URLSearchParams(location.search).get("tab") || "home";
const active = path === "account.html" || path === "notifications.html" || path === "wallet.html" ? "me" : path === "orders.html" || path === "delivery.html" ? "orders" : path === "cart.html" ? "" : path === "wishlist.html" ? "saved" : ["home","explore","stores","saved"].includes(requestedTab) ? requestedTab : "home";
const labels = localStorage.getItem("zune_language") === "en"
  ? ["Home","Explore","Stores","Wishlist","Orders","Account"]
  : ["Nyumbani","Gundua","Maduka","Wishlist","Oda","Akaunti"];
const tabs = [
  ["home","./index.html",'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>'],
  ["explore","./index.html?tab=explore",'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5M8 10.8h5.6M10.8 8v5.6"/>'],
  ["stores","./index.html?tab=stores",'<path d="M3 10h18l-1.2-6H4.2L3 10Z"/><path d="M5 10v10h14V10M9 20v-6h6v6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>'],
  ["saved","./index.html?tab=saved",'<path d="M20.8 8.8c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/>'],
  ["orders","./orders.html",'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'],
  ["me","./account.html",'<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>']
];
const nav=document.createElement("nav");
nav.className="z-bottom-nav z-main-marketplace-nav";
nav.setAttribute("aria-label",localStorage.getItem("zune_language")==="en"?"Main navigation":"Urambazaji mkuu");
nav.innerHTML=tabs.map(([id,url,svg],i)=>'<a class="z-nav-item '+(active===id?'active':'')+'" href="'+url+'" '+(active===id?'aria-current="page"':'')+'><span class="z-nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg+'</svg></span><small>'+labels[i]+'</small></a>').join("");
document.body.appendChild(nav);
