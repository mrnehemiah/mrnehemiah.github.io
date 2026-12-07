// ZUNE Marketplace — shared five-item buyer navigation for standalone buyer pages.
const path = location.pathname.split("/").pop() || "index.html";
if (path !== "account.html") {
  const requestedTab = new URLSearchParams(location.search).get("tab") || "home";
  const active = path === "wallet.html" ? "wallet"
    : path === "orders.html" ? "tracking"
    : path === "delivery.html" ? "tracking"
    : path === "notifications.html" ? ""
    : ["home","explore","wallet"].includes(requestedTab) ? requestedTab : "home";
  const labels = localStorage.getItem("zune_language") === "en"
    ? ["Home","Explore","Wallet","Tracking","Account"]
    : ["Nyumbani","Gundua","Wallet","Ufuatiliaji","Akaunti"];
  const tabs = [
    ["home","./index.html",'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>'],
    ["explore","./index.html?tab=explore",'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5M8 10.8h5.6M10.8 8v5.6"/>'],
    ["wallet","./wallet.html",'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 9h18M16 14h2"/>'],
    ["tracking","./orders.html#tracking",'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h6M7 16h4"/>'],
    ["me","./account.html",'<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>']
  ];
  const nav=document.createElement("nav");
  nav.className="z-bottom-nav z-main-marketplace-nav";
  nav.setAttribute("aria-label",localStorage.getItem("zune_language")==="en"?"Main navigation":"Urambazaji mkuu");
  nav.innerHTML=tabs.map(([id,url,svg],i)=>'<a class="z-nav-item '+(active===id?'active':'')+'" href="'+url+'" '+(active===id?'aria-current="page"':'')+'><span class="z-nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg+'</svg></span><small>'+labels[i]+'</small></a>').join("");
  document.body.appendChild(nav);
}