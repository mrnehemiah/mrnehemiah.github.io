// ============================================
// ZUNE MARKETPLACE 2.0
// HOME.JS — SEHEMU YA 1/4
// ============================================

import { supabase, unregisterZunePushToken } from "./supabase.js?v=jsdelivr-sdk-20261128";
import "./product-card-enhancements.js?v=20261211-card-actions-approved";
import { loadAccountPreferences, saveAccountPreferenceSection } from "./account-preferences.js?v=account-preferences-v1-20261129";
import { openZuneAssistant } from "./smart-assistant.js?v=20261125-composer-cache-3";
import { renderZuneReelsPage, bindZuneReelsPage } from "./reels-marketplace.js?v=20261125-public-feed-2";

// --------------------------------------------
// 1. SETTINGS AND STATE
// --------------------------------------------

let cartModule = null;
let walletModule = null;

const PAGE_SIZE = 24;




function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.warn("ZUNE storage error:", key, error);
    return fallback;
  }
}

const homeState = {
  products: [],
  rankingPool: [],
  rankingPoolLoaded: false,
  rankingPoolLoading: false,
  categories: [],
  categoryTree: [],
  featuredStores: [],
  marketplaceStores: [],
  statusByStore: {},
  statusesLoadedAt: 0,
  sponsoredCampaigns: [],
  sponsoredProducts: [],
  sponsoredStores: [],
  sponsoredAdsLoaded: false,
  maxSponsoredAdsPerPlacement: 3,
  selectedVendor: "",
  homeCollection: "",
  searchSuggestionsOpen: false,
  searchFilters: { minPrice:"", maxPrice:"", inStock:false, verifiedOnly:false, sort:"newest", brand:"", condition:"", discountOnly:false, location:"", minRating:"" },
  selectedSearchImage: null,

  selectedCategory: "",
  selectedCategoryId: "",
  selectedBrand: "",
  search: "",

  page: 0,
  loading: false,
  loadError: false,
  hasMore: true,

  activeTab: "home",

  saved: [],
  cart: [],
  cartProducts: [],
  cartProductsKey: "",
  cartProductsLoading: false,
  cartProductsError: false,

  liveBroadcasts: [],
  liveLoading: false,
  liveLoaded: false,
  liveError: "",
  liveSelectedId: "",
  liveLikedIds: new Set(),
  liveGiftCounts: {},
  liveMiniPlayer: false,
  liveAutoNextTimer: null,

  user: null,
  app: null,
  onLogout: null,
  accountProfile: null,
  privacyPreferences: { personalized: false },
  sellerApplication: null,
  sellerStore: null,
  customerVerificationRequest: null,
  accountLoading: false,
  accountLoadedFor: null,
  accountError: "",
  accountNavigating: false,

  observer: null,
  lastInfiniteLoadAt: 0,
  requestId: 0,
  carouselIndex: 0,
  carouselDirection: "next",
  carouselTimer: null
};

// --------------------------------------------
// 2. LANGUAGE TRANSLATIONS
// --------------------------------------------

const homeText = {
  sw: {
    search: "Tafuta bidhaa...",
    categories: "Makundi ya bidhaa",
    allCategories: "Makundi yote",
    all: "Zote",
    latest: "Bidhaa mpya",

    empty: "Bado hakuna bidhaa zilizowekwa.",
    emptySearch: "Hakuna bidhaa zilizopatikana.",

    loading: "Inapakia bidhaa...",
    retry: "Jaribu tena",
    loadError: "Imeshindikana kupakia bidhaa.",
    end: "Umefika mwisho wa bidhaa.",

    home: "Nyumbani",
    explore: "Gundua",
    orders: "Oda",
    cart: "Kikapu",
    saved: "Zilizohifadhiwa",
    me: "Akaunti",

    savedEmpty: "Bado hujahifadhi bidhaa.",
    cartEmpty: "Kikapu chako bado hakina bidhaa.",

    price: "Bei",
    seller: "Muuzaji",
    account: "Akaunti yangu",
    logout: "Toka kwenye akaunti",

    welcome: "Karibu ZUNE",
    homeTitle: "Gundua bidhaa bora kutoka kwa wauzaji mbalimbali.",
    exploreTitle: "Gundua bidhaa",
    savedTitle: "Bidhaa ulizohifadhi",
    cartTitle: "Kikapu chako",

    addCart: "Weka kikapuni",
    added: "Imeongezwa kikapuni",
    remove: "Ondoa",
    total: "Jumla",
    continueShopping: "Endelea kununua",

    quantity: "Idadi",
    cartCount: "Bidhaa",
    emptyName: "Bidhaa",

    orderSummary: "Muhtasari wa oda",
    subtotal: "Jumla ndogo",
    checkout: "Endelea kulipia",
    checkoutNote: "Malipo yatapatikana baada ya kuunganishwa kwa mfumo wa malipo.",
    checkoutComingSoon: "Mfumo wa malipo utaunganishwa baadaye.",

    yourCollection: "Mkusanyiko wako",
    yourProfile: "Wasifu wako",
    noSaved: "Hakuna bidhaa zilizohifadhiwa",
    noSavedText: "Hifadhi bidhaa unazozipenda ili uzipate kwa urahisi.",
    exploreProducts: "Gundua bidhaa",

    yourCart: "Ununuzi wako",
    emptyCart: "Kikapu kiko tupu",
    emptyCartText: "Ongeza bidhaa unazotaka kununua."
  },

  en: {
    search: "Search products...",
    categories: "Product categories",
    allCategories: "All categories",
    all: "All",
    latest: "Latest products",

    empty: "No products have been listed yet.",
    emptySearch: "No products found.",

    loading: "Loading products...",
    retry: "Try again",
    loadError: "Unable to load products.",
    end: "You have reached the end.",

    home: "Home",
    explore: "Explore",
    orders: "Orders",
    cart: "Cart",
    saved: "Saved",
    me: "Account",

    savedEmpty: "You have not saved any products yet.",
    cartEmpty: "Your cart is empty.",

    price: "Price",
    seller: "Seller",
    account: "My account",
    logout: "Log out",

    welcome: "Welcome to ZUNE",
    homeTitle: "Discover great products from different sellers.",
    exploreTitle: "Explore products",
    savedTitle: "Your saved products",
    cartTitle: "Your shopping cart",

    addCart: "Add to cart",
    added: "Added to cart",
    remove: "Remove",
    total: "Total",
    continueShopping: "Continue shopping",

    quantity: "Quantity",
    cartCount: "Items",
    emptyName: "Product",

    orderSummary: "Order summary",
    subtotal: "Subtotal",
    checkout: "Continue to checkout",
    checkoutNote: "Payments will be available after payment integration.",
    checkoutComingSoon: "Payment system will be connected later.",

    yourCollection: "Your collection",
    yourProfile: "Your profile",
    noSaved: "No saved products",
    noSavedText: "Save products you like to find them easily.",
    exploreProducts: "Explore products",

    yourCart: "Your shopping",
    emptyCart: "Your cart is empty",
    emptyCartText: "Add products you want to buy."
  }
};

// --------------------------------------------
// 3. LANGUAGE AND TEXT HELPERS
// --------------------------------------------

function language() {
  return localStorage.getItem("zune_language") === "en"
    ? "en"
    : "sw";
}

function tx(key) {
  return homeText[language()][key] || key;
}

function userStorageKey(baseKey) {
  const userId = homeState.user?.id;
  return userId ? `${baseKey}:${userId}` : null;
}

function readUserStorage(baseKey, fallback) {
  const key = userStorageKey(baseKey);
  if (!key) return fallback;
  return readStorage(key, fallback);
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function money(value) {
  const amount = Number(value || 0);

  return new Intl.NumberFormat(
    language() === "sw" ? "sw-TZ" : "en-TZ"
  ).format(amount) + " TSh";
}

// --------------------------------------------
// 4. CART STORAGE HELPERS
// --------------------------------------------

function getCartCount() {
  return homeState.cart.reduce(
    (total, item) =>
      total + Math.max(0, Number(item.quantity) || 0),
    0
  );
}

let cartCloudSync = Promise.resolve();

function saveCart() {
  const key = userStorageKey("zune_cart");
  const userId = homeState.user?.id;
  if (!key || !userId) return;
  localStorage.setItem(key, JSON.stringify(homeState.cart));
  updateCartBadges();
  const snapshot = homeState.cart.map(item => ({ productId: String(item.productId), variantId: item.variantId || null, quantity: Math.max(1, Math.min(99, Number(item.quantity) || 1)) }));
  cartCloudSync = cartCloudSync.then(async () => {
    const removed = await supabase.from("cart_items").delete().eq("user_id", userId);
    if (removed.error) throw removed.error;
    if (snapshot.length) {
      const rows = snapshot.map(item => ({ user_id: userId, product_id: item.productId, variant_id: item.variantId, quantity: item.quantity }));
      const saved = await supabase.from("cart_items").insert(rows);
      if (saved.error) throw saved.error;
    }
  }).catch(error => console.warn("ZUNE cart cloud sync:", error.message));
  return cartCloudSync;
}

function updateCartBadges() {
  document.querySelectorAll("[data-cart-count]").forEach(badge => {
    const count = getCartCount();

    badge.textContent = count > 99 ? "99+" : String(count);
    badge.hidden = count === 0;
  });
}

// --------------------------------------------
// 5. ICON SYSTEM
// --------------------------------------------

function zIcon(name) {
  const icons = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    chat: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8v.5Z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
    store: '<path d="M3 10h18l-1.5-6h-15L3 10Z"/><path d="M5 10v10h14V10M9 20v-6h6v6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',

    explore: '<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5M14 8l-2 5-5 2 2-5z"/>',
    package: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.3 7.6 7.7 4.3 7.7-4.3M12 12v9M8 5.2l8 4.5"/>',

    live: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/><path d="M3 7h2M19 7h2M3 17h2M19 17h2"/>',
    tracking: '<path d="M3 6.5 9 3l6 3.5 6-3.5v14L15 20.5 9 17l-6 3.5z"/><path d="M9 3v14M15 6.5v14"/><circle cx="15" cy="10" r="2"/><path d="M15 12v2"/>',
    reels: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/><path d="M9 5h.01M15 19h.01"/>',

    cart: '<path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.5L22 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/>',

    bellModern: '<path d="M18 8a6 6 0 0 0-12 0c0 4.4-1.5 6.2-2.6 7.5a1.1 1.1 0 0 0 .8 1.8h15.6a1.1 1.1 0 0 0 .8-1.8C19.5 14.2 18 12.4 18 8Z"/><path d="M9.5 20a2.5 2.5 0 0 0 5 0"/><path d="M12 2v1.2"/>',

    notification: '<path d="M18 8a6 6 0 0 0-12 0c0 4.8-1.6 6.5-2.7 7.8A1 1 0 0 0 4 17.5h16a1 1 0 0 0 .7-1.7C19.6 14.5 18 12.8 18 8Z"/><path d="M9.5 20a2.5 2.5 0 0 0 5 0"/><path d="M19.5 5.5 21 4M4.5 5.5 3 4"/>',

    saved: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z"/>',

    account: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    languages: '<path d="M4 5h12M10 3v2c0 5-3 8-6 10"/><path d="M6 9c1.5 2.5 4 4.5 7 5.5M14 19l3-7 3 7M15 17h4"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 1.7-4.3c-.7-.7-.2-1.7.8-1.7H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9Z"/><circle cx="7.5" cy="10" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="15.5" cy="8.5" r="1"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',

    search: '<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',

    plus: '<path d="M12 5v14M5 12h14"/>',

    minus: '<path d="M5 12h14"/>',

    trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6m4 4v7m6-7v7"/>',

    "map-pin": '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',

    "arrow-up-right": '<path d="M7 17 17 7M7 7h10v10"/>',

    wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h.01M7 5V3h10v2"/>'
  };

  return `
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      ${icons[name] || icons.home}
    </svg>
  `;
}

// --------------------------------------------
// 6. LUXURY EMERALD STYLES
// --------------------------------------------

function addHomeStyles() {
  if (document.getElementById("zuneHomeStyles")) return;

  const style = document.createElement("style");
  style.id = "zuneHomeStyles";

  style.textContent = `

    .z-home,
    .z-marketplace {
      min-height: 100vh;
      background: var(--background, #f5f7f6);
      color: var(--text, #17231e);
      font-family: inherit;
    }

    .z-home {
      padding-bottom: 100px;
    }

    .z-home-header {
      position: sticky;
      top: 0;
      z-index: 20;
      background: var(--surface, #ffffff);
      border-bottom: 1px solid var(--border, #e4ebe7);
      padding: 15px 16px;
    }

    .z-home-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 15px;
    }

    .z-home-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 20px;
      font-weight: 800;
    }

    .zune-logo {
      display: flex;
      align-items: center;
      gap: 2px;
      color: var(--primary, #087a55);
      font-size: 25px;
      font-weight: 900;
    }

    .z-home-actions {
      display: flex;
      align-items: center;
      gap: 9px;
    }

    .z-home-notification-link {
      position: relative; text-decoration: none;
      color: #087a55; background: #edf7f1; border-color: #d7ebe0;
      box-shadow: 0 3px 10px rgba(8,122,85,.07);
      transition: transform .18s ease, background .18s ease, box-shadow .18s ease;
    }
    .z-home-notification-link svg { width: 22px; height: 22px; stroke-width: 1.9; }
    .z-home-notification-link:hover { background: #dff1e7; box-shadow: 0 6px 16px rgba(8,122,85,.14); transform: translateY(-1px); }
    .z-home-notification-link:active { transform: scale(.94); }
    .z-home-notification-link:focus-visible { outline: 3px solid rgba(8,122,85,.25); outline-offset: 2px; }
    .z-home-notification-link .zune-bell-count {
      position: absolute; top: -5px; right: -5px; min-width: 18px; height: 18px;
      padding: 0 4px; display: flex; align-items: center; justify-content: center;
      border: 2px solid var(--background, #fff); border-radius: 20px;
      background: #e54848; color: #fff; font-size: 9px; font-weight: 800;
    }
    .z-home-notification-link .zune-bell-count[hidden] { display: none; }
    .z-icon-button {
      width: 42px;
      height: 42px;
      border-radius: 14px;
      border: 1px solid var(--border, #e4ebe7);
      background: var(--background, #f5f7f6);
      color: var(--text, #17231e);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .z-search-box {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 49px;
      padding: 0 13px;
      background: var(--background, #f5f7f6);
      border: 1px solid var(--border, #e4ebe7);
      border-radius: 15px;
    }

    .z-search-box { position:relative; }
    .z-search-suggestions{position:absolute;top:calc(100% + 7px);left:0;right:0;z-index:40;display:none;max-height: min(55vh,360px);overflow:auto;padding:7px;border:1px solid var(--border);border-radius:14px;background:var(--surface);box-shadow:0 12px 30px rgba(0,0,0,.14)}
    .z-search-suggestions.open{display:block}
    .z-search-suggestion{width:100%;display:flex;align-items:center;gap:10px;padding:10px;border:0;border-radius:9px;background:transparent;color:var(--text);text-align:left;font-size:12px;cursor:pointer}
    .z-search-suggestion:hover{background:var(--background)}
    .z-search-suggestion small{display:block;color:var(--text-muted);margin-top:3px}
    .z-product-row{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(155px,43%);gap:11px;overflow-x:auto;padding:2px 1px 13px;scroll-snap-type:x mandatory;scrollbar-width:none}
    .z-product-row>.z-product-card{scroll-snap-align:start}
    @media(min-width:700px){.z-product-row{grid-auto-columns:minmax(190px,24%)}}
    .z-stores-directory{--stores-forest:#174b35;--stores-forest-deep:#103b29;--stores-ink:#17251e;--stores-muted:#718078}
    .z-stores-directory .z-home-content{max-width:1160px;margin:0 auto;padding:22px 16px 112px}
    .z-stores-directory .z-explore-intro{margin:10px 0 20px;padding:23px 22px;border:1px solid var(--border);border-radius:22px;background:linear-gradient(135deg,var(--surface) 0%,var(--background) 100%);box-shadow:0 8px 24px rgba(22,48,34,.045)}
    .z-stores-directory .z-explore-intro>span{display:inline-flex;align-items:center;gap:7px;font-size:9px;font-weight:900;letter-spacing:1.6px;color:var(--primary)}
    .z-stores-directory .z-explore-intro>span:before{content:"";width:18px;height:2px;border-radius:3px;background:var(--primary)}
    .z-stores-directory .z-explore-intro .z-page-title{margin:9px 0 5px;font-size:clamp(25px,5vw,34px);font-weight:900;letter-spacing:-1.1px}
    .z-stores-directory .z-explore-intro p{max-width:520px;margin:0;color:var(--text-muted);font-size:12px;line-height:1.65}
    .z-stores-directory .z-home-header{padding-bottom:13px}
    .z-stores-directory .z-stores-grid-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:22px 2px 12px}
    .z-stores-directory .z-stores-grid-heading strong{font-size:15px;font-weight:900;letter-spacing:-.2px}
    .z-stores-directory-count{margin:0;color:var(--text-muted);font-size:10px;font-weight:800}
    .z-stores-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
    .z-directory-store-card{position:relative;display:flex;flex-direction:column;align-items:stretch;min-width:0;overflow:hidden;padding:0;border:1px solid var(--border);border-radius:19px;background:var(--surface);color:var(--text);text-align:left;box-shadow:0 7px 22px rgba(20,45,32,.055);cursor:pointer;transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
    .z-directory-store-card:hover{transform:translateY(-2px);border-color:rgba(23,75,53,.24);box-shadow:0 12px 28px rgba(20,45,32,.10)}
    .z-directory-store-card:active{transform:scale(.985)}
    .z-directory-store-cover{position:relative;display:flex;align-items:flex-end;justify-content:flex-start;height:88px;padding:0 13px 0;background:linear-gradient(125deg,#e8eee9 0%,#d8e4dc 55%,#edf1ed 100%)}
    .z-directory-store-cover:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.42) 100%);pointer-events:none}
    .z-directory-store-cover-mark{position:absolute;right:13px;top:12px;color:rgba(23,75,53,.16)}
    .z-directory-store-cover-mark svg{width:35px;height:35px}
    .z-directory-store-logo{position:relative;z-index:1;width:58px;height:58px;flex:0 0 58px;display:grid;place-items:center;overflow:hidden;margin-bottom:-20px;border:3px solid var(--surface);border-radius:17px;background:#f5f7f5;color:#315d45;font-size:18px;font-weight:900;box-shadow:0 3px 10px rgba(20,45,32,.10)}
    .z-directory-store-logo img{width:100%;height:100%;object-fit:cover}
    .z-directory-store-info{display:flex;flex:1;min-width:0;flex-direction:column;align-items:flex-start;gap:6px;padding:27px 12px 12px}
    .z-directory-store-info strong{display:flex;align-items:center;gap:5px;max-width:100%;overflow-wrap:anywhere;font-size:12px;line-height:1.3;font-weight:900}
    .z-directory-store-info .store-verified{display:inline-grid;flex:0 0 auto;place-items:center;width:15px;height:15px;border-radius:50%;background:#19834a;color:#fff;font-size:10px;line-height:1}
    .z-directory-store-info small{display:flex;align-items:center;gap:4px;min-height:14px;color:var(--text-muted);font-size:10px;line-height:1.35}
    .z-directory-store-info small svg{width:12px;height:12px;flex:0 0 auto}
    .z-directory-store-visit{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin-top:4px;padding:9px 10px;border-radius:10px;background:var(--stores-forest);color:#fff;font-size:10px;font-style:normal;font-weight:850}
    .z-directory-store-visit svg{width:13px;height:13px}
    @media(max-width:360px){.z-stores-grid{gap:9px}.z-directory-store-cover{height:76px}.z-directory-store-logo{width:50px;height:50px;flex-basis:50px}.z-directory-store-info{padding:25px 9px 9px}.z-directory-store-info strong{font-size:11px}.z-directory-store-visit{padding:8px;font-size:9px}}
    @media(min-width:760px){.z-stores-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:17px}.z-directory-store-cover{height:108px}.z-directory-store-info{padding:29px 15px 15px}}
    .z-featured-stores{display:flex;gap:18px;overflow-x:auto;padding:5px 2px 14px;scrollbar-width:none}
    .z-featured-stores::-webkit-scrollbar{display:none}
    .z-featured-store{flex:0 0 92px;min-height:132px;padding:7px 4px;border:0;border-radius:14px;background:transparent;color:var(--text);text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;cursor:pointer}
    .z-featured-store-logo{width:76px;height:76px;flex:0 0 76px;border-radius:50%;display:grid;place-items:center;overflow:hidden;border:2px solid var(--border);background:var(--surface);color:var(--primary);font-size:23px;font-weight:900;letter-spacing:-1px;box-shadow:0 3px 12px rgba(0,0,0,.07)}
    .z-featured-store-logo.has-status{border:3px solid transparent;background:linear-gradient(var(--surface,#fff),var(--surface,#fff)) padding-box,conic-gradient(from 0deg,#1eb53a 0 25%,#fcd116 25% 38%,#111 38% 63%,#00a3dd 63% 100%) border-box;box-shadow:0 0 0 2px var(--surface,#fff),0 0 0 4px #1eb53a55}
    .z-featured-store-logo.has-unseen-status{animation:zuneStatusRingPulse 2.4s ease-in-out infinite}
    .z-featured-store-logo.status-seen{border:3px solid #aeb8b2;background:var(--surface)}
    @keyframes zuneStatusRingPulse{0%,100%{box-shadow:0 0 0 2px var(--surface,#fff),0 0 0 4px #1eb53a55}50%{box-shadow:0 0 0 2px var(--surface,#fff),0 0 0 6px #00a3dd55}}
    .z-status-viewer{position:fixed;inset:0;z-index:9999;background:rgba(5,12,9,.96);display:flex;align-items:center;justify-content:center;padding:18px}
    .z-status-card{position:relative;width:min(100%,430px);height:min(86vh,760px);border-radius:22px;overflow:hidden;background:#111;color:#fff;display:flex;flex-direction:column}
    .z-status-progress{display:flex;gap:4px;padding:12px 12px 5px;position:absolute;top:0;left:0;right:0;z-index:3}
    .z-status-progress span{height:3px;border-radius:9px;background:#ffffff66;flex:1}.z-status-progress span{overflow:hidden}.z-status-progress span i{display:block;width:0;height:100%;background:#fff;border-radius:9px}.z-status-top small{font-size:10px;color:#ffffffc9}.z-status-product{position:absolute;z-index:4;bottom:55px;left:50%;transform:translateX(-50%);border:0;border-radius:999px;padding:11px 19px;background:#0b9668;color:#fff;font-weight:800;box-shadow:0 8px 22px #0006;white-space:nowrap}
    .z-status-progress span.done{background:#fff}
    .z-status-top{position:absolute;top:25px;left:14px;right:14px;z-index:3;display:flex;align-items:center;gap:9px;text-shadow:0 1px 5px #000}
    .z-status-top img{width:34px;height:34px;border-radius:50%;object-fit:cover;background:#fff}
    .z-status-close{margin-left:auto;border:0;background:#0006;color:#fff;border-radius:50%;width:36px;height:36px;font-size:23px}
    .z-status-media{width:100%;height:100%;object-fit:contain;background:#080808}
    .z-status-caption{position:absolute;bottom:18px;left:18px;right:18px;z-index:3;text-align:center;text-shadow:0 2px 8px #000;font-size:14px}
    .z-status-nav{position:absolute;inset:70px 0 65px;display:flex;z-index:2}
    .z-status-nav button{width:50%;border:0;background:transparent}
    .z-status-empty-media{display:grid;place-items:center;flex:1;padding:30px;text-align:center;font-size:25px;font-weight:800;background:linear-gradient(145deg,#087a55,#10251c)}
    .z-status-caption{bottom:190px!important;padding:0 12px}
    .z-status-product{bottom:158px!important}
    .z-status-engagement{position:absolute;z-index:5;left:12px;right:12px;bottom:10px;padding:10px 11px;border:1px solid #ffffff35;border-radius:16px;background:rgba(8,18,14,.82);backdrop-filter:blur(14px);color:#fff;max-height:38%;display:flex;flex-direction:column;gap:8px}
    .z-status-actions{display:flex;align-items:center;gap:8px}
    .z-status-action{border:1px solid #ffffff35;border-radius:999px;padding:8px 12px;background:#ffffff16;color:#fff;font-size:12px;font-weight:800}
    .z-status-action.liked{background:#e83e68;border-color:#e83e68}
    .z-status-comments{overflow:auto;max-height:105px;font-size:11px;display:flex;flex-direction:column;gap:7px}
    .z-status-comment{line-height:1.35}.z-status-comment strong{color:#b9f3d9;margin-right:5px}
    .z-status-comment-form,.z-status-message-form{display:flex;gap:6px}
    .z-status-comment-form input,.z-status-message-form input{min-width:0;flex:1;border:1px solid #ffffff45;border-radius:999px;padding:9px 11px;background:#ffffff18;color:#fff;outline:none;font-size:12px}
    .z-status-comment-form button,.z-status-message-form button{border:0;border-radius:999px;padding:0 13px;background:#0b9668;color:#fff;font-weight:800}
    .z-status-message-form{display:none}.z-status-message-form.open{display:flex}
    .z-status-hint{font-size:10px;color:#ffffffb8}
    .z-slide-audio-controls{position:absolute;top:12px;right:12px;z-index:5;display:flex;align-items:center;gap:9px;padding:7px 10px;border:1px solid #ffffff55;border-radius:999px;background:rgba(4,18,12,.78);backdrop-filter:blur(12px);box-shadow:0 5px 16px #0004;color:#fff}
    .z-slide-audio{width:30px;height:30px;display:grid;place-items:center;border:0;border-radius:50%;background:#ffffff20;color:#fff;font-size:16px;cursor:pointer}
    .z-slide-volume{width:76px;accent-color:#fff;cursor:pointer}
    .z-slide-audio:focus-visible,.z-slide-volume:focus-visible{outline:2px solid #fff;outline-offset:3px}


    .z-featured-store-logo img{display:block;width:100%;height:100%;object-fit:contain;border-radius:50%}
    .z-featured-store strong{display:flex;align-items:center;justify-content:center;gap:4px;width:100%;font-size:11px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .z-featured-store small{display:block;max-width:100%;color:var(--text-muted);font-size:9px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .z-featured-store .store-verified{display:inline-grid;place-items:center;width:14px;height:14px;flex:0 0 14px;border-radius:50%;background:var(--verified-store,#2586ce);color:#fff;font-size:9px;font-weight:900}
    .z-featured-store:focus-visible{outline:2px solid var(--primary);outline-offset:3px;border-radius:12px}
    .z-sponsored-placeholder{display:none}
    .z-search-box input {
      width: 100%;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      color: var(--text, #17231e);
      font-size: 14px;
    }

    .z-home-content {
      max-width: 1100px;
      margin: auto;
      padding: 19px 15px 25px;
    }


    .z-quick-access{margin:20px 0 24px}
    .z-quick-access-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
    .z-quick-access-item{position:relative;min-width:0;min-height:108px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:12px 5px;border:1px solid var(--border,#e4ebe7);border-radius:16px;background:var(--surface,#fff);color:var(--text,#17231e);text-decoration:none;font:inherit;cursor:pointer;box-shadow:0 4px 14px rgba(15,55,38,.045);text-align:center}
    .z-quick-access-item:active{transform:scale(.98)}
    .z-quick-access-icon{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:color-mix(in srgb,var(--primary,#087a55) 10%,white);color:var(--primary,#087a55)}
    .z-quick-access-icon svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .z-quick-access-item strong{font-size:11px;font-weight:850}
    .z-quick-access-item small{font-size:9px;color:var(--text-muted,#718078);line-height:1.2}
    .z-quick-access-unread{position:absolute;top:7px;right:7px;min-width:18px;height:18px;padding:0 5px;border-radius:20px;background:#e04c4c;color:#fff;font-size:9px;font-weight:900;display:grid;place-items:center}
    @media(max-width:380px){.z-quick-access-grid{gap:6px}.z-quick-access-item{min-height:100px;border-radius:13px}.z-quick-access-icon{width:38px;height:38px}}
    /* ZUNE cinematic slide system: directional depth, layered media reveal and editorial copy timing */
    @keyframes zuneMediaNext{0%{opacity:.35;transform:translate3d(7%,0,0) scale(1.13) rotateY(-5deg)}100%{opacity:1;transform:translate3d(0,0,0) scale(1.035) rotateY(0)}}
    @keyframes zuneMediaPrev{0%{opacity:.35;transform:translate3d(-7%,0,0) scale(1.13) rotateY(5deg)}100%{opacity:1;transform:translate3d(0,0,0) scale(1.035) rotateY(0)}}
    @keyframes zuneCopyNext{0%{opacity:0;transform:translate3d(34px,0,0) scale(.985);clip-path:inset(0 0 0 18%)}100%{opacity:1;transform:translate3d(0,0,0) scale(1);clip-path:inset(0)}}
    @keyframes zuneCopyPrev{0%{opacity:0;transform:translate3d(-34px,0,0) scale(.985);clip-path:inset(0 18% 0 0)}100%{opacity:1;transform:translate3d(0,0,0) scale(1);clip-path:inset(0)}}
    @keyframes zuneKickerReveal{0%{opacity:0;transform:translate3d(0,12px,0) scale(.94)}100%{opacity:1;transform:translate3d(0,0,0) scale(1)}}
    @keyframes zuneSlideLightSweep{0%{opacity:.25;transform:translateX(-12%)}100%{opacity:1;transform:translateX(0)}}
    .z-home-carousel{perspective:1100px;transform-style:preserve-3d}
    .z-home-carousel.z-slide-enter-next .z-slide-image,.z-home-carousel.z-slide-enter-next .z-slide-video{animation:zuneMediaNext .95s cubic-bezier(.16,1,.3,1) both;backface-visibility:hidden;will-change:transform,opacity}
    .z-home-carousel.z-slide-enter-prev .z-slide-image,.z-home-carousel.z-slide-enter-prev .z-slide-video{animation:zuneMediaPrev .95s cubic-bezier(.16,1,.3,1) both;backface-visibility:hidden;will-change:transform,opacity}
    .z-home-carousel.z-slide-enter-next .z-slide-copy>*{opacity:0;animation:zuneCopyNext .68s cubic-bezier(.16,1,.3,1) both}
    .z-home-carousel.z-slide-enter-prev .z-slide-copy>*{opacity:0;animation:zuneCopyPrev .68s cubic-bezier(.16,1,.3,1) both}
    .z-home-carousel .z-slide-copy .z-slide-kicker{animation-name:zuneKickerReveal;animation-delay:.08s}
    .z-home-carousel .z-slide-copy h2{animation-delay:.17s}
    .z-home-carousel .z-slide-copy p{animation-delay:.27s}
    .z-home-carousel .z-slide-copy .z-slide-cta{animation-delay:.37s}
    .z-home-carousel:after{animation:zuneSlideLightSweep .8s cubic-bezier(.16,1,.3,1) both}
    .z-slide-dot{transition:width .38s cubic-bezier(.2,.8,.2,1),flex-basis .38s cubic-bezier(.2,.8,.2,1),background .3s ease,opacity .3s ease}
    .z-slide-arrow{transition:transform .24s cubic-bezier(.2,.8,.2,1),background .2s ease,border-color .2s ease}
    .z-slide-arrow:hover{transform:scale(1.1);background:rgba(255,255,255,.24);border-color:#fff}
    .z-slide-audio-controls{animation:zuneCopyNext .5s .18s cubic-bezier(.16,1,.3,1) both}
    @media(prefers-reduced-motion:reduce){
      .z-home-carousel,.z-home-carousel:after,.z-home-carousel .z-slide-image,.z-home-carousel .z-slide-video,.z-slide-copy>*,.z-slide-audio-controls{animation:none!important;opacity:1!important;transform:none!important;filter:none!important;clip-path:none!important;will-change:auto!important}
      .z-slide-dot,.z-slide-arrow{transition:none!important}
    }
    .z-home-carousel{position:relative;overflow:hidden;min-height:250px;margin:0 0 25px;border:1px solid rgba(255,255,255,.45);border-radius:24px;isolation:isolate;background:#073d2b;color:#fff;touch-action:pan-y;transform:translateZ(0);box-shadow:0 16px 34px rgba(7,55,36,.22),0 5px 0 rgba(5,70,46,.12),inset 0 1px 0 rgba(255,255,255,.28)}
    .z-slide-image,.z-slide-video{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover;object-position:center;transform:scale(1.035);filter:saturate(1.08) contrast(1.04);transition:transform 7s ease}
    .z-home-carousel:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(4,25,17,.88) 0%,rgba(4,25,17,.68) 48%,rgba(4,25,17,.12) 100%),linear-gradient(0deg,rgba(0,0,0,.28),transparent 45%);pointer-events:none}.z-home-carousel:hover .z-slide-image{transform:scale(1.09)}
    .z-slide-copy{position:relative;z-index:1;min-height:250px;max-width:560px;padding:29px 23px 54px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;transform:translateZ(24px);text-shadow:0 2px 12px rgba(0,0,0,.3)}
    .z-slide-kicker{display:inline-flex;align-items:center;min-height:25px;margin-bottom:11px;padding:5px 10px;border:1px solid rgba(255,255,255,.38);border-radius:999px;background:rgba(255,255,255,.16);backdrop-filter:blur(10px);font-size:10px;font-weight:900;letter-spacing:1.4px;color:#fff;box-shadow:0 5px 14px rgba(0,0,0,.16)}
    .z-slide-copy h2{max-width:460px;margin:0 0 9px;font-size:clamp(22px,4vw,32px);line-height:1.12;font-weight:900;color:#fff}
    .z-slide-copy p{max-width:430px;margin:0 0 16px;font-size:13px;line-height:1.55;color:#fff}
    .z-slide-cta{min-height:43px;padding:0 19px;border:1px solid rgba(255,255,255,.75);border-radius:13px;background:linear-gradient(180deg,#fff 0%,#eaf5ef 100%);color:#07583d;font-size:12px;font-weight:950;cursor:pointer;box-shadow:0 6px 0 #b8d7c7,0 11px 22px rgba(0,0,0,.24);transform:translateY(-2px);transition:transform .18s ease,box-shadow .18s ease}.z-slide-cta:active{transform:translateY(3px);box-shadow:0 2px 0 #b8d7c7,0 5px 12px rgba(0,0,0,.2)}
    .z-slide-controls{position:absolute;z-index:2;left:18px;right:18px;bottom:12px;display:flex;align-items:center;justify-content:space-between}
    .z-slide-dots{display:flex;align-items:center;gap:5px;max-width:calc(100% - 82px);overflow-x:auto;padding:5px 2px;scrollbar-width:none}.z-slide-dots::-webkit-scrollbar{display:none}
    .z-slide-dot{flex:0 0 6px;width:6px;height:6px;padding:0;border:0;border-radius:20px;background:rgba(255,255,255,.58);cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.25)}
    .z-slide-dot.active{flex-basis:20px;width:20px;background:#fff}
    .z-slide-arrows{display:flex;gap:7px}
    .z-slide-arrow{width:29px;height:29px;display:grid;place-items:center;border:1px solid rgba(255,255,255,.55);border-radius:50%;background:rgba(0,0,0,.18);color:#fff;font-size:17px;cursor:pointer}
    .z-category-heading-actions{display:flex;align-items:center;gap:8px}
    .z-all-categories{border:0;padding:7px 10px;border-radius:9px;background:var(--background);color:var(--primary);font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap}
    .z-category-directory{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:0 0 17px}
    .z-category-directory .z-category{text-align:left;min-height:44px}

    .z-explore-intro{padding:8px 1px 18px}
    .z-explore-intro>span,.z-category-page-intro>span{display:block;color:var(--primary,#087a55);font-size:10px;font-weight:900;letter-spacing:1.5px;margin-bottom:6px}
    .z-explore-intro .z-page-title,.z-category-page-intro .z-page-title{margin:0;font-size:clamp(25px,5vw,32px);font-weight:900;letter-spacing:-.7px}
    .z-explore-intro p,.z-category-page-intro p{margin:6px 0 0;color:var(--text-muted,#748078);font-size:12px;line-height:1.5}
    .z-explore-section-heading{align-items:center;margin-bottom:12px}
    .z-explore-section-heading h2,.z-explore-products-heading h2{margin:0;font-size:16px;font-weight:850}
    .z-explore-see-all{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:var(--primary,#087a55);font-size:11px;font-weight:850;padding:7px 0;cursor:pointer}
    .z-explore-category-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin-bottom:22px}
    .z-explore-category-card{position:relative;isolation:isolate;overflow:hidden;aspect-ratio:1/1.08;min-width:0;padding:0;border:2px solid transparent;border-radius:15px;background:#dfe8e2;color:#fff;text-align:left;cursor:pointer;box-shadow:0 3px 12px rgba(15,45,31,.08)}
    .z-explore-category-card img,.z-category-image-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .35s ease}
    .z-explore-category-card:active img,.z-category-image-card:active img{transform:scale(1.04)}
    .z-explore-category-shade,.z-category-image-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.02) 25%,rgba(0,0,0,.68) 100%);z-index:1}
    .z-explore-category-card strong{position:absolute;z-index:2;left:7px;right:5px;bottom:9px;color:#fff;font-size:clamp(9px,2.7vw,12px);font-weight:850;line-height:1.15;overflow-wrap:anywhere;text-shadow:0 1px 5px #000}
    .z-explore-category-card.active{border-color:var(--primary,#087a55);box-shadow:0 0 0 2px rgba(8,122,85,.2)}
    .z-explore-sponsored-section{margin-top:2px}
    .z-explore-products-heading{display:flex;align-items:center;justify-content:space-between;margin:18px 0 12px}
    .z-category-page-intro{padding:9px 0 18px}
    .z-category-search{margin-top:2px}
    .z-categories-image-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .z-category-image-card{position:relative;isolation:isolate;overflow:hidden;min-width:0;aspect-ratio:1.18/1;padding:0;border:0;border-radius:17px;background:#e2e9e4;color:#fff;text-align:left;cursor:pointer;box-shadow:0 4px 16px rgba(12,45,30,.08)}
    .z-category-image-card strong{position:absolute;z-index:2;left:12px;right:32px;bottom:12px;color:#fff;font-size:14px;font-weight:850;line-height:1.2;text-shadow:0 1px 6px #000}
    .z-category-image-arrow{position:absolute;z-index:2;right:10px;bottom:9px;display:grid;place-items:center;width:25px;height:25px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-size:15px}
    .z-category-image-card[hidden]{display:none}
    @media(min-width:650px){.z-explore-category-grid{grid-template-columns:repeat(8,minmax(0,1fr));gap:12px}.z-categories-image-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.z-explore-category-card{aspect-ratio:1/1.15}}
    @media(max-width:360px){.z-explore-category-grid{gap:6px}.z-explore-category-card{border-radius:11px}.z-explore-category-card strong{font-size:9px;left:5px;bottom:7px}}
    @media(min-width:700px){.z-home-carousel,.z-slide-copy{min-height:285px}.z-slide-copy{padding:34px 34px 54px}.z-category-directory{grid-template-columns:repeat(4,minmax(0,1fr))}}

    .z-home-welcome {
      position: relative;
      overflow: hidden;
      background: var(--primary, #087a55);
      color: white;
      border-radius: 21px;
      padding: 23px 19px;
      margin-bottom: 26px;
    }

    .z-welcome-tag {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 1.1px;
      margin-bottom: 11px;
    }

    .z-home-welcome h2 {
      margin: 0 0 8px;
      font-size: 22px;
      font-weight: 800;
    }

    .z-home-welcome p {
      margin: 0;
      max-width: 290px;
      line-height: 1.55;
      font-size: 13px;
    }

    .z-section-heading {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 23px 0 13px;
    }

    .z-section-heading h2 {
      font-size: 16px;
      font-weight: 800;
      margin: 0;
    }

    .z-category-list {
      display: flex;
      overflow-x: auto;
      gap: 9px;
      padding: 3px 0 12px;
      scrollbar-width: none;
    }

    .z-category-list::-webkit-scrollbar {
      display: none;
    }

    .z-category {
      flex: 0 0 auto;
      padding: 10px 16px;
      border-radius: 13px;
      border: 1px solid var(--border, #e4ebe7);
      background: var(--surface, #ffffff);
      color: var(--text, #17231e);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }

    .z-category.active {
      background: var(--primary, #087a55);
      color: white;
      border-color: var(--primary, #087a55);
    }

    .z-product-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      align-items: stretch;
    }

    .z-sponsored-products{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.z-sponsored-card{position:relative;min-width:0}.z-sponsored-label,.z-sponsored-note{display:inline-flex;align-items:center;background:#fff2df;color:#9a570c;border:1px solid #f2d4aa;border-radius:999px;padding:4px 9px;font-size:10px;font-weight:800;margin-bottom:6px}.z-sponsored-card .z-product-card{height:100%}.z-sponsored-empty{grid-column:1/-1;color:var(--z-muted,#777);font-size:13px;padding:12px 0}.z-sponsored-stores{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.z-sponsored-store{min-width:0;overflow:hidden;border:1px solid var(--border,#e4ebe7);border-radius:17px;background:var(--surface,#fff);padding:10px;box-shadow:0 7px 20px rgba(15,65,43,.07)}.z-sponsored-store .z-sponsored-label{margin-bottom:8px}.z-sponsored-store-open{width:100%;display:flex;align-items:center;gap:9px;border:0;background:transparent;color:var(--text);text-align:left;cursor:pointer;padding:0}.z-sponsored-store-logo{width:48px;height:48px;flex:0 0 48px;display:grid;place-items:center;overflow:hidden;border-radius:14px;background:#edf5ef;color:#087a55;font-size:18px;font-weight:900}.z-sponsored-store-logo img{width:100%;height:100%;object-fit:cover}.z-sponsored-store-copy{min-width:0;display:grid;gap:4px;flex:1}.z-sponsored-store-copy strong{font-size:12px;line-height:1.35;overflow-wrap:anywhere}.z-sponsored-store-copy small{font-size:9px;color:var(--text-muted)}.z-sponsored-verified{color:#0b8a58}.z-sponsored-visit{font-size:9px;color:var(--primary,#087b5a);white-space:nowrap}@media(max-width:360px){.z-sponsored-stores{grid-template-columns:1fr}}@media(min-width:700px){.z-sponsored-products{grid-template-columns:repeat(4,minmax(0,1fr))}}
    .z-product-card {
      min-width: 0;
      overflow: hidden;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      position: relative;
      box-shadow: 0 5px 18px color-mix(in srgb, var(--text) 7%, transparent);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
      -webkit-tap-highlight-color: transparent;
    }
    .z-product-card:active { transform: scale(.985); }
    .z-product-card:focus-visible { outline: 3px solid var(--primary); outline-offset: 3px; }
    @media (hover:hover) {
      .z-product-card:hover { transform: translateY(-3px); box-shadow: 0 10px 25px color-mix(in srgb, var(--text) 12%, transparent); }
    }

    .z-product-media {
      position: relative;
      overflow: hidden;
      aspect-ratio: 4 / 4.6;
      background: var(--background);
    }
    .z-product-gallery {
      position: absolute; inset: 0; display: flex; overflow-x: auto; overflow-y: hidden;
      scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain;
      background: var(--background);
    }
    .z-product-gallery::-webkit-scrollbar { display: none; }
    .z-product-gallery .z-product-image {
      flex: 0 0 100%; width: 100%; min-width: 100%; height: 100%;
      display: block; object-fit: cover; scroll-snap-align: start;
    }
    .z-product-image-count {
      position: absolute; right: 9px; bottom: 9px; z-index: 1; padding: 5px 8px;
      border: 1px solid rgb(255 255 255 / 25%); border-radius: 20px;
      background: rgb(0 0 0 / 58%); color: #fff; font-size: 9px; font-weight: 800;
      pointer-events: none;
    }
    .z-verified-account-mark {
      flex: 0 0 auto; width: 18px; height: 18px; display: inline-grid; place-items: center;
      vertical-align: middle; margin-left: 4px; border-radius: 50%;
    }
    .z-verified-account-mark svg { display: block; width: 100%; height: 100%; overflow: visible; }
    .z-product-image,
    .z-product-placeholder {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--background);
    }
    .z-product-placeholder { font-size: 40px; }
    .z-product-flags {
      position: absolute;
      top: 9px;
      left: 9px;
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      max-width: calc(100% - 54px);
    }
    .z-product-flag {
      display: inline-flex;
      align-items: center;
      min-height: 23px;
      padding: 4px 7px;
      border-radius: 7px;
      background: var(--primary);
      color: #fff;
      font-size: 9px;
      line-height: 1;
      font-weight: 900;
      letter-spacing: .2px;
      box-shadow: 0 2px 8px rgb(0 0 0 / 12%);
    }
    .z-product-flag.discount { background: var(--danger); }
    .z-product-flag.new { background: var(--primary); }
    .z-product-flag.featured { background: var(--secondary); color: var(--text); }
    .z-save-product {
      position: absolute;
      z-index: 2;
      top: 9px;
      right: 9px;
      border: 1px solid color-mix(in srgb, var(--border) 80%, transparent);
      background: color-mix(in srgb, var(--surface) 92%, transparent);
      color: var(--text);
      border-radius: 50%;
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 19px;
      cursor: pointer;
      box-shadow: 0 2px 8px rgb(0 0 0 / 9%);
    }
    .z-save-product.is-saved { color: var(--danger); }
    .z-product-info {
      padding: 11px 11px 12px;
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
    }
    .z-product-name {
      font-size: 13px;
      font-weight: 750;
      line-height: 1.38;
      margin: 0 0 7px;
      min-height: 36px;
      overflow-wrap: anywhere;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      color: var(--text);
    }
    .z-product-price-line {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 5px 7px;
      margin-bottom: 6px;
    }
    .z-product-price {
      font-size: 14px;
      font-weight: 900;
      color: var(--primary);
      margin: 0;
      letter-spacing: -.2px;
    }
    .z-product-old-price {
      color: var(--text-muted);
      font-size: 10px;
      text-decoration: line-through;
    }
    .z-product-rating {
      display: flex;
      align-items: center;
      gap: 4px;
      min-height: 16px;
      margin: 0 0 8px;
      color: var(--text-muted);
      font-size: 10px;
    }
    .z-product-rating-star { color: var(--secondary); font-size: 12px; }
    .z-product-store {
      display: flex;
      align-items: center;
      gap: 5px;
      min-width: 0;
      margin-top: auto;
      padding-top: 8px;
      border-top: 1px solid var(--border);
      color: var(--text);
      font-size: 10px;
      font-weight: 750;
    }
    .z-store-open { border:0; padding:0; background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; }\n    .z-store-open:hover,.z-store-open:focus-visible { color:var(--primary); text-decoration:underline; }\n    .z-product-store-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .z-verified-store-mark {
      flex: 0 0 auto;
      display: inline-grid;
      place-items: center;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: var(--verified-store);
      color: #fff;
      font-size: 9px;
      font-weight: 900;
    }
    .z-product-location {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 5px;
      color: var(--text-muted);
      font-size: 9px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .z-product-stock {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-top: 6px;
      font-size: 9px;
      font-weight: 750;
      color: var(--danger);
    }
    @media (min-width: 700px) {
      .z-product-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
      .z-product-info { padding: 13px; }
      .z-product-name { font-size: 14px; }
      .z-product-price { font-size: 16px; }
    }
    @media (min-width: 1050px) {
      .z-product-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; }
    }
    @media (min-width: 1380px) {
      .z-product-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
    }

    .z-product-category {
      font-size: 11px;
      color: var(--text-muted);
      margin: 0 0 10px;
    }

    .z-add-cart,
    .z-primary-button {
      width: 100%;
      min-height: 40px;
      border: none;
      border-radius: 10px;
      background: var(--primary, #087a55);
      color: white;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
    }

    .z-product-detail-overlay {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding: 14px;
      background: rgb(0 0 0 / 55%);
      backdrop-filter: blur(4px);
    }
.z-detail-variants{margin:12px 0}.z-variant-label{display:grid;gap:7px;font-size:13px;font-weight:700;color:var(--text)}.z-variant-label select{width:100%;min-height:46px;border:1px solid var(--border);border-radius:12px;padding:10px 12px;background:var(--surface);color:var(--text);font:inherit}.z-detail-add:disabled{opacity:.5;cursor:not-allowed}
    .z-product-detail-sheet {
      position: relative;
      width: min(100%, 620px);
      max-height: min(92vh, 900px);
      overflow: auto;
      border-radius: 22px 22px 16px 16px;
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 20px 70px rgb(0 0 0 / 25%);
    }
    .z-detail-close {
      position: absolute;
      z-index: 3;
      top: 12px;
      right: 12px;
      width: 38px;
      height: 38px;
      border: 1px solid var(--border);
      border-radius: 50%;
      background: color-mix(in srgb, var(--surface) 90%, transparent);
      color: var(--text);
      font-size: 25px;
    }
    .z-detail-image-wrap { position: relative; aspect-ratio: 1 / .82; overflow: hidden; background: var(--background); }
    .z-detail-image-wrap .z-product-image { width: 100%; height: 100%; object-fit: contain; }
    .z-detail-content { padding: 18px; }
    .z-detail-content h2 { margin: 13px 0 8px; font-size: 20px; line-height: 1.3; }
    .z-detail-price { color: var(--primary); font-size: 21px; font-weight: 900; margin: 0 0 12px; }
    .z-detail-description { color: var(--text-muted); font-size: 13px; line-height: 1.65; white-space: pre-wrap; margin: 0 0 12px; }
    .z-detail-category,.z-detail-stock { color: var(--text-muted); font-size: 12px; margin: 0 0 9px; }
    .z-detail-add { margin-top: 14px; }
    @media (min-width: 700px) {
      .z-product-detail-overlay { align-items: center; }
      .z-product-detail-sheet { border-radius: 22px; }
    }

    .z-empty-state {
      padding: 35px 15px;
      text-align: center;
      color: var(--text-muted, #71817a);
      background: var(--surface, #ffffff);
      border: 1px dashed var(--border, #e4ebe7);
      border-radius: 16px;
      line-height: 1.6;
    }

    .z-empty-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 12px;
      font-size: 38px;
    }

    .z-load-status {
      text-align: center;
      padding: 20px 10px;
      color: var(--text-muted, #71817a);
      font-size: 13px;
    }

    .z-bottom-nav {
      position: fixed;
      z-index: 30;
      bottom: 0;
      left: 0;
      right: 0;
      display: flex;
      justify-content: space-around;
      align-items: center;
      gap: 3px;
      background: var(--surface, #ffffff);
      border-top: 1px solid var(--border, #e4ebe7);
      padding: 9px 7px calc(9px + env(safe-area-inset-bottom));
      box-shadow: 0 -5px 20px rgb(0 0 0 / 4%);
    }

    .z-nav-item {
      position: relative;
      border: none;
      background: transparent;
      color: var(--text-muted, #71817a);
      min-width: 0;
      flex: 1;
      min-height: 57px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 5px;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
    }

    .z-nav-icon {
      position: relative;
      width: 42px;
      height: 34px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .z-nav-item.active {
      color: var(--primary, #087a55);
      font-weight: 800;
    }

    .z-nav-item.active .z-nav-icon {
      background: var(--primary, #087a55);
      color: white;
    }

    .z-cart-badge {
      position: absolute;
      top: -5px;
      right: -5px;
      min-width: 17px;
      height: 17px;
      padding: 0 4px;
      border-radius: 20px;
      background: #E87932;
      color: white;
      border: 2px solid var(--surface, #ffffff);
      font-size: 9px;
      font-weight: 900;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .z-cart-badge[hidden] {
      display: none;
    }

    .z-page-title {
      font-size: 21px;
      font-weight: 800;
      margin: 4px 0 17px;
    }

    .z-account-card,
    .z-cart-summary {
      padding: 20px;
      border-radius: 18px;
      border: 1px solid var(--border, #e4ebe7);
      background: var(--surface, #ffffff);
    }

    .z-account-card {
      text-align: center;
    }

    .z-account-email {
      color: var(--text-muted, #71817a);
      overflow-wrap: anywhere;
    }

    .z-logout-button {
      width: 100%;
      padding: 14px;
      margin-top: 15px;
      border: none;
      border-radius: 12px;
      background: var(--primary, #087a55);
      color: white;
      font-weight: 800;
      cursor: pointer;
    }

    .z-account-page .z-home-content{max-width:820px;padding-top:18px;padding-bottom:30px}
    .z-account-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
    .z-account-heading .z-page-title{margin:3px 0 0}
    .z-account-heading-mark{color:var(--primary);font-size:13px;font-weight:900}
    .z-account-eyebrow{display:block;color:var(--text-muted);font-size:9px;font-weight:900;letter-spacing:1.2px;margin-bottom:6px}
    .z-account-hero{display:flex;align-items:center;gap:14px;padding:19px;border:1px solid var(--border);border-radius:22px;background:var(--surface);box-shadow:var(--shadow)}
    .z-account-avatar{width:68px;height:68px;flex:0 0 68px;display:grid;place-items:center;border-radius:50%;background:var(--primary);color:#fff;font-size:23px;font-weight:900;object-fit:cover}
    .z-account-identity{min-width:0;flex:1}.z-account-identity h2{margin:0 0 4px;font-size:clamp(16px,3vw,20px);overflow-wrap:anywhere}.z-account-identity p{margin:0;color:var(--text-muted);font-size:11px;overflow-wrap:anywhere}
    .z-account-role{display:inline-flex;padding:6px 10px;border-radius:30px;background:var(--background);color:var(--primary);font-size:9px;font-weight:900;white-space:nowrap}.z-account-role.vendor{background:var(--verified-store);color:#fff}
    .z-account-verified{display:inline-flex;align-items:center;gap:5px;margin-top:8px;color:var(--verified-account);font-size:10px;font-weight:850}.z-account-verified svg{width:18px;height:18px}
    .z-account-section{margin-top:17px;padding:17px;border:1px solid var(--border);border-radius:20px;background:var(--surface)}
    .z-account-section h2{margin:0 0 8px;font-size:16px}.z-account-section p{color:var(--text-muted);font-size:12px;line-height:1.55}
    .z-account-section-heading{display:flex;align-items:end;justify-content:space-between;gap:10px;margin-bottom:13px}.z-account-section-heading h2{margin:0}
    .z-account-seller{border-color:color-mix(in srgb,var(--primary) 22%,var(--border))}
    .z-account-seller-approved{overflow:hidden;padding:0!important;background:linear-gradient(145deg,#fff 0%,#f4faf6 100%);box-shadow:0 13px 30px rgba(15,73,45,.10)}
    .z-account-store-visual{position:relative;isolation:isolate;display:grid;place-items:center;min-height:156px;max-height:190px;overflow:hidden;background:radial-gradient(circle at 80% 15%,rgba(255,255,255,.55),transparent 34%),linear-gradient(135deg,#dcefe3 0%,#b8d9c4 48%,#e9f3eb 100%)}
    .z-account-store-photo{display:block;width:100%;height:100%;min-height:156px;max-height:190px;object-fit:cover;object-position:center 52%}
    .z-account-store-photo-fallback{position:absolute;inset:0;display:grid;place-items:center;color:rgba(8,92,59,.55)}
    .z-account-store-photo-fallback svg{width:62px;height:62px;stroke-width:1.2}
    .z-account-store-visual-shade{position:absolute;inset:35% 0 0;background:linear-gradient(180deg,transparent,rgba(7,42,27,.40));pointer-events:none}
    .z-account-store-visual-label{position:absolute;left:16px;bottom:13px;color:#fff;font-size:10px;font-weight:900;letter-spacing:1.8px;text-shadow:0 1px 5px rgba(0,0,0,.3)}
    .z-account-seller-content{padding:17px}
    .z-account-seller-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:8px}
    .z-account-seller-heading h2{margin:5px 0 0;font-size:clamp(19px,4vw,23px);font-weight:900;letter-spacing:-.65px;color:#173c2a;overflow-wrap:anywhere}
    .z-account-approved-pill{display:inline-flex;flex:0 0 auto;align-items:center;gap:5px;padding:7px 10px;border:1px solid #bce4cb;border-radius:999px;background:#e9f8ee;color:#087a45;font-size:10px;font-weight:900}
    .z-account-approved-pill>span{display:grid;place-items:center;width:15px;height:15px;border-radius:50%;background:#13864e;color:#fff;font-size:10px}
    .z-account-seller-content>p{margin:0 0 15px;font-size:12px;line-height:1.6;color:#718078}
    .z-account-seller-content .z-primary-button{width:100%;min-height:49px;display:flex;align-items:center;justify-content:center;gap:12px;border:0;border-radius:15px;background:linear-gradient(110deg,#119b6c 0%,#087a55 56%,#07563c 100%);color:#fff;font-weight:900;box-shadow:0 8px 17px rgba(8,122,85,.22);transition:transform .18s ease,box-shadow .18s ease}
    .z-account-seller-content .z-primary-button:active{transform:scale(.985);box-shadow:0 4px 10px rgba(8,122,85,.18)}
    @media(hover:hover) and (pointer:fine){.z-account-seller-content .z-primary-button:hover{transform:translateY(-2px);box-shadow:0 11px 22px rgba(8,122,85,.25)}}
    @media(max-width:480px){.z-account-store-visual,.z-account-store-photo{min-height:138px;max-height:165px}.z-account-seller-content{padding:14px}.z-account-approved-pill{padding:6px 8px;font-size:9px}}
    @media(prefers-reduced-motion:reduce){.z-account-seller-content .z-primary-button{transition:none}}
    .z-account-shortcuts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    .z-account-shortcut,.z-account-menu-row{width:100%;min-width:0;min-height:68px;display:flex;align-items:center;gap:11px;padding:11px;border:1px solid var(--border);border-radius:15px;background:var(--background);color:var(--text);text-align:left;cursor:pointer}
    .z-account-shortcut>span:nth-child(2),.z-account-menu-row>span:nth-child(2){min-width:0;flex:1}
    .z-account-shortcut strong,.z-account-shortcut small,.z-account-menu-row strong,.z-account-menu-row small{display:block}.z-account-shortcut strong,.z-account-menu-row strong{font-size:12px}.z-account-shortcut small,.z-account-menu-row small{margin-top:4px;color:var(--text-muted);font-size:10px;line-height:1.35}
    .z-account-shortcut>b,.z-account-menu-row>b{color:var(--text-muted);font-size:21px;font-weight:400}
    .shortcut-icon{width:40px;height:40px;flex:0 0 40px;display:grid;place-items:center;border-radius:13px;background:var(--surface);color:var(--primary);font-size:19px;font-weight:800}.shortcut-icon.saved{color:#D94F83}
    .z-account-menu-row{margin-top:9px;min-height:58px;background:var(--surface)}
    .z-account-settings-card{padding:18px 16px 16px;border:1px solid color-mix(in srgb,var(--primary) 12%,var(--border));background:linear-gradient(145deg,var(--surface) 0%,color-mix(in srgb,var(--primary) 3%,var(--surface)) 100%);box-shadow:0 12px 30px rgba(19,65,43,.055)}
    .z-account-settings-card .z-account-section-heading{margin-bottom:15px}
    .z-account-settings-card .z-account-section-heading h2{font-size:19px;letter-spacing:-.45px}
    .z-account-settings-card .z-account-section-heading p{margin:6px 0 0;font-size:11px}
    .z-account-settings-list{display:grid;gap:0;overflow:hidden;border:1px solid var(--border);border-radius:17px;background:var(--surface)}
    .z-account-settings-list .z-account-menu-row{margin:0;min-height:78px;padding:13px 12px;border:0;border-radius:0;background:transparent;gap:13px}
    .z-account-settings-list .z-account-menu-row+.z-account-menu-row{border-top:1px solid var(--border)}
    .z-account-settings-list .shortcut-icon{width:48px;height:48px;flex-basis:48px;border:1px solid color-mix(in srgb,var(--primary) 10%,var(--border));border-radius:15px;background:color-mix(in srgb,var(--primary) 6%,var(--surface));color:var(--primary)}
    .z-account-settings-list .shortcut-icon svg{width:23px;height:23px;stroke-width:1.8}
    .z-account-settings-list .z-account-menu-row strong{font-size:13px;font-weight:800;letter-spacing:-.15px}
    .z-account-settings-list .z-account-menu-row small{margin-top:5px;font-size:11px;line-height:1.4}
    .z-account-settings-list .z-account-menu-row>b{font-size:25px;color:var(--primary);opacity:.65}
    .z-account-setting-row{transition:background .18s ease,transform .18s ease}
    .z-account-setting-row:active{background:color-mix(in srgb,var(--primary) 7%,var(--surface))}
    .z-account-setting-row:focus-visible{outline:3px solid color-mix(in srgb,var(--primary) 30%,transparent);outline-offset:-3px}
    .z-account-theme-area .z-theme-panel{margin-top:14px;padding:14px;border-radius:15px;background:color-mix(in srgb,var(--primary) 3%,var(--surface))}
    .z-account-theme-area .z-theme-panel h2{font-size:14px}
    .z-account-support-section{padding:8px 12px}
    .z-account-support-section .z-account-menu-row{margin:0;border:0;background:transparent}
    @media(max-width:480px){.z-account-settings-card{padding:15px 12px 12px}.z-account-settings-list .z-account-menu-row{min-height:73px;padding:11px 10px;gap:11px}.z-account-settings-list .shortcut-icon{width:44px;height:44px;flex-basis:44px}}

    .z-account-logout{width:100%;min-height:49px;margin-top:18px;border:1px solid color-mix(in srgb,var(--danger) 35%,var(--border));border-radius:14px;background:var(--surface);color:var(--danger);font-weight:850;cursor:pointer}
    .z-account-version{padding:17px 0 4px;color:var(--text-muted);font-size:9px;font-weight:800;letter-spacing:1.5px;text-align:center}
    .z-account-seller .z-seller-form{margin-top:15px}
    .z-seller-status.pending{border-left:3px solid #D99A28}.z-seller-status.approved{border-left:3px solid #159447}.z-seller-status.rejected{border-left:3px solid var(--danger)}.z-seller-status.review{border-left:3px solid #2586CE}
    @media(min-width:620px){.z-account-shortcuts{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-width:480px){.z-account-hero{gap:10px;padding:14px}.z-account-avatar{width:56px;height:56px;flex-basis:56px}.z-account-identity h2{font-size:14px}.z-account-role{font-size:8px}.z-account-section{padding:14px}.z-account-shortcuts{gap:8px}.z-account-shortcut{padding:9px;gap:8px}.shortcut-icon{width:35px;height:35px;flex-basis:35px}}
    @media(max-width:350px){.z-account-shortcuts{grid-template-columns:1fr}.z-account-role{display:none}}
    .z-seller-panel { margin-top:18px; padding:18px; border:1px solid var(--border,#e4ebe7); border-radius:17px; background:var(--surface,#fff); }
    .z-seller-panel h2 { margin:0 0 8px; font-size:17px; }
    .z-seller-panel p { color:var(--text-muted,#71817a); line-height:1.5; font-size:13px; }
    .z-seller-status { padding:12px; border-radius:11px; background:var(--background,#f5f7f6); margin:12px 0; }
    .z-seller-status strong { display:block; margin-bottom:5px; }
    .z-theme-panel { margin-top: 18px; }
    .z-theme-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; margin-top:14px; }
    .z-theme-option { min-width:0; display:flex; align-items:center; gap:8px; padding:10px; border:1px solid var(--border); border-radius:12px; background:var(--surface); color:var(--text); text-align:left; font-size:12px; font-weight:700; cursor:pointer; }
    .z-theme-option.active { border:2px solid var(--primary); padding:9px; }
    .z-theme-swatch { width:23px; height:23px; flex:0 0 23px; border-radius:50%; background:var(--theme-swatch); box-shadow:inset 0 0 0 2px rgba(255,255,255,.45); }
    .z-theme-check { margin-left:auto; color:var(--primary); font-weight:900; }
    .z-seller-form { display:grid; gap:12px; margin-top:14px; }
    .z-seller-form label { display:grid; gap:6px; font-size:12px; font-weight:700; }
    .z-seller-form input,.z-seller-form textarea { width:100%; min-height:44px; box-sizing:border-box; padding:10px 12px; border:1px solid var(--border,#e4ebe7); border-radius:10px; background:var(--background,#f5f7f6); color:var(--text,#17231e); font:inherit; }
    .z-seller-form button:disabled { opacity:.6; cursor:wait; }
    .z-account-message { margin:10px 0; color:var(--text-muted,#71817a); font-size:13px; }
    .z-account-verification { border-color:color-mix(in srgb,var(--verified-account) 24%,var(--border)); }
    .z-account-verification .z-seller-status { margin:12px 0; }
    .z-account-verification .z-seller-form { margin-top:13px; }
    .z-account-verification .z-primary-button { min-height:44px; }

    @media (min-width: 700px) {
      .z-product-grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }

      .z-home-content {
        padding: 25px;
      }

      .z-bottom-nav {
        left: 50%;
        right: auto;
        width: min(600px, 96%);
        transform: translateX(-50%);
        bottom: 12px;
        border: 1px solid var(--border, #e4ebe7);
        border-radius: 19px;
        padding-bottom: 9px;
      }

      .z-home {
        padding-bottom: 115px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .z-marketplace *,
      .z-marketplace *::before,
      .z-marketplace *::after {
        scroll-behavior: auto !important;
        transition: none !important;
        animation: none !important;
      }
    }

    .z-cart-loading{min-height:56vh;display:grid;place-items:center;background:var(--background)}
    .z-cart-brand-loader{display:flex;align-items:center;justify-content:center;gap:7px}
    .z-cart-brand-loader span{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;font-size:23px;font-weight:900;color:#fff;background:linear-gradient(145deg,#ff4f9a,#7c6cff);box-shadow:0 7px 20px #7c6cff30;animation:zuneCartFill 1.05s ease-in-out infinite;animation-delay:calc(var(--i)*.16s);opacity:.45;transform:scale(.88)}
    .z-cart-brand-loader span:nth-child(2){background:linear-gradient(145deg,#ffb347,#ff4f9a)}
    .z-cart-brand-loader span:nth-child(3){background:linear-gradient(145deg,#32c7c0,#3978e8)}
    .z-cart-brand-loader span:nth-child(4){background:linear-gradient(145deg,#8a63e8,#e85d9e)}
    @keyframes zuneCartFill{0%,100%{opacity:.45;transform:scale(.88)}45%{opacity:1;transform:scale(1.06)}}
    @media(prefers-reduced-motion:reduce){.z-cart-brand-loader span{animation:none;opacity:1;transform:none}}
    .z-account-hero{cursor:pointer}
    .z-account-shortcut,.z-account-menu-row,.z-account-seller{transition:transform .18s ease,border-color .18s ease}
    .z-account-shortcut:active,.z-account-menu-row:active{transform:scale(.985)}


    /* Animated Tanzania flag edge around every Marketplace product card */
    @property --zune-flag-angle { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
    .z-marketplace .z-product-card{
      border:2px solid transparent!important;
      background:
        linear-gradient(var(--surface,#fff),var(--surface,#fff)) padding-box,
        conic-gradient(from var(--zune-flag-angle),#1eb53a 0deg 105deg,#fcd116 105deg 125deg,#111 125deg 145deg,#fcd116 145deg 165deg,#00a3dd 165deg 270deg,#1eb53a 270deg 360deg) border-box!important;
      animation:zuneProductFlagMotion 6s linear infinite;
    }
    @keyframes zuneProductFlagMotion{to{--zune-flag-angle:360deg}}
    @media(prefers-reduced-motion:reduce){.z-marketplace .z-product-card{animation:none!important}}

    /* ZUNE Cart — Premium Emerald refresh */
    .z-cart-page{background:var(--background,#f5f8f6)}
    .z-cart-content{max-width:1040px!important;padding-top:20px!important;padding-bottom:36px!important}
    .z-cart-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0 0 20px;padding:18px 19px;border:1px solid var(--border,#e3ebe6);border-radius:22px;background:linear-gradient(135deg,var(--surface,#fff) 0%,color-mix(in srgb,var(--primary,#087a55) 7%,white) 100%);box-shadow:0 8px 24px rgba(20,55,37,.045)}
    .z-cart-heading .z-page-title{margin:2px 0 5px;font-size:clamp(23px,5vw,30px);letter-spacing:-.7px}
    .z-cart-heading p{margin:0;color:var(--text-muted,#71817a);font-size:12px}
    .z-cart-eyebrow{display:block;margin-bottom:6px;color:var(--primary,#087a55);font-size:9px;font-weight:950;letter-spacing:1.6px}
    .z-cart-heading-icon{display:grid;place-items:center;width:54px;height:54px;flex:0 0 54px;border-radius:18px;background:var(--primary,#087a55);color:white;font-size:25px;box-shadow:0 8px 18px color-mix(in srgb,var(--primary,#087a55) 22%,transparent)}
    .z-cart-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,330px);align-items:start;gap:17px}
    .z-cart-items{display:grid;gap:11px;min-width:0}
    .z-cart-item{display:grid;grid-template-columns:104px minmax(0,1fr) auto;align-items:center;gap:13px;min-width:0;padding:12px;border:1px solid var(--border,#e3ebe6);border-radius:19px;background:var(--surface,#fff);box-shadow:0 4px 16px rgba(20,55,37,.035)}
    .z-cart-product-image,.z-cart-item-placeholder{width:104px;height:104px;object-fit:cover;border-radius:13px;background:var(--background,#f2f5f3)}
    .z-cart-item-placeholder{display:grid;place-items:center;font-size:30px}
    .z-cart-item-info{min-width:0;align-self:stretch;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:7px}
    .z-cart-item-info h3{margin:0;color:var(--text,#17231e);font-size:14px;font-weight:850;line-height:1.35;overflow-wrap:anywhere}
    .z-cart-unit-price{color:var(--primary,#087a55);font-size:13px;font-weight:900}
    .z-quantity-controls{display:inline-flex;align-items:center;gap:0;padding:3px;border:1px solid var(--border,#e3ebe6);border-radius:11px;background:var(--background,#f7f9f8)}
    .z-quantity-controls button{display:grid;place-items:center;width:29px;height:27px;border:0;border-radius:8px;background:var(--surface,#fff);color:var(--primary,#087a55);font-size:17px;font-weight:850;cursor:pointer}
    .z-quantity-controls button:disabled{opacity:.35;cursor:not-allowed}
    .z-quantity-controls span{min-width:29px;text-align:center;color:var(--text,#17231e);font-size:12px;font-weight:850}
    .z-cart-item-end{display:flex;flex-direction:column;align-items:flex-end;justify-content:space-between;align-self:stretch;gap:12px}
    .z-cart-line-total{color:var(--text,#17231e);font-size:13px;font-weight:900;white-space:nowrap}
    .z-cart-remove{border:0;padding:6px 8px;border-radius:8px;background:color-mix(in srgb,#d94b4b 9%,white);color:#bd3737;font-size:10px;font-weight:850;cursor:pointer}
    .z-cart-summary{position:sticky;top:16px;padding:19px!important;border-radius:20px!important;box-shadow:0 8px 24px rgba(20,55,37,.05)}
    .z-cart-summary h2{margin:0 0 17px;font-size:16px;font-weight:900}
    .z-cart-summary-row,.z-cart-summary-total{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 0;color:var(--text-muted,#71817a);font-size:12px}
    .z-cart-summary-row strong,.z-cart-summary-total strong{color:var(--text,#17231e);font-size:13px;font-weight:900;text-align:right}
    .z-cart-summary-total{margin-top:5px;padding:15px 0;border-top:1px dashed var(--border,#e3ebe6);color:var(--text,#17231e);font-size:13px;font-weight:900}
    .z-cart-summary-total strong{color:var(--primary,#087a55);font-size:19px}
    .z-cart-checkout{width:100%;min-height:49px;margin-top:9px;border-radius:13px!important;font-size:13px;font-weight:900;box-shadow:0 7px 16px color-mix(in srgb,var(--primary,#087a55) 18%,transparent)}
    .z-cart-checkout-note{margin:10px 2px 12px;color:var(--text-muted,#71817a);font-size:10px;line-height:1.5}
    .z-continue-shopping{width:100%;padding:11px;border:1px solid var(--border,#e3ebe6);border-radius:12px;background:transparent;color:var(--primary,#087a55);font-size:11px;font-weight:850;cursor:pointer}
    .z-cart-empty{display:flex;flex-direction:column;align-items:center;max-width:480px;margin:26px auto;padding:34px 22px;border:1px solid var(--border,#e3ebe6);border-radius:24px;background:var(--surface,#fff);text-align:center;box-shadow:0 8px 26px rgba(20,55,37,.045)}
    .z-cart-empty-art{display:grid;place-items:center;width:112px;height:112px;margin-bottom:15px;border-radius:50%;background:color-mix(in srgb,var(--primary,#087a55) 9%,white);font-size:48px}
    .z-cart-empty h2{margin:0 0 8px;font-size:19px;font-weight:900}
    .z-cart-empty p{max-width:330px;margin:0 0 18px;color:var(--text-muted,#71817a);font-size:12px;line-height:1.65}
    .z-cart-empty .z-primary-button{min-width:190px;min-height:45px;border-radius:12px}
    .z-cart-status{padding:11px 13px;border-radius:11px;background:color-mix(in srgb,var(--primary,#087a55) 8%,white);color:var(--primary,#087a55);font-size:11px}
    .z-cart-status.error{background:#fff0ef;color:#b42318}
    @media(max-width:680px){
      .z-cart-content{padding:13px 12px 26px!important}
      .z-cart-heading{padding:15px;border-radius:18px;margin-bottom:14px}
      .z-cart-heading-icon{width:46px;height:46px;flex-basis:46px;border-radius:15px;font-size:21px}
      .z-cart-layout{grid-template-columns:minmax(0,1fr);gap:13px}
      .z-cart-items{gap:9px}
      .z-cart-item{grid-template-columns:84px minmax(0,1fr);gap:10px;padding:10px;border-radius:16px}
      .z-cart-product-image,.z-cart-item-placeholder{width:84px;height:92px;border-radius:11px}
      .z-cart-item-info{gap:6px}
      .z-cart-item-info h3{font-size:12px}
      .z-cart-unit-price{font-size:12px}
      .z-quantity-controls button{width:27px;height:25px}
      .z-cart-item-end{grid-column:2;flex-direction:row;align-items:center;justify-content:space-between;align-self:auto;margin-top:-2px}
      .z-cart-line-total{font-size:12px}
      .z-cart-remove{padding:6px 9px}
      .z-cart-summary{position:static;padding:16px!important;border-radius:18px!important}
      .z-cart-summary-total strong{font-size:18px}
      .z-cart-empty{margin:16px auto;padding:28px 18px}
    }
    @media(min-width:681px) and (max-width:900px){.z-cart-layout{grid-template-columns:minmax(0,1fr) 270px}.z-cart-item{grid-template-columns:84px minmax(0,1fr) auto}.z-cart-product-image,.z-cart-item-placeholder{width:84px;height:90px}}
    @media(prefers-reduced-motion:reduce){.z-cart-page *{scroll-behavior:auto!important;transition:none!important}}

    .z-driver-recruitment{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:16px;margin:20px 16px;padding:18px;border:1px solid rgba(16,130,91,.18);border-radius:22px;background:radial-gradient(circle at 8% 0%,rgba(91,234,179,.22),transparent 35%),linear-gradient(135deg,#062f26 0%,#087a55 58%,#10a878 100%);color:#fff;box-shadow:0 14px 28px rgba(4,73,50,.2),inset 0 1px 0 rgba(255,255,255,.22)}
    .z-driver-recruitment-mark{width:58px;height:58px;display:grid;place-items:center;position:relative;border-radius:18px;background:linear-gradient(145deg,#fff,#b9f5d9);color:#07583e;font-size:27px;font-weight:950;box-shadow:0 8px 16px #001d143d,inset 0 2px 3px #fff}
    .z-driver-recruitment-mark span{position:absolute;right:7px;top:4px;font-size:13px}
    .z-driver-recruitment-kicker{display:block;font-size:10px;font-weight:900;letter-spacing:1.7px;color:#a7f3d0;margin-bottom:5px}
    .z-driver-recruitment-copy h2{margin:0 0 5px;font-size:clamp(16px,3vw,21px);font-weight:900;color:#fff}
    .z-driver-recruitment-copy p{margin:0;max-width:560px;color:#e1fff1;font-size:12px;line-height:1.55}
    .z-driver-recruitment-cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;padding:12px 15px;border-radius:13px;background:linear-gradient(145deg,#fff,#dcfce9);color:#07583e;text-decoration:none;font-size:12px;font-weight:900;box-shadow:0 6px 12px #001d143d,inset 0 1px 0 #fff}
    .z-driver-recruitment-cta:focus-visible{outline:3px solid #fef08a;outline-offset:3px}
    @media(max-width:620px){.z-driver-recruitment{grid-template-columns:auto minmax(0,1fr);gap:12px;margin:16px 12px;padding:15px}.z-driver-recruitment-mark{width:48px;height:48px;border-radius:15px}.z-driver-recruitment-cta{grid-column:1/-1;width:100%;min-height:44px}}

    /* Compact three-panel Home carousel: active 80%, next previews 10% each. */
    #app .z-home .z-home-carousel-compact{height:clamp(126px,35vw,158px)!important;min-height:0!important;margin:0 0 16px!important;overflow:hidden!important;border:0!important;border-radius:18px!important;background:transparent!important;box-shadow:none!important;perspective:none!important}
    #app .z-home .z-home-carousel-compact:after{display:none!important}
    #app .z-home .z-slide-panels{display:flex!important;gap:5px!important;width:100%!important;height:100%!important;overflow:hidden!important}
    #app .z-home .z-slide-panel{position:relative!important;display:block!important;flex:0 0 calc(10% - 4px)!important;width:calc(10% - 4px)!important;min-width:0!important;height:100%!important;overflow:hidden!important;padding:0!important;border:0!important;border-radius:15px!important;background:#dce9e1!important;box-shadow:0 7px 18px rgba(8,55,36,.13)!important;transform:none!important;cursor:pointer!important;transition:flex-basis .55s cubic-bezier(.2,.8,.2,1),width .55s cubic-bezier(.2,.8,.2,1),opacity .3s ease!important}
    #app .z-home .z-slide-panel.z-slide-active{flex-basis:calc(80% - 2px)!important;width:calc(80% - 2px)!important;cursor:default!important}
    #app .z-home .z-slide-panel .z-slide-image,#app .z-home .z-slide-panel .z-slide-video{position:absolute!important;inset:0!important;z-index:0!important;width:100%!important;height:100%!important;object-fit:cover!important;object-position:center!important;filter:saturate(1.06)!important;transform:none!important}
    #app .z-home .z-slide-active:after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(3,35,24,.82),rgba(3,35,24,.45) 58%,rgba(3,35,24,.05));pointer-events:none}
    #app .z-home .z-slide-active .z-slide-copy{position:absolute!important;inset:0!important;z-index:2!important;display:flex!important;justify-content:center!important;align-items:flex-start!important;min-height:0!important;width:100%!important;max-width:none!important;padding:12px 13px 35px!important;transform:none!important;text-shadow:0 1px 8px rgba(0,0,0,.28)!important}
    #app .z-home .z-slide-active .z-slide-kicker{min-height:17px!important;margin:0 0 5px!important;padding:3px 7px!important;font-size:7px!important;letter-spacing:.8px!important}
    #app .z-home .z-slide-active .z-slide-copy h2{max-width:22ch!important;margin:0 0 4px!important;font-size:clamp(12px,3.5vw,17px)!important;line-height:1.12!important}
    #app .z-home .z-slide-active .z-slide-copy p{max-width:30ch!important;margin:0 0 7px!important;font-size:9px!important;line-height:1.3!important}
    #app .z-home .z-slide-active .z-slide-cta{min-height:25px!important;padding:0 10px!important;border-radius:8px!important;font-size:9px!important;box-shadow:0 3px 0 #b8d7c7,0 5px 10px rgba(0,0,0,.16)!important}
    #app .z-home .z-slide-preview:focus-visible{outline:3px solid #087a55!important;outline-offset:-3px!important}
    #app .z-home .z-slide-preview-shade{position:absolute;inset:0;background:linear-gradient(145deg,rgba(4,65,43,.08),rgba(0,0,0,.2));pointer-events:none}
    #app .z-home .z-slide-controls{left:12px!important;right:10px!important;bottom:6px!important;z-index:3!important}
    #app .z-home .z-slide-dots{gap:4px!important;max-width:calc(100% - 67px)!important;padding:3px 1px!important}
    #app .z-home .z-slide-dot{flex-basis:5px!important;width:5px!important;height:5px!important}
    #app .z-home .z-slide-dot.active{flex-basis:14px!important;width:14px!important}
    #app .z-home .z-slide-arrow{width:23px!important;height:23px!important;font-size:14px!important}
    #app .z-home .z-slide-arrows{gap:4px!important}
    #app .z-home .z-slide-audio-controls{position:absolute!important;z-index:4!important;right:8px!important;top:7px!important}
    #app .z-home .z-slide-audio{width:25px!important;height:25px!important;border-radius:50%!important}
    @media(max-width:380px){#app .z-home .z-home-carousel-compact{height:124px!important}#app .z-home .z-slide-active .z-slide-copy{padding:10px 10px 32px!important}#app .z-home .z-slide-active .z-slide-copy p{font-size:8px!important}}
    @media(min-width:700px){#app .z-home .z-home-carousel-compact{height:190px!important;max-width:1000px!important;margin-left:auto!important;margin-right:auto!important}#app .z-home .z-slide-active .z-slide-copy{padding:24px 28px 45px!important}#app .z-home .z-slide-active .z-slide-copy h2{font-size:clamp(20px,2.4vw,28px)!important}#app .z-home .z-slide-active .z-slide-copy p{font-size:12px!important}#app .z-home .z-slide-active .z-slide-cta{min-height:36px!important;font-size:11px!important}}
    @media(prefers-reduced-motion:reduce){#app .z-home .z-slide-panel{transition:none!important}}

  `;

  document.head.appendChild(style);
}

// --------------------------------------------
// MWISHO WA SEHEMU YA 1/4
// SEHEMU YA 2/4 ITAENDELEA HAPA CHINI
// --------------------------------------------
// ============================================
// ZUNE MARKETPLACE 2.0
// HOME.JS — SEHEMU YA 2/4
// ============================================

// --------------------------------------------
// 7. LOAD CATEGORIES FROM SUPABASE
// --------------------------------------------

async function loadCategories() {
  try {
    // One canonical taxonomy: retain existing product/category relationships.
    const { data, error } = await supabase
      .from("product_categories")
      .select("id,name,slug,parent_id,image_url,sort_order,icon_emoji,background_start,background_end,category_badge,display_on_home,home_order,seo_title,seo_description")
      .eq("is_active", true)
      .order("display_on_home", { ascending: false })
      .order("home_order", { ascending: true })
      .order("sort_order", { ascending: true })
      .limit(1500);

    if (error) throw error;

    homeState.categoryTree = data || [];
    homeState.categories = homeState.categoryTree
      .filter(category => !category.parent_id)
      .sort((a,b) => Number(b.display_on_home)-Number(a.display_on_home) || Number(a.home_order||100)-Number(b.home_order||100) || Number(a.sort_order||100)-Number(b.sort_order||100));
    homeState.subcategories = homeState.categoryTree.filter(category => !!category.parent_id);

  } catch (error) {
    console.error("ZUNE categories error:", error);
    homeState.categories = [];
    homeState.categoryTree = [];
    homeState.subcategories = [];
  }
}

function getCategoryBranchIds(categoryId) {
  const rows = homeState.categoryTree || [];
  const ids = new Set([String(categoryId)]);
  let changed = true;
  while (changed) {
    changed = false;
    rows.forEach(row => {
      if (row.parent_id && ids.has(String(row.parent_id)) && !ids.has(String(row.id))) {
        ids.add(String(row.id));
        changed = true;
      }
    });
  }
  return [...ids];
}

// --------------------------------------------
// 8. LOAD PRODUCTS WITH PAGINATION
// --------------------------------------------

async function loadProducts(reset = false) {
  if (homeState.loading) return;

  if (!reset && !homeState.hasMore) return;

  if (reset) {
    homeState.requestId++;
    homeState.products = [];
    homeState.page = 0;
    homeState.hasMore = true;
    homeState.loadError = false;
  }

  const requestId = homeState.requestId;

  homeState.loading = true;
  updateLoadStatus();

  try {
    let query = supabase
      .from("products")
      .select("*")
      .order(homeState.searchFilters.sort==="price_low"?"price":homeState.searchFilters.sort==="price_high"?"price":homeState.searchFilters.sort==="name_az"?"title":"created_at", { ascending: homeState.searchFilters.sort==="price_low" || homeState.searchFilters.sort==="name_az" })
      .range(
        homeState.page * PAGE_SIZE,
        (homeState.page + 1) * PAGE_SIZE - 1
      );

    if (homeState.selectedCategoryId) {
      const categoryIds = getCategoryBranchIds(homeState.selectedCategoryId);
      query = categoryIds.length
        ? query.in("category_id", categoryIds)
        : query.eq("category", homeState.selectedCategory);
    } else if (homeState.selectedCategory) {
      query = query.eq("category", homeState.selectedCategory);
    }
    if (homeState.selectedBrand) query = query.eq("brand", homeState.selectedBrand);

    if (homeState.selectedVendor) query = query.eq("vendor_id", homeState.selectedVendor);
    if (homeState.searchFilters.minPrice && Number(homeState.searchFilters.minPrice)>0) query=query.gte("price",Number(homeState.searchFilters.minPrice));
    if (homeState.searchFilters.maxPrice && Number(homeState.searchFilters.maxPrice)>0) query=query.lte("price",Number(homeState.searchFilters.maxPrice));
    if (homeState.searchFilters.inStock) query=query.gt("stock_quantity",0);
    if (homeState.searchFilters.brand.trim()) query=query.ilike("brand","%"+homeState.searchFilters.brand.trim().replace(/[,%()]/g," ")+"%");
    if (homeState.searchFilters.condition) query=query.eq("condition",homeState.searchFilters.condition);
    if (homeState.searchFilters.discountOnly) query=query.gt("discount_percent",0);

    if (homeState.search.trim()) {
      const searchValue = homeState.search.trim()
        .replace(/[,%()]/g, " ");

      query = query.or(`title.ilike.%${searchValue}%,description.ilike.%${searchValue}%`);
    }

    const { data, error } = await query;

    if (error) throw error;

    if (requestId !== homeState.requestId) return;

    const products = data || [];

    // Attach public store details and account verification to product owners.
    const vendorIds = [...new Set(products.map(item => item.vendor_id).filter(Boolean))];
    if (vendorIds.length) {
      try {
        const { data: stores, error: storesError } = await supabase
          .from("stores")
          .select("owner_id,store_name,verification_status,logo_url,description,phone,email,website,region,district,address,storefront_template")
          .in("owner_id", vendorIds);
        if (storesError) throw storesError;
        const storeByOwner = new Map((stores || []).map(store => [String(store.owner_id), store]));
        products.forEach(item => { item.__zuneStore = storeByOwner.get(String(item.vendor_id)) || null; });
        const merged=new Map((homeState.featuredStores||[]).map(st=>[String(st.owner_id),st]));
        (stores||[]).forEach(st=>merged.set(String(st.owner_id),st));
        homeState.featuredStores=[...merged.values()].slice(0,20);
        const featuredHolder=document.getElementById("z-featured-stores");if(featuredHolder)featuredHolder.innerHTML=renderFeaturedStores();
      } catch (storeError) {
        console.warn("ZUNE store details unavailable for product cards:", storeError);
      }
      try {
        const { data: profiles, error: profilesError } = await supabase
          .from("profiles")
          .select("id,is_verified,role")
          .in("id", vendorIds);
        if (profilesError) throw profilesError;
        const profileById = new Map((profiles || []).map(profile => [String(profile.id), profile]));
        products.forEach(item => { item.__zuneOwnerProfile = profileById.get(String(item.vendor_id)) || null; });
      } catch (profileError) {
        console.warn("ZUNE owner verification status unavailable for product cards:", profileError);
      }
    }

    let visibleProducts=products;
    if(homeState.searchFilters.location.trim()){
      const location=homeState.searchFilters.location.trim().toLowerCase();
      visibleProducts=visibleProducts.filter(item=>[item.__zuneStore?.region,item.__zuneStore?.district,item.__zuneStore?.address].some(value=>String(value||"").toLowerCase().includes(location)));
    }
    if(homeState.searchFilters.verifiedOnly)visibleProducts=visibleProducts.filter(item=>item.__zuneStore?.verification_status==="verified"||item.__zuneOwnerProfile?.is_verified===true);
    if(Number(homeState.searchFilters.minRating)>0||homeState.searchFilters.sort==="highest_rated"){
      if(visibleProducts.length){
        const ids=visibleProducts.map(item=>item.id);
        const {data:reviews,error:reviewsError}=await supabase.from("product_reviews").select("product_id,rating").in("product_id",ids).eq("moderation_status","approved").eq("is_visible",true);
        if(reviewsError)throw reviewsError;
        const totals=new Map();
        (reviews||[]).forEach(review=>{const key=String(review.product_id),entry=totals.get(key)||{sum:0,count:0};entry.sum+=Number(review.rating||0);entry.count++;totals.set(key,entry);});
        visibleProducts.forEach(item=>{const rating=totals.get(String(item.id));item.__zuneRating=rating?.count?rating.sum/rating.count:0;});
        if(Number(homeState.searchFilters.minRating)>0)visibleProducts=visibleProducts.filter(item=>(item.__zuneRating||0)>=Number(homeState.searchFilters.minRating));
      }
    }
    const collection=homeState.homeCollection;
    if(collection==="flash-deals") visibleProducts=visibleProducts.filter(p=>Number(p.price||0)>0&&(Number(p.discount_percent||0)>0||Number(p.compare_at_price||p.original_price||0)>Number(p.price||0)));
    if(collection==="new-arrivals") visibleProducts.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
    if(collection==="best-sellers") visibleProducts.sort((a,b)=>Number(b.sold_count??b.sales_count??b.total_sold??b.orders_count??0)-Number(a.sold_count??a.sales_count??a.total_sold??a.orders_count??0));
    if(collection==="popular-products"||collection==="trending-products") visibleProducts=rankHomeProducts(visibleProducts,"trending");
    if(collection==="recommended") visibleProducts=rankHomeProducts(visibleProducts,"recommended");
    if(collection==="top-rated"||homeState.searchFilters.sort==="highest_rated"){
      if(collection==="top-rated"&&visibleProducts.length){
        const ids=visibleProducts.map(item=>item.id);
        const {data:reviews,error:reviewsError}=await supabase.from("product_reviews").select("product_id,rating").in("product_id",ids).eq("moderation_status","approved").eq("is_visible",true);
        if(reviewsError)throw reviewsError;
        const totals=new Map();
        (reviews||[]).forEach(review=>{const key=String(review.product_id),entry=totals.get(key)||{sum:0,count:0};entry.sum+=Number(review.rating||0);entry.count++;totals.set(key,entry);});
        visibleProducts.forEach(item=>{const rating=totals.get(String(item.id));item.__zuneRating=rating?.count?rating.sum/rating.count:0;});
      }
      visibleProducts=visibleProducts.filter(p=>Number(p.__zuneRating||p.average_rating||p.rating||0)>0).sort((a,b)=>Number(b.__zuneRating||b.average_rating||b.rating||0)-Number(a.__zuneRating||a.average_rating||a.rating||0));
    }
    if(homeState.searchFilters.sort==="highest_rated")visibleProducts.sort((a,b)=>(b.__zuneRating||0)-(a.__zuneRating||0));
    if(homeState.searchFilters.sort==="biggest_discount")visibleProducts.sort((a,b)=>Number(b.discount_percent||0)-Number(a.discount_percent||0));
    if (reset) {
      homeState.products = visibleProducts;
    } else {
      const existingIds = new Set(
        homeState.products.map(product => String(product.id))
      );

      const newProducts = visibleProducts.filter(
        product => !existingIds.has(String(product.id))
      );

      homeState.products.push(...newProducts);
    }

    homeState.page++;
    homeState.hasMore = products.length === PAGE_SIZE;
    homeState.loadError = false;

  } catch (error) {
    if (requestId === homeState.requestId) {
      console.error("ZUNE products error:", error);
      homeState.loadError = true;
    }

  } finally {
    if (requestId === homeState.requestId) {
      homeState.loading = false;
      updateLoadStatus();
      updateProductArea();
      if (!homeState.sponsoredAdsLoaded) loadSponsoredCampaigns();
      if (reset && homeState.activeTab === "home" && !homeState.search && !homeState.selectedCategory && !homeState.selectedBrand && !homeState.selectedVendor && !homeState.rankingPoolLoaded && !homeState.rankingPoolLoading) {
        scheduleHomeRankingPool();
      }
    }
  }
}

function scheduleHomeRankingPool(){
  if(homeState.rankingPoolLoaded||homeState.rankingPoolLoading)return;
  const run=()=>{
    if(homeState.activeTab==="home"&&!document.hidden)loadHomeRankingPool();
  };
  if(typeof window.requestIdleCallback==="function")window.requestIdleCallback(run,{timeout:2500});
  else window.setTimeout(run,900);
}

async function loadHomeRankingPool(){
  if(homeState.rankingPoolLoaded||homeState.rankingPoolLoading)return;
  homeState.rankingPoolLoading=true;
  try{
    const {data,error}=await supabase.from("products").select("*")
      .eq("moderation_status","approved")
      .not("published_at","is",null)
      .is("removed_at",null)
      .is("seller_archived_at",null)
      .order("created_at",{ascending:false}).limit(36);
    if(error)throw error;
    const products=data||[];
    const vendorIds=[...new Set(products.map(p=>p.vendor_id).filter(Boolean))];
    if(vendorIds.length){
      const [storeResult,profileResult]=await Promise.all([
        supabase.from("stores").select("owner_id,store_name,verification_status,logo_url,description,phone,email,website,region,district,address,storefront_template").in("owner_id",vendorIds),
        supabase.from("profiles").select("id,is_verified,role").in("id",vendorIds)
      ]);
      if(!storeResult.error){
        const map=new Map((storeResult.data||[]).map(s=>[String(s.owner_id),s]));
        products.forEach(p=>p.__zuneStore=map.get(String(p.vendor_id))||null);
      }
      if(!profileResult.error){
        const map=new Map((profileResult.data||[]).map(p=>[String(p.id),p]));
        products.forEach(p=>p.__zuneOwnerProfile=map.get(String(p.vendor_id))||null);
      }
    }
    homeState.rankingPool=products;
    homeState.rankingPoolLoaded=true;
    updateProductArea();
  }catch(error){
    console.warn("ZUNE Home ranking pool unavailable; using current product page:",error);
  }finally{
    homeState.rankingPoolLoading=false;
  }
}

async function loadSponsoredCampaigns() {
  if (homeState.sponsoredAdsLoaded) return;
  homeState.sponsoredAdsLoaded = true;
  try {
    const {data:publicAdSettings}=await supabase.rpc("zune_ad_public_settings");
    homeState.maxSponsoredAdsPerPlacement=Math.max(1,Math.min(20,Number(publicAdSettings?.max_ads_per_placement)||3));
    const now = new Date().toISOString();
    const { data, error } = await supabase.from("ad_campaigns")
      .select("id,store_id,seller_id,product_id,campaign_type,placement,title,starts_at,ends_at")
      .eq("status", "approved").order("created_at", { ascending: false }).limit(40);
    if (error) throw error;
    const liveCampaigns = (data || []).filter(c => (!c.starts_at || c.starts_at <= now) && (!c.ends_at || c.ends_at > now));
    const storeCampaigns = liveCampaigns.filter(c => c.campaign_type === "sponsored_store" && ["home","home_feed"].includes(String(c.placement||"").toLowerCase()) && c.store_id);
    const storeIds = [...new Set(storeCampaigns.map(c=>c.store_id))];
    let sponsoredStoreRows=[];
    if(storeIds.length){
      const {data:storeRows,error:storeError}=await supabase.from("stores").select("id,owner_id,store_name,logo_url,verification_status").in("id",storeIds);
      if(!storeError)sponsoredStoreRows=storeRows||[];
    }
    const sponsoredStoreMap=new Map(sponsoredStoreRows.map(x=>[String(x.id),x]));
    homeState.sponsoredStores=storeCampaigns.filter(c=>sponsoredStoreMap.has(String(c.store_id))).slice(0,homeState.maxSponsoredAdsPerPlacement).map(c=>({campaign:c,store:sponsoredStoreMap.get(String(c.store_id))}));
    const campaigns = liveCampaigns.filter(c =>
      ["sponsored_product", "combo"].includes(c.campaign_type) &&
      ["home", "home_feed", "trending", "recommendations", "category", "search"].includes(String(c.placement || "").toLowerCase()) && c.product_id
    );
    const productIds = [...new Set(campaigns.map(c => c.product_id))];
    if (!productIds.length) { homeState.sponsoredCampaigns=[];homeState.sponsoredProducts=[];renderSponsoredPlacementBlocks();updateProductArea();bindSponsoredAdEvents();return; }
    const { data: products, error: productError } = await supabase.from("products").select("*").in("id", productIds);
    if (productError) throw productError;
    const byId = new Map((products || []).map(p => [String(p.id), p]));
    const vendorIds = [...new Set((products || []).map(p => p.vendor_id).filter(Boolean))];
    let stores = [], profiles = [];
    if (vendorIds.length) {
      const [storeResult, profileResult] = await Promise.all([
        supabase.from("stores").select("owner_id,store_name,verification_status,logo_url,description,phone,email,website,region,district,address,storefront_template").in("owner_id", vendorIds),
        supabase.from("profiles").select("id,is_verified,role").in("id", vendorIds)
      ]);
      if (!storeResult.error) stores = storeResult.data || [];
      if (!profileResult.error) profiles = profileResult.data || [];
    }
    const storeMap = new Map(stores.map(x => [String(x.owner_id), x]));
    const profileMap = new Map(profiles.map(x => [String(x.id), x]));
    homeState.sponsoredCampaigns = campaigns.filter(c => byId.has(String(c.product_id)));
    homeState.sponsoredProducts = homeState.sponsoredCampaigns.map(c => {
      const p = byId.get(String(c.product_id));
      p.__zuneStore = storeMap.get(String(p.vendor_id)) || null;
      p.__zuneOwnerProfile = profileMap.get(String(p.vendor_id)) || null;
      return { campaign: c, product: p };
    });
    renderSponsoredPlacementBlocks();
    updateProductArea();
    bindSponsoredAdEvents();
  } catch (error) {
    homeState.sponsoredAdsLoaded = false;
    console.warn("ZUNE sponsored ads unavailable:", error);
  }
}


function renderSponsoredPlacementBlocks(){
  const homeHost=document.getElementById("z-sponsored-products");
  const exploreHost=document.getElementById("z-explore-sponsored-products");
  const storeHost=document.getElementById("z-sponsored-stores");
  const renderProduct=(item,placement)=>'<article class="z-sponsored-card" data-sponsored-campaign="'+safe(item.campaign.id)+'" data-sponsored-placement="'+safe(placement||item.campaign.placement||"home")+'"><span class="z-sponsored-label">Sponsored</span>'+productCard(item.product)+'</article>';
  const homeItems=homeState.sponsoredProducts.filter(x=>["home","home_feed","trending"].includes(String(x.campaign.placement||"").toLowerCase())).slice(0,homeState.maxSponsoredAdsPerPlacement);
  const explorePlacement=homeState.search?"search":(homeState.selectedCategory?"category":"recommendations");
  const exploreItems=homeState.sponsoredProducts.filter(x=>String(x.campaign.placement||"").toLowerCase()===explorePlacement).slice(0,homeState.maxSponsoredAdsPerPlacement);
  if(homeHost)homeHost.innerHTML=homeItems.map(x=>renderProduct(x,x.campaign.placement)).join("")||'<div class="z-sponsored-empty">No sponsored products right now.</div>';
  if(exploreHost)exploreHost.innerHTML=exploreItems.map(x=>renderProduct(x,explorePlacement)).join("");
  if(storeHost)storeHost.innerHTML=homeState.sponsoredStores.map(x=>'<article class="z-sponsored-store" data-sponsored-campaign="'+safe(x.campaign.id)+'" data-sponsored-event="store_visit"><span class="z-sponsored-label">Sponsored Store</span><button type="button" class="z-sponsored-store-open" data-sponsored-open="'+safe(x.store.owner_id)+'"><span class="z-sponsored-store-logo">'+(x.store.logo_url?'<img src="'+safe(x.store.logo_url)+'" alt="" loading="lazy">':'Ⓩ')+'</span><span class="z-sponsored-store-copy"><strong>'+safe(x.store.store_name||"ZUNE Store")+'</strong><small>'+(String(x.store.verification_status||"").toLowerCase()==="verified"?'<b class="z-sponsored-verified">✓ Verified</b>':'Duka lililodhaminiwa')+'</small></span><b class="z-sponsored-visit">Tembelea duka →</b></button></article>').join("");
}

async function loadStorefrontSponsoredAds(overlay, currentSellerId) {
  const host=overlay.querySelector("#z-store-sponsored-products");
  if(!host)return;
  const now=new Date().toISOString();
  const {data:campaigns,error}=await supabase.from("ad_campaigns")
    .select("id,product_id,seller_id,campaign_type,placement,starts_at,ends_at")
    .eq("status","approved").eq("placement","store_page").neq("seller_id",currentSellerId).limit(12);
  if(error)throw error;
  const live=(campaigns||[]).filter(c=>(!c.starts_at||c.starts_at<=now)&&(!c.ends_at||c.ends_at>now)&&c.product_id);
  const ids=[...new Set(live.map(c=>c.product_id))].slice(0,homeState.maxSponsoredAdsPerPlacement||3);
  if(!ids.length){host.closest(".z-storefront-sponsored")?.remove();return;}
  const {data:products,error:productError}=await supabase.from("products").select("*").in("id",ids).eq("moderation_status","approved");
  if(productError)throw productError;
  const byId=new Map((products||[]).map(p=>[String(p.id),p]));
  const cards=live.filter(c=>byId.has(String(c.product_id))).map(c=>`<div data-sponsored-campaign="${safe(c.id)}" data-sponsored-event="store_visit">${productCard(byId.get(String(c.product_id)))}</div>`);
  host.innerHTML=cards.join("");
  bindProductCards(host);
  bindSponsoredAdEvents();
  if(!cards.length)host.closest(".z-storefront-sponsored")?.remove();
}

function openSponsoredStore(sellerId){
  if(!sellerId)return;
  homeState.selectedVendor=String(sellerId);homeState.selectedCategory="";homeState.selectedCategoryId="";homeState.search="";
  renderMarketplacePage("explore");loadProducts(true);
}

function sponsoredVisitorKey() {
  try {
    let key = localStorage.getItem("zune_ads_visitor_key");
    if (!key) { key = crypto.randomUUID(); localStorage.setItem("zune_ads_visitor_key", key); }
    return key;
  } catch (_) { return crypto.randomUUID(); }
}

function recordSponsoredEvent(campaignId, eventType, placement = "home") {
  if (!campaignId) return;
  const payload = {
    campaign_id: campaignId,
    event_type: eventType,
    event_key: crypto.randomUUID(),
    visitor_key: sponsoredVisitorKey(),
    placement,
    metadata: { source: "marketplace" }
  };
  supabase.from("ad_events").insert(payload)
    .then(({ error }) => { if (error) console.warn("Ad event was not recorded:", error.message); });
}

function bindSponsoredAdEvents() {
  const hosts = [document.getElementById("z-sponsored-products"), document.getElementById("z-explore-sponsored-products"), document.getElementById("z-sponsored-stores"), document.getElementById("z-store-sponsored-products"), ...document.querySelectorAll("#z-product-sponsored-recommendations .z-sponsored-products")].filter(Boolean);
  if (!hosts.length) return;
  hosts.forEach(host => host.querySelectorAll("[data-sponsored-campaign]").forEach(card => {
    if (card.dataset.impressionBound) return;
    card.dataset.impressionBound = "1";
    const campaignId = card.dataset.sponsoredCampaign;
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) { recordSponsoredEvent(campaignId, "impression", card.dataset.sponsoredPlacement || (host.id === "z-store-sponsored-products" ? "store_page" : "home")); observer.disconnect(); }
        });
      }, { threshold: 0.5 });
      observer.observe(card);
    }
    card.querySelector("[data-open-product]")?.addEventListener("click", () => recordSponsoredEvent(campaignId, "click", card.dataset.sponsoredPlacement || (host.id === "z-store-sponsored-products" ? "store_page" : "home")), { once: true });
    card.querySelector("[data-sponsored-open]")?.addEventListener("click", () => { recordSponsoredEvent(campaignId, card.dataset.sponsoredEvent || "store_visit", host.id === "z-sponsored-stores" ? "home" : "store_page"); openSponsoredStore(card.querySelector("[data-sponsored-open]").dataset.sponsoredOpen); }, { once: true });
    card.querySelector("[data-open-product]")?.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") recordSponsoredEvent(campaignId, "click", card.dataset.sponsoredPlacement || (host.id === "z-store-sponsored-products" ? "store_page" : "home"));
    }, { once: true });
  }));
}

// --------------------------------------------
// 9. PRODUCT IMAGE
// --------------------------------------------

function productImage(product) {
  let images = Array.isArray(product.image_urls) ? product.image_urls : [];
  if (typeof product.image_urls === "string") {
    try {
      const parsed = JSON.parse(product.image_urls);
      if (Array.isArray(parsed)) images = parsed;
    } catch (_) {
      images = product.image_urls.trim() ? [product.image_urls.trim()] : [];
    }
  }
  images = images.map(item => {
    if (typeof item === "string") return item;
    if (item && typeof item === "object") return item.url || item.publicUrl || item.public_url || item.src || "";
    return "";
  }).filter(Boolean);
  const primaryImage = product.image_url || "";
  if (primaryImage && !images.includes(primaryImage)) images.unshift(primaryImage);
  images = [...new Set(images)];
  if (!images.length) {
    return `<div class="z-product-placeholder"><span>📦</span></div>`;
  }
  return `
    <div class="z-product-gallery" aria-label="${safe(product.title || tx("emptyName"))} — ${images.length} ${language()==="sw"?"picha":"photos"}">
      ${images.map((image, index) => `
        <img class="z-product-image" src="${safe(image)}" alt="${safe(product.title || tx("emptyName"))} — ${index + 1}" loading="lazy" onerror="this.style.display='none'">
      `).join("")}
      ${images.length > 1 ? `<span class="z-product-image-count">${images.length} ${language()==="sw"?"picha":"photos"}</span>` : ""}
    </div>
  `;
}

// --------------------------------------------
// 10. PRODUCT CARD
// --------------------------------------------

function verifiedAccountBadge(product) {
  if (product.__zuneStore?.verification_status !== "verified") return "";
  return `<span class="z-verified-account-mark" role="img" aria-label="Verified Account" title="Verified Account"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#F28C28"/><path d="m4.3 8.1 2.3 2.2 5-5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
}

function productCard(product) {
  const id = String(product.id);
  const isSaved = homeState.saved.map(String).includes(id);
  const basePrice = Number(product.price || 0);
  const listedOldPrice = Number(product.compare_at_price || product.original_price || 0);
  const discountPercent = Math.min(100, Math.max(0, Number(product.discount_percent || 0)));
  const stockQuantity = product.stock_quantity == null ? "" : Math.max(0, Number(product.stock_quantity));
  const discountBase = basePrice > 0 ? basePrice : listedOldPrice;
  const currentPrice = discountPercent > 0 ? discountBase * (1 - discountPercent / 100) : (basePrice > 0 ? basePrice : listedOldPrice);
  const oldPrice = discountPercent > 0 ? discountBase : listedOldPrice;
  const discount = oldPrice > currentPrice && currentPrice > 0
    ? Math.max(1, Math.round((1 - currentPrice / oldPrice) * 100))
    : 0;
  const savings = discount > 0 ? Math.max(0, oldPrice - currentPrice) : 0;
  const store = product.__zuneStore || null;
  const storeName = store?.store_name || product.store_name || product.seller_name || (language()==="sw" ? "Muuzaji wa ZUNE" : "ZUNE Seller");
  const storeLogo = store?.logo_url || store?.store_logo_url || product.store_logo_url || product.seller_logo_url || "";
  const vendorId = product.vendor_id || store?.owner_id || "";
  const images = Array.isArray(product.image_urls) ? product.image_urls.filter(Boolean) :
    (Array.isArray(product.images) ? product.images.filter(Boolean) : []);
  const badge = discount ? `-${discount}%` : "";
  const outOfStock = stockQuantity !== "" && stockQuantity <= 0;
  return `
    <article class="z-product-card zpc-reference-card" data-open-product="${safe(id)}" data-card-base-price="${currentPrice}" data-card-stock="${stockQuantity}" data-card-discount-percent="${discountPercent}" tabindex="0" role="button" aria-label="${safe(product.title || tx("emptyName"))}">
      <div class="z-product-media zpc-reference-media">
        ${productImage(product)}
        ${badge ? `<span class="zpc-reference-badge is-discount">${safe(badge)}</span>` : ""}
        <button type="button" class="z-save-product zpc-reference-favorite ${isSaved ? "is-saved" : ""}" data-save-product="${safe(id)}" aria-label="${isSaved ? (language()==="sw"?"Ondoa kwenye vipendwa":"Remove from favorites") : (language()==="sw"?"Ongeza kwenye vipendwa":"Add to favorites")}" aria-pressed="${isSaved}">
          <span class="z-favorite-icon" aria-hidden="true">${zIcon("saved")}</span>
        </button>
        ${outOfStock ? '<span class="zpc-out-of-stock-overlay" aria-hidden="true">OUT OF STOCK</span>' : ""}
        ${images.length > 1 ? `<span class="zpc-image-count">${images.length} ${language()==="sw"?"picha":"photos"}</span>` : ""}
      </div>
      <div class="z-product-info zpc-reference-content">
        <h3 class="z-product-name zpc-reference-title">${safe(product.title || tx("emptyName"))}</h3>
        <div class="zpc-reference-price">
          <strong>${money(currentPrice)}</strong>
          ${oldPrice > currentPrice ? `<del>${money(oldPrice)}</del>` : ""}
        </div>
        ${savings > 0 ? `<p class="zpc-reference-savings">${language()==="sw" ? "Okoa" : "Save"} <strong>${money(savings)}</strong></p>` : ""}
        <button type="button" class="zpc-reference-store" data-open-store="${safe(vendorId)}" ${vendorId ? "" : "disabled"} aria-label="${safe(storeName)}">
          ${storeLogo ? `<img class="zpc-store-avatar" src="${safe(storeLogo)}" alt="" loading="lazy" onerror="this.style.display='none'">` : '<span class="zpc-store-avatar zpc-store-fallback">Z</span>'}
          <span class="zpc-store-name">${safe(storeName)}</span>
          ${verifiedAccountBadge(product)}
        </button>
      </div>
    </article>
  `;
}

// 11. PRODUCT DETAILS QUICK VIEW
// --------------------------------------------

async function openStoreDetails(ownerId, product = null) {
  const cachedStore = product?.__zuneStore || null;
  const storeCode = String(cachedStore?.store_code || product?.store_code || "").trim();
  const params = new URLSearchParams();
  if (storeCode) params.set("store", storeCode);
  else if (ownerId) params.set("owner", String(ownerId));
  else return;
  // Public store profiles are standalone, shareable pages (not modal overlays).
  window.location.assign("./store.html?" + params.toString());
}

function openProductDetails(product) {
  trackRecentlyViewed(product);
  document.getElementById("z-product-detail-overlay")?.remove();
  const store = product.__zuneStore || null;
  const ownerProfile = product.__zuneOwnerProfile || null;
  const accountVerified = ownerProfile?.is_verified === true;
  const verified = store?.verification_status === "verified";
  const storeName = store?.store_name || product.store_name || product.seller_name || (language()==="sw"?"Muuzaji wa ZUNE":"ZUNE Seller");
  const location = [store?.district || product.district, store?.region || product.region, store?.address || product.location].filter(Boolean).slice(0,2).join(", ");
  const stock = product.stock_quantity == null ? null : Number(product.stock_quantity);
  const overlay = document.createElement("div");
  overlay.id = "z-product-detail-overlay";
  overlay.className = "z-product-detail-overlay";
  overlay.innerHTML = `
    <section class="z-product-detail-sheet" role="dialog" aria-modal="true" aria-label="${safe(product.title)}">
      <button type="button" class="z-detail-close" aria-label="Close">×</button>
      <div class="z-detail-image-wrap">${productImage(product)}</div>
      <div class="z-detail-content">
        <div class="z-product-store"><button type="button" class="z-product-store-name z-store-open" data-open-store="${safe(product.vendor_id||"")}">${safe(storeName)}</button>${accountVerified ? '<span class="z-verified-account-mark" title="Verified Account" aria-label="Verified Account"><svg viewBox="-30 -30 60 60" role="img"><g fill="#F28C28"><rect x="-22" y="-22" width="44" height="44" rx="6"/><rect x="-22" y="-22" width="44" height="44" rx="6" transform="rotate(30)"/><rect x="-22" y="-22" width="44" height="44" rx="6" transform="rotate(60)"/></g><path d="M-9 0 L-3 6 L10 -7" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' : ""}${verified ? '<span class="z-verified-store-mark" aria-label="Verified Store">✓</span>' : ""}</div>
        ${location ? `<div class="z-product-location">⌖ ${safe(location)}</div>` : ""}
        <h2>${safe(product.title || tx("emptyName"))}</h2>
        <div class="z-detail-price-row"><p class="z-detail-price" id="z-detail-price">${money(detailCurrentPrice)}</p>${detailOldPrice>detailCurrentPrice?'<del class="z-detail-old-price" id="z-detail-old-price">'+money(detailOldPrice)+'</del><span class="z-detail-discount" id="z-detail-discount">-'+detailDiscount+'%</span>':""}</div>
        <div id="z-detail-variants" class="z-detail-variants" aria-live="polite"></div>
        <div class="z-detail-quantity" id="z-detail-quantity-wrap" hidden>
          <label for="z-detail-quantity">${language()==="sw"?"Idadi":"Quantity"}</label>
          <div class="z-detail-quantity-control"><button type="button" data-qty-step="-1" aria-label="Decrease quantity">−</button><input id="z-detail-quantity" type="number" min="1" max="99" value="1" inputmode="numeric"><button type="button" data-qty-step="1" aria-label="Increase quantity">+</button></div>
          <small id="z-detail-line-total">${money(detailCurrentPrice)}</small>
        </div>
        <div class="z-detail-rating" id="z-detail-rating" aria-live="polite">${Number(product.average_rating||product.rating_average||product.rating||0)>0 ? "★ "+Number(product.average_rating||product.rating_average||product.rating).toFixed(1)+" · "+Number(product.review_count||product.reviews_count||0)+" "+(language()==="sw"?"tathmini":"reviews") : (language()==="sw"?"Bado hakuna tathmini":"No ratings yet")}</div>
        ${product.description ? `<p class="z-detail-description">${safe(product.description)}</p>` : ""}
        ${product.category ? `<p class="z-detail-category">${safe(product.category)}</p>` : ""}
        ${stock !== null ? `<p class="z-detail-stock" id="z-detail-stock">${stock > 0 ? (language()==="sw" ? "Stock iliyopo: " : "Available stock: ") + stock : (language()==="sw" ? "Bidhaa imeisha stock" : "Out of stock")}</p>` : `<p class="z-detail-stock" id="z-detail-stock"></p>`}
        <div class="z-detail-actions">
          <button type="button" class="z-primary-button z-detail-add" ${stock !== null && stock <= 0 ? "disabled" : ""}>${tx("addCart")}</button>
          <button type="button" class="z-primary-button z-detail-buy-now" disabled>${language()==="sw"?"Nunua Sasa":"Buy Now"}</button>
          <button type="button" class="z-detail-compare" data-detail-compare>${language()==="sw"?"⇄ Linganisha":"⇄ Compare"}</button>
          <button type="button" class="z-detail-compare" data-detail-alert>${language()==="sw"?"♧ Arifa ya bei":"♧ Price alert"}</button>
        </div>
        <section class="z-detail-reviews" aria-labelledby="z-detail-reviews-title">
          <div class="z-detail-reviews-heading"><h3 id="z-detail-reviews-title">${language()==="sw"?"Tathmini za wanunuzi":"Buyer reviews"}</h3><button type="button" data-detail-all-reviews>${language()==="sw"?"Zote":"See all"}</button></div>
          <div id="z-detail-reviews-list"><p class="z-detail-reviews-empty">${language()==="sw"?"Inapakia tathmini...":"Loading reviews..."}</p></div>
        </section>
        <section class="z-detail-questions" aria-labelledby="z-detail-questions-title">
          <div class="z-detail-reviews-heading"><h3 id="z-detail-questions-title">${language()==="sw"?"Maswali na Majibu":"Questions & Answers"}</h3></div>
          <div id="z-detail-questions-list"><p class="z-detail-reviews-empty">${language()==="sw"?"Inapakia maswali...":"Loading questions..."}</p></div>
          <form id="z-product-question-form" class="z-product-question-form">
            <label for="z-product-question-input">${language()==="sw"?"Uliza kuhusu bidhaa hii":"Ask about this product"}</label>
            <textarea id="z-product-question-input" maxlength="1500" minlength="5" required placeholder="${language()==="sw"?"Andika swali lako hapa...":"Write your question here..."}></textarea>
            <button type="submit" class="z-primary-button">${language()==="sw"?"Tuma swali":"Submit question"}</button>
            <small id="z-product-question-status" aria-live="polite"></small>
          </form>
        </section>
        ${product.vendor_id && String(product.vendor_id)!==String(homeState.user?.id) ? `<button type="button" class="z-primary-button z-detail-message" style="margin-top:9px;background:transparent;color:var(--primary);border:1px solid var(--border)">${language()==="sw"?"Wasiliana na Seller":"Message Seller"}</button>` : ""}
      </div>
      <div class="z-detail-content z-product-recommendations" id="z-product-sponsored-recommendations">
        <div class="z-section-heading"><h2>Sponsored recommendations</h2><span class="z-sponsored-note">Sponsored</span></div>
        <div class="z-sponsored-products"><p class="z-sponsored-empty">Loading recommendations…</p></div>
      </div>
    </section>`;
  document.body.appendChild(overlay);
  loadProductSponsoredRecommendations(overlay,product).catch(error=>{console.warn("Product sponsored recommendations:",error);overlay.querySelector("#z-product-sponsored-recommendations")?.remove();});
  const close = () => overlay.remove();
  overlay.addEventListener("click", event => { if (event.target === overlay) close(); });
  overlay.querySelector(".z-detail-close")?.addEventListener("click", close);
  overlay.querySelector(".z-detail-message")?.addEventListener("click", async event => {
    const button=event.currentTarget;
    if(!homeState.user?.id){alert(language()==="sw"?"Ingia kwenye akaunti yako ili kuwasiliana na muuzaji.":"Please sign in to message this seller.");return;}
    if(!product.vendor_id||String(product.vendor_id)===String(homeState.user.id))return;
    const original=button.textContent;
    button.disabled=true;
    button.textContent=language()==="sw"?"Inafungua chat...":"Opening chat...";
    try{
      let result=await supabase.from("chat_conversations").select("id").eq("buyer_id",homeState.user.id).eq("seller_id",product.vendor_id).eq("product_id",product.id).maybeSingle();
      if(result.error)throw result.error;
      let conversationId=result.data?.id;
      if(!conversationId){
        const created=await supabase.from("chat_conversations").insert({buyer_id:homeState.user.id,seller_id:product.vendor_id,product_id:product.id}).select("id").single();
        if(created.error)throw created.error;
        conversationId=created.data.id;
      }
      window.location.assign("./messages.html?conversation="+encodeURIComponent(conversationId));
    }catch(error){
      console.error("ZUNE start seller chat:",error);
      alert(language()==="sw"?"Imeshindikana kuanzisha mazungumzo. Tafadhali jaribu tena.":"Could not start the conversation. Please try again.");
      button.disabled=false;
      button.textContent=original;
    }
  });
  overlay.querySelector("[data-open-store]")?.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();openStoreDetails(event.currentTarget.dataset.openStore,product);});
  let availableVariants=[];
  let selectedVariant=null;
  let selectedStock=stock;
  const quantityWrap=overlay.querySelector("#z-detail-quantity-wrap");
  const quantityInput=overlay.querySelector("#z-detail-quantity");
  const lineTotal=overlay.querySelector("#z-detail-line-total");
  const addButton=overlay.querySelector(".z-detail-add");
  const buyNowButton=overlay.querySelector(".z-detail-buy-now");
  const refreshQuantityTotal=()=>{
    const qty=Math.max(1,Math.min(99,Math.floor(Number(quantityInput?.value)||1)));
    if(quantityInput)quantityInput.value=String(qty);
    const rawUnitPrice=Number(selectedVariant?.price ?? product.price ?? 0);
    const unitPrice=Math.round(rawUnitPrice*(1-detailDiscountPercent/100)*100)/100;
    if(lineTotal)lineTotal.textContent=money(unitPrice*qty);
    const unavailable=(product.__zuneHasVariants&&!selectedVariant)||((selectedVariant||product.stock_quantity!=null)&&(!Number.isFinite(Number(selectedStock))||qty>Number(selectedStock)));
    if(addButton)addButton.disabled=unavailable;
    if(buyNowButton)buyNowButton.disabled=unavailable;
  };
  overlay.querySelectorAll("[data-qty-step]").forEach(button=>button.addEventListener("click",()=>{
    if(!quantityInput)return;
    quantityInput.value=String(Math.max(1,Math.min(99,(Number(quantityInput.value)||1)+Number(button.dataset.qtyStep||0))));
    refreshQuantityTotal();
  }));
  quantityInput?.addEventListener("input",refreshQuantityTotal);
  if(addButton)addButton.disabled=true;
  if(buyNowButton)buyNowButton.disabled=true;
  supabase.from("product_variants").select("id,label,sku,attributes,price,stock_quantity").eq("product_id",product.id).eq("is_active",true).order("sort_order",{ascending:true}).then(({data,error})=>{
    if(error){console.warn("ZUNE product variants:",error);const host=overlay.querySelector("#z-detail-variants");if(host)host.textContent=language()==="sw"?"Imeshindikana kupakia chaguo za bidhaa. Jaribu tena.":"Unable to load product options. Please try again.";if(addButton)addButton.disabled=true;return;}
    availableVariants=data||[];
    product.__zuneHasVariants=availableVariants.length>0;
    const host=overlay.querySelector("#z-detail-variants");
    if(availableVariants.length){
      host.innerHTML='<label class="z-variant-label">'+(language()==="sw"?"Chagua aina / ukubwa / rangi":"Choose option / size / color")+'<select id="z-detail-variant-select"><option value="">'+(language()==="sw"?"Chagua chaguo":"Select an option")+'</option>'+availableVariants.map(v=>'<option value="'+safe(v.id)+'" '+(Number(v.stock_quantity)<=0?'disabled':'')+'>'+safe(v.label)+' · '+money(v.price)+(v.stock_quantity<=0?(language()==="sw"?" (Imeisha)":" (Out of stock)"):"")+'</option>').join("")+'</select></label>';
      const select=host.querySelector("select");
      select.addEventListener("change",()=>{
        selectedVariant=availableVariants.find(v=>String(v.id)===select.value)||null;
        selectedStock=selectedVariant?Number(selectedVariant.stock_quantity):stock;
        const price=overlay.querySelector("#z-detail-price"),stockNode=overlay.querySelector("#z-detail-stock");
        const rawVariantPrice=Number(selectedVariant?selectedVariant.price:product.price);
        const currentVariantPrice=Math.round(rawVariantPrice*(1-detailDiscountPercent/100)*100)/100;
        const oldVariantPrice=detailDiscountPercent>0?rawVariantPrice:Number(product.compare_at_price||product.original_price||0);
        const variantDiscount=oldVariantPrice>currentVariantPrice&&currentVariantPrice>0?Math.round((1-currentVariantPrice/oldVariantPrice)*100):0;
        if(price)price.textContent=money(currentVariantPrice);
        const oldPriceNode=overlay.querySelector("#z-detail-old-price"),discountNode=overlay.querySelector("#z-detail-discount");
        if(oldPriceNode){oldPriceNode.textContent=money(oldVariantPrice);oldPriceNode.hidden=oldVariantPrice<=currentVariantPrice;}
        if(discountNode){discountNode.textContent="-"+variantDiscount+"%";discountNode.hidden=variantDiscount<=0;}
        if(stockNode)stockNode.textContent=selectedVariant?(Number(selectedVariant.stock_quantity)>0?(language()==="sw"?"Stock iliyopo: ":"Available stock: ")+selectedVariant.stock_quantity:(language()==="sw"?"Imeisha stock":"Out of stock")):"";
        const attrs=selectedVariant?.attributes&&typeof selectedVariant.attributes==="object"?selectedVariant.attributes:{};
        const variantImage=attrs.image_url||attrs.imageUrl||attrs.image||attrs.photo_url||attrs.photoUrl||attrs.photo||"";
        const imageNode=overlay.querySelector(".z-detail-image-wrap .z-product-image");
        if(variantImage&&imageNode)imageNode.src=String(variantImage);
        if(quantityInput)quantityInput.value="1";
        if(quantityWrap)quantityWrap.hidden=!selectedVariant;
        refreshQuantityTotal();
      });
      if(addButton)addButton.disabled=true;
    }else{
      selectedStock=stock;
      if(quantityWrap)quantityWrap.hidden=false;
      refreshQuantityTotal();
    }
  });
  addButton?.addEventListener("click",()=>{
    if(product.__zuneHasVariants&&!selectedVariant){alert(language()==="sw"?"Chagua aina ya bidhaa kwanza.":"Please select a product option first.");return;}
    addToCart(String(product.id),product,selectedVariant,quantityInput?.value||1);
    close();
  });
  buyNowButton?.addEventListener("click",()=>{
    if(!homeState.user?.id){alert(language()==="sw"?"Tafadhali ingia kupitia Akaunti kabla ya kununua.":"Please sign in through Account before purchasing.");return;}
    if(product.__zuneHasVariants&&!selectedVariant){alert(language()==="sw"?"Chagua aina ya bidhaa kwanza.":"Please select a product option first.");return;}
    const quantity=Math.max(1,Math.min(99,Math.floor(Number(quantityInput?.value)||1)));
    sessionStorage.setItem("zune_buy_now:"+homeState.user.id,JSON.stringify({productId:String(product.id),variantId:selectedVariant?.id||null,quantity,createdAt:Date.now()}));
    window.location.assign("./checkout.html?mode=buy-now");
  });
  overlay.querySelector("[data-detail-compare]")?.addEventListener("click", async event => {
    const button=event.currentTarget;
    if(!homeState.user?.id){alert(language()==="sw"?"Ingia kwanza ili kulinganisha bidhaa.":"Please sign in to compare products.");return;}
    button.disabled=true;
    try{
      const {error}=await supabase.from("zune_comparison_items").insert({user_id:homeState.user.id,product_id:product.id});
      if(error && error.code!=="23505") throw error;
      window.location.assign("./index.html?tab=features&tool=compare");
    }catch(error){
      console.warn("ZUNE compare product:",error);
      button.disabled=false;
      alert(language()==="sw"?"Imeshindikana kuongeza bidhaa kwenye ulinganisho. Jaribu tena.":"Could not add this product to comparison. Please try again.");
    }
  });
  overlay.querySelector("[data-detail-all-reviews]")?.addEventListener("click",async()=>{
    window.location.assign("./index.html?tab=features&tool=reviews");
  });
  overlay.querySelector("[data-detail-alert]")?.addEventListener("click",()=>{
    if(!homeState.user?.id){alert(language()==="sw"?"Ingia kwanza ili kuweka arifa ya bei.":"Please sign in to create a price alert.");return;}
    window.location.assign("./index.html?tab=features&tool=alerts&productId="+encodeURIComponent(String(product.id)));
  });
  loadProductReviewPreview(overlay,product).catch(error=>console.warn("ZUNE product reviews:",error));
  loadProductQuestions(overlay,product).catch(error=>console.warn("ZUNE product questions:",error));
  overlay.querySelector(".z-detail-message")?.addEventListener("click",()=>openBuyerSellerChat(product));
  const onKey = event => { if (event.key === "Escape") { close(); document.removeEventListener("keydown", onKey); } };
  document.addEventListener("keydown", onKey);
}

async function loadProductReviewPreview(overlay,product){
 const host=overlay.querySelector("#z-detail-reviews-list");if(!host)return;
 const {data,error}=await supabase.from("product_reviews")
  .select("id,rating,review_text,created_at")
  .eq("product_id",product.id).eq("moderation_status","approved").eq("is_visible",true)
  .order("created_at",{ascending:false}).limit(3);
 if(error)throw error;
 if(!data?.length){host.innerHTML='<p class="z-detail-reviews-empty">'+(language()==="sw"?"Bado hakuna tathmini zilizoidhinishwa kwa bidhaa hii.":"No approved reviews for this product yet.")+'</p>';return;}
 host.innerHTML=data.map(review=>'<article class="z-detail-review"><div class="z-detail-review-stars" aria-label="'+Number(review.rating)+' out of 5 stars">'+"★".repeat(Math.max(0,Math.min(5,Number(review.rating)||0)))+'</div><p>'+safe(review.review_text||"")+'</p><small>'+safe(review.created_at?new Intl.DateTimeFormat(language()==="sw"?"sw-TZ":"en-TZ",{dateStyle:"medium"}).format(new Date(review.created_at)):"")+'</small></article>').join("");
}

async function loadProductQuestions(overlay,product){
 const host=overlay.querySelector("#z-detail-questions-list"),form=overlay.querySelector("#z-product-question-form");
 if(!host)return;
 const isSeller=!!homeState.user?.id&&String(homeState.user.id)===String(product.vendor_id);
 const render=async()=>{
  const {data,error}=await supabase.from("product_questions")
   .select("id,question,moderation_status,created_at,product_question_answers(answer,seller_id,created_at)")
   .eq("product_id",product.id).order("created_at",{ascending:false}).limit(30);
  if(error)throw error;
  if(!data?.length){host.innerHTML='<p class="z-detail-reviews-empty">'+(language()==="sw"?"Hakuna maswali bado. Kuwa wa kwanza kuuliza.":"No questions yet. Be the first to ask.")+'</p>';return;}
  host.innerHTML=data.map(q=>{
   const answer=Array.isArray(q.product_question_answers)?q.product_question_answers[0]:(q.product_question_answers&&typeof q.product_question_answers==="object"?q.product_question_answers:null);
   const pending=q.moderation_status==="pending";
   const status=pending?'<small class="z-question-pending">'+(language()==="sw"?"Inasubiri idhini ya Admin":"Awaiting admin approval")+'</small>':"";
   const reply=answer?'<div class="z-question-answer"><strong>'+(language()==="sw"?"Jibu la muuzaji":"Seller answer")+'</strong><p>'+safe(answer.answer)+'</p></div>':"";
   const answerForm=isSeller&&!answer?'<form class="z-question-answer-form" data-answer-question="'+safe(q.id)+'"><textarea maxlength="2000" minlength="2" required placeholder="'+(language()==="sw"?"Andika jibu la duka lako...":"Write your store answer...")+'"></textarea><button type="submit" class="z-primary-button">'+(language()==="sw"?"Jibu swali":"Answer question")+'</button></form>':"";
   return '<article class="z-product-question"><p>'+safe(q.question)+'</p>'+status+reply+answerForm+'</article>';
  }).join("");
 };
 await render();
 if(form&&!form.dataset.bound){
  form.dataset.bound="1";
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const status=overlay.querySelector("#z-product-question-status"),button=form.querySelector('button[type="submit"]'),input=form.querySelector("textarea");
   if(!homeState.user?.id){if(status)status.textContent=language()==="sw"?"Ingia kwenye akaunti yako kwanza.":"Please sign in first.";return;}
   const question=String(input?.value||"").trim();
   if(question.length<5||question.length>1500){if(status)status.textContent=language()==="sw"?"Swali liwe na herufi 5 hadi 1500.":"Question must be 5–1500 characters.";return;}
   button.disabled=true;if(status)status.textContent=language()==="sw"?"Inatuma...":"Submitting...";
   try{
    const {error}=await supabase.from("product_questions").insert({product_id:product.id,asker_id:homeState.user.id,question,moderation_status:"pending"});
    if(error)throw error;
    input.value="";
    if(status)status.textContent=language()==="sw"?"Swali limetumwa. Litaonekana baada ya idhini ya Admin.":"Question submitted. It will appear after admin approval.";
    await render();
   }catch(error){console.error("ZUNE question submit:",error);if(status)status.textContent=language()==="sw"?"Imeshindikana kutuma swali. Jaribu tena.":"Could not submit the question. Please try again.";}
   finally{button.disabled=false;}
  });
 }
 if(host&&!host.dataset.answerBound){
  host.dataset.answerBound="1";
  host.addEventListener("submit",async event=>{
   const answerForm=event.target.closest("[data-answer-question]");if(!answerForm)return;
   event.preventDefault();
   if(!isSeller||!homeState.user?.id)return;
   const button=answerForm.querySelector("button"),input=answerForm.querySelector("textarea"),answer=String(input?.value||"").trim();
   if(answer.length<2||answer.length>2000)return;
   button.disabled=true;
   try{
    const {error}=await supabase.from("product_question_answers").insert({question_id:answerForm.dataset.answerQuestion,seller_id:homeState.user.id,answer});
    if(error)throw error;
    await render();
   }catch(error){console.error("ZUNE seller answer:",error);alert(language()==="sw"?"Imeshindikana kutuma jibu. Hakikisha swali ni la duka lako.":"Could not submit answer. Confirm this question belongs to your store.");button.disabled=false;}
  });
 }
}

function recentlyViewedStorageKey(){
 return "zune_recently_viewed:"+(homeState.user?.id||"guest");
}
function trackRecentlyViewed(product){
 if(!product?.id)return;
 const key=recentlyViewedStorageKey();
 let ids=[];try{ids=JSON.parse(localStorage.getItem(key)||"[]");}catch(_){}
 if(!Array.isArray(ids))ids=[];
 ids=[String(product.id),...ids.map(String).filter(id=>id!==String(product.id))].slice(0,12);
 try{localStorage.setItem(key,JSON.stringify(ids));}catch(_){}
 const host=document.getElementById("z-recently-viewed-products");
 if(host)loadRecentlyViewedProducts().catch(error=>console.warn("ZUNE recently viewed:",error));
}
async function loadRecentlyViewedProducts(){
 const section=document.getElementById("z-recently-viewed-section"),host=document.getElementById("z-recently-viewed-products");
 if(!section||!host)return;
 let ids=[];try{ids=JSON.parse(localStorage.getItem(recentlyViewedStorageKey())||"[]");}catch(_){}
 ids=Array.isArray(ids)?ids.map(String).slice(0,12):[];
 if(!ids.length){section.hidden=true;return;}
 const {data,error}=await supabase.from("products").select("*").in("id",ids);
 if(error)throw error;
 const byId=new Map((data||[]).map(p=>[String(p.id),p]));
 const products=ids.map(id=>byId.get(id)).filter(Boolean);
 if(!products.length){section.hidden=true;return;}
 const vendorIds=[...new Set(products.map(p=>p.vendor_id).filter(Boolean))];
 if(vendorIds.length){
  const {data:stores,error:storeError}=await supabase.from("stores").select("owner_id,store_name,verification_status,logo_url").in("owner_id",vendorIds);
  if(!storeError){const map=new Map((stores||[]).map(st=>[String(st.owner_id),st]));products.forEach(p=>p.__zuneStore=map.get(String(p.vendor_id))||null);}
  const {data:profiles,error:profileError}=await supabase.from("profiles").select("id,is_verified").in("id",vendorIds);
  if(!profileError){const map=new Map((profiles||[]).map(x=>[String(x.id),x]));products.forEach(p=>p.__zuneOwnerProfile=map.get(String(p.vendor_id))||null);}
 }
 section.hidden=false;
 host.innerHTML=products.map(productCard).join("");
 bindProductCards(host);
}

async function loadProductSponsoredRecommendations(overlay,currentProduct){
 const section=overlay.querySelector("#z-product-sponsored-recommendations"),host=section&&section.querySelector(".z-sponsored-products");
 if(!host)return;
 const now=new Date().toISOString();
 const result=await supabase.from("ad_campaigns").select("id,product_id,seller_id,placement,starts_at,ends_at").eq("status","approved").eq("placement","recommendations").neq("seller_id",currentProduct.vendor_id||"").limit(30);
 if(result.error)throw result.error;
 const live=(result.data||[]).filter(c=>String(c.product_id)!==String(currentProduct.id)&&(!c.starts_at||c.starts_at<=now)&&(!c.ends_at||c.ends_at>now));
 const ids=[...new Set(live.map(c=>c.product_id).filter(Boolean))].slice(0,homeState.maxSponsoredAdsPerPlacement||3);
 if(!ids.length){section.remove();return;}
 const productsResult=await supabase.from("products").select("*").in("id",ids).eq("moderation_status","approved").is("removed_at",null).is("seller_archived_at",null);
 if(productsResult.error)throw productsResult.error;
 const byId=new Map((productsResult.data||[]).map(p=>[String(p.id),p]));
 const rows=live.filter(c=>byId.has(String(c.product_id))).slice(0,homeState.maxSponsoredAdsPerPlacement||3);
 const vendorIds=[...new Set(rows.map(c=>byId.get(String(c.product_id)).vendor_id).filter(Boolean))];
 if(vendorIds.length){
  const results=await Promise.all([
   supabase.from("stores").select("owner_id,store_name,verification_status,logo_url").in("owner_id",vendorIds),
   supabase.from("profiles").select("id,is_verified").in("id",vendorIds)
  ]);
  const stores=new Map((results[0].data||[]).map(x=>[String(x.owner_id),x]));
  const profiles=new Map((results[1].data||[]).map(x=>[String(x.id),x]));
  rows.forEach(c=>{const p=byId.get(String(c.product_id));p.__zuneStore=stores.get(String(p.vendor_id))||null;p.__zuneOwnerProfile=profiles.get(String(p.vendor_id))||null;});
 }
 host.innerHTML=rows.map(c=>'<article class="z-sponsored-card" data-sponsored-campaign="'+safe(c.id)+'" data-sponsored-placement="recommendations"><span class="z-sponsored-label">Sponsored</span>'+productCard(byId.get(String(c.product_id)))+'</article>').join("");
 if(!rows.length){section.remove();return;}
 bindProductCards(host);bindSponsoredAdEvents();
}

async function openBuyerSellerChat(product){
 const user=homeState.user, sellerId=product?.vendor_id;
 if(!user?.id||!sellerId)return;
 if(String(user.id)===String(sellerId))return;
 document.getElementById("z-buyer-chat-overlay")?.remove();
 const overlay=document.createElement("div");overlay.id="z-buyer-chat-overlay";overlay.className="z-product-detail-overlay";
 overlay.innerHTML=`<section class="z-product-detail-sheet z-buyer-chat-sheet" role="dialog" aria-modal="true" aria-label="Seller messages"><button type="button" class="z-detail-close" aria-label="Close">×</button><div class="z-detail-content"><span class="z-account-eyebrow">${language()==="sw"?"MAZUNGUMZO YA BIDHAA":"PRODUCT CONVERSATION"}</span><h2>${safe(product.title||tx("emptyName"))}</h2><p class="z-product-location">${language()==="sw"?"Unazungumza na":"Chatting with"} ${safe(product.__zuneStore?.store_name||product.store_name||"ZUNE Seller")}</p><div id="z-buyer-chat-history" class="z-buyer-chat-history"><p>${language()==="sw"?"Inafungua mazungumzo...":"Opening conversation..."}</p></div><form id="z-buyer-chat-form" class="z-buyer-chat-compose"><textarea name="message" maxlength="4000" required placeholder="${language()==="sw"?"Andika ujumbe kwa Seller...":"Write a message to the Seller..."}"></textarea><button type="submit" class="z-primary-button">${language()==="sw"?"Tuma":"Send"} →</button></form></div></section>`;
 document.body.appendChild(overlay);
 const close=()=>{overlay.remove();document.removeEventListener("keydown",onKey);};
 const onKey=event=>{if(event.key==="Escape")close();};
 overlay.addEventListener("click",event=>{if(event.target===overlay)close();});
 overlay.querySelector(".z-detail-close")?.addEventListener("click",close);
 document.addEventListener("keydown",onKey);
 if(!document.getElementById("zuneBuyerChatStyles")){
  const style=document.createElement("style");style.id="zuneBuyerChatStyles";style.textContent=`.z-buyer-chat-sheet{max-width:620px}.z-buyer-chat-history{display:flex;flex-direction:column;gap:9px;max-height:48vh;min-height:180px;overflow:auto;padding:12px;background:var(--background,#f5f8f6);border:1px solid var(--border);border-radius:14px}.z-buyer-chat-message{max-width:84%;align-self:flex-start;padding:9px 12px;border-radius:13px;background:var(--surface,#fff);overflow-wrap:anywhere}.z-buyer-chat-message.mine{align-self:flex-end;background:color-mix(in srgb,var(--primary) 14%,white)}.z-buyer-chat-message p{margin:0;font-size:13px;white-space:pre-wrap}.z-buyer-chat-message small{display:block;margin-top:5px;font-size:9px;color:var(--text-muted)}.z-buyer-chat-compose{display:flex;gap:9px;margin-top:12px}.z-buyer-chat-compose textarea{flex:1;min-width:0;min-height:44px;max-height:110px;padding:10px;border:1px solid var(--border);border-radius:12px;font:inherit}.z-buyer-chat-compose button{white-space:nowrap}@media(max-width:480px){.z-buyer-chat-compose{flex-direction:column}}`;
  document.head.appendChild(style);
 }
 let conversationId=null;
 const history=overlay.querySelector("#z-buyer-chat-history");
 const renderMessages=rows=>{
  history.innerHTML=rows.length?rows.map(message=>`<div class="z-buyer-chat-message ${message.sender_id===user.id?"mine":""}"><p>${safe(message.message)}</p><small>${new Date(message.created_at).toLocaleString(language()==="sw"?"sw-TZ":"en-TZ")}</small></div>`).join(""):'<p class="z-muted">'+(language()==="sw"?"Anza mazungumzo kwa kutuma ujumbe.":"Start the conversation by sending a message.")+'</p>';
  history.scrollTop=history.scrollHeight;
 };
 const refresh=async()=>{
  const result=await supabase.from("chat_messages").select("id,sender_id,message,is_read,created_at").eq("conversation_id",conversationId).order("created_at",{ascending:true}).limit(100);
  if(result.error)throw result.error;
  renderMessages(result.data||[]);
  await supabase.from("chat_messages").update({is_read:true}).eq("conversation_id",conversationId).neq("sender_id",user.id).eq("is_read",false);
 };
 try{
  let result=await supabase.from("chat_conversations").select("id").eq("buyer_id",user.id).eq("seller_id",sellerId).eq("product_id",product.id).maybeSingle();
  if(result.error)throw result.error;
  if(result.data)conversationId=result.data.id;
  else{
   result=await supabase.from("chat_conversations").insert({buyer_id:user.id,seller_id:sellerId,product_id:product.id}).select("id").single();
   if(result.error)throw result.error;conversationId=result.data.id;
  }
  await refresh();
  overlay.querySelector("#z-buyer-chat-form")?.addEventListener("submit",async event=>{
   event.preventDefault();const form=event.currentTarget,message=String(new FormData(form).get("message")||"").trim(),button=form.querySelector("button[type=submit]");
   if(!message||!conversationId||button.disabled)return;button.disabled=true;
   try{const sent=await supabase.from("chat_messages").insert({conversation_id:conversationId,sender_id:user.id,message});if(sent.error)throw sent.error;form.reset();await refresh();}
   catch(error){alert(error.message|| (language()==="sw"?"Ujumbe haukutumwa.":"Message could not be sent."));}
   finally{button.disabled=false;}
  });
 }catch(error){console.error("ZUNE buyer-seller chat:",error);history.textContent=error.message||(language()==="sw"?"Imeshindikana kufungua mazungumzo.":"Unable to open this conversation.");}
}

// --------------------------------------------
// 12. SAVE PRODUCT
// --------------------------------------------

async function toggleSaved(productId) {
  const id = String(productId);
  const userId = homeState.user?.id;
  const exists = homeState.saved.map(String).includes(id);
  if (exists) homeState.saved = homeState.saved.filter(savedId => String(savedId) !== id);
  else homeState.saved.push(id);

  const savedKey = userStorageKey("zune_saved_products");
  if (savedKey) localStorage.setItem(savedKey, JSON.stringify(homeState.saved));
  updateProductArea();

  if (!userId) return;
  try {
    if (exists) {
      const result = await supabase.from("wishlists").delete().eq("user_id", userId).eq("product_id", id);
      if (result.error) throw result.error;
    } else {
      const result = await supabase.from("wishlists").insert({ user_id: userId, product_id: id });
      if (result.error && result.error.code !== "23505") throw result.error;
    }
  } catch (error) {
    console.warn("ZUNE wishlist cloud sync:", error.message);
  }
}

// --------------------------------------------
// 12. ADD TO CART
// --------------------------------------------

function addToCart(productId, productOverride = null, selectedVariant = null, requestedQuantity = 1) {
  const id = String(productId);
  const quantity = Math.max(1, Math.min(99, Math.floor(Number(requestedQuantity) || 1)));
  const product = productOverride && String(productOverride.id)===id ? productOverride : homeState.products.find(item => String(item.id) === id);
  if (!product) { alert(language()==="sw"?"Bidhaa haijapatikana. Jaribu tena.":"Product not found. Please try again."); return; }
  const variantId = selectedVariant?.id || null;
  const availableStock = selectedVariant ? Number(selectedVariant.stock_quantity) : Number(product.stock_quantity);
  if ((selectedVariant || product.stock_quantity != null) && (!Number.isFinite(availableStock) || availableStock < quantity)) { alert(language()==="sw"?"Idadi uliyochagua imezidi stock iliyopo.":"The requested quantity exceeds available stock."); return; }
  if (!selectedVariant && product.__zuneHasVariants) { alert(language()==="sw"?"Chagua aina ya bidhaa kwanza.":"Please select a product option first."); return; }
  const existing = homeState.cart.find(item => String(item.productId)===id && String(item.variantId||"")===String(variantId||""));
  const nextQuantity = Math.min(99, Math.max(1, Number(existing?.quantity||0) + quantity));
  if ((selectedVariant || product.stock_quantity != null) && nextQuantity > availableStock) { alert(language()==="sw"?"Idadi ya jumla kwenye kikapu imezidi stock iliyopo.":"Your cart quantity would exceed available stock."); return; }
  if (existing) existing.quantity=nextQuantity;
  else homeState.cart.push({productId:id,variantId,quantity});
  saveCart();
  alert(tx("added"));
}

// --------------------------------------------
// 13. CHANGE CART QUANTITY
// --------------------------------------------

function homeCartItemKey(item){return String(item.productId)+"::"+String(item.variantId||"");}
function changeCartQuantity(cartKey, change) {
  const key = String(cartKey);
  const item = homeState.cart.find(cartItem => homeCartItemKey(cartItem) === key);
  if (!item) return;
  item.quantity = Number(item.quantity || 1) + change;
  if (item.quantity <= 0) homeState.cart = homeState.cart.filter(cartItem => homeCartItemKey(cartItem) !== key);
  saveCart();
}

// --------------------------------------------
// 14. REMOVE CART ITEM
// --------------------------------------------

function removeCartItem(cartKey) {
  const key=String(cartKey);
  homeState.cart=homeState.cart.filter(item=>homeCartItemKey(item)!==key);
  saveCart();
}

// --------------------------------------------
// 15. UPDATE PRODUCT AREA
// --------------------------------------------

async function startBuyNowFromCard(product){
  if(!homeState.user?.id){
    alert(language()==="sw"?"Tafadhali ingia kwenye Akaunti kabla ya kununua.":"Please sign in before purchasing.");
    return;
  }
  if(!product?.id){
    alert(language()==="sw"?"Bidhaa haijapatikana kwa sasa. Tafadhali jaribu tena.":"This product is currently unavailable. Please try again.");
    return;
  }
  if(product.stock_quantity!=null&&Number(product.stock_quantity)<=0){
    alert(language()==="sw"?"Bidhaa hii imeisha stock.":"This product is out of stock.");
    return;
  }
  const {data:variants,error}=await supabase.from("product_variants")
    .select("id,label,sku,attributes,price,stock_quantity")
    .eq("product_id",product.id).eq("is_active",true).order("sort_order",{ascending:true});
  if(error){
    console.error("ZUNE buy-now variant lookup:",error);
    alert(language()==="sw"?"Imeshindikana kuthibitisha chaguo na stock ya bidhaa. Tafadhali jaribu tena.":"Could not verify product options and stock. Please try again.");
    return;
  }
  if((variants||[]).length){
    product.__zuneHasVariants=true;
    openProductDetails(product);
    return;
  }
  sessionStorage.setItem("zune_buy_now:"+homeState.user.id,JSON.stringify({
    productId:String(product.id),variantId:null,quantity:1,createdAt:Date.now()
  }));
  window.location.assign("./checkout.html?mode=buy-now");
}

function bindProductCards(root){
  if(!root)return;
  const findCardProduct=id=>homeState.products.find(item=>String(item.id)===String(id))||homeState.rankingPool.find(item=>String(item.id)===String(id))||homeState.sponsoredProducts.find(item=>String(item.product?.id)===String(id))?.product||null;
  root.querySelectorAll("[data-save-product]").forEach(button=>button.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();toggleSaved(button.dataset.saveProduct);}));
  root.querySelectorAll("[data-open-store]").forEach(button=>button.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();const id=button.dataset.openStore;const p=homeState.products.find(x=>String(x.vendor_id)===String(id))||homeState.rankingPool.find(x=>String(x.vendor_id)===String(id))||homeState.sponsoredProducts.find(x=>String(x.product.vendor_id)===String(id))?.product;openStoreDetails(id,p||null);}));
  root.querySelectorAll("[data-open-product]").forEach(card=>{
    const open=()=>{const product=findCardProduct(card.dataset.openProduct);if(product)openProductDetails(product);};
    let lastTapAt=0;
    card.addEventListener("click",event=>{
      if(event.target.closest("[data-save-product],[data-open-store],[data-zpc-action],.zpc-reference-buy,.zpc-card-thumb,.zpc-more"))return;
      const now=Date.now();
      if(now-lastTapAt<=380){lastTapAt=0;card.classList.remove("is-tap-armed");open();}
      else{
        lastTapAt=now;
        card.classList.add("is-tap-armed");
        window.setTimeout(()=>{if(Date.now()-lastTapAt>=360)card.classList.remove("is-tap-armed");},400);
      }
    });
    card.addEventListener("keydown",event=>{if(event.target!==card)return;if(event.key==="Enter"||event.key===" "){event.preventDefault();open();}});
  });
}
function renderProductCards(products,gridClass="z-product-grid"){
 return products.length ? '<div class="'+gridClass+'">'+products.map(productCard).join("")+"</div>" : '<div class="z-empty-state"><strong>'+tx("empty")+"</strong></div>";
}
function readRankingIds(key){
  try{
    const value=JSON.parse(localStorage.getItem(key)||"[]");
    return Array.isArray(value)?value.map(String):[];
  }catch(_){return [];}
}
function rankingSignals(products){
  if(homeState.privacyPreferences?.personalized!==true){
    return {savedIds:new Set(),cartIds:new Set(),recentIds:[],categoryWeights:new Map(),brandWeights:new Map(),storeWeights:new Map()};
  }
  const byId=new Map(products.map(p=>[String(p.id),p]));
  const savedIds=new Set((homeState.saved||[]).map(String));
  const cartIds=new Set((homeState.cart||[]).map(x=>String(x.productId||x.product_id||x.id)));
  const recentIds=readRankingIds(recentlyViewedStorageKey()).slice(0,12);
  const categoryWeights=new Map(),brandWeights=new Map(),storeWeights=new Map();
  const addWeight=(map,key,weight)=>{
    const value=String(key||"").trim().toLowerCase();
    if(value)map.set(value,(map.get(value)||0)+weight);
  };
  recentIds.forEach(id=>{
    const p=byId.get(id);if(!p)return;
    addWeight(categoryWeights,p.category,3);
    addWeight(brandWeights,p.brand,2);
    addWeight(storeWeights,p.vendor_id,1.5);
  });
  savedIds.forEach(id=>{
    const p=byId.get(id);if(!p)return;
    addWeight(categoryWeights,p.category,2.5);
    addWeight(brandWeights,p.brand,1.8);
    addWeight(storeWeights,p.vendor_id,1.2);
  });
  cartIds.forEach(id=>{
    const p=byId.get(id);if(!p)return;
    addWeight(categoryWeights,p.category,3.5);
    addWeight(brandWeights,p.brand,2.4);
    addWeight(storeWeights,p.vendor_id,1.5);
  });
  return {savedIds,cartIds,recentIds,categoryWeights,brandWeights,storeWeights};
}
function rankingMetrics(product,signals){
  const number=(...keys)=>{
    for(const key of keys){const n=Number(product?.[key]);if(Number.isFinite(n)&&n>0)return n;}
    return 0;
  };
  const sales=number("sold_count","sales_count","total_sold","units_sold");
  const views=number("view_count","views_count","total_views","click_count");
  const carts=number("cart_add_count","add_to_cart_count","cart_count");
  const rating=number("average_rating","rating_average","rating");
  const reviews=number("review_count","reviews_count");
  const stock=product.stock_quantity==null?null:Number(product.stock_quantity);
  const images=Array.isArray(product.image_urls)?product.image_urls.length:(product.image_url?1:0);
  const description=String(product.description||"").trim().length;
  const created=product.created_at?new Date(product.created_at).getTime():0;
  const ageDays=created>0?Math.max(0,(Date.now()-created)/86400000):365;
  const recency=Math.exp(-ageDays/35);
  const storeVerified=product.__zuneStore?.verification_status==="verified";
  const quality=(Math.min(images,5)*0.35)+(Math.min(description,500)/500*0.8)+(rating>0?(rating/5)*1.7:0.35)+(reviews>0?Math.min(Math.log1p(reviews)/4,1):0.15)+(storeVerified?1.1:0)+(stock===null||stock>0?0.45:0);
  const popularity=Math.log1p(sales)*1.8+Math.log1p(views)*0.45+Math.log1p(carts)*0.9+(rating/5)*1.2+Math.log1p(reviews)*0.35;
  const key=value=>String(value||"").trim().toLowerCase();
  const preference=(signals.categoryWeights.get(key(product.category))||0)*1.5+
    (signals.brandWeights.get(key(product.brand))||0)*1.15+
    (signals.storeWeights.get(key(product.vendor_id))||0)*0.8;
  const alreadySaved=signals.savedIds.has(String(product.id));
  const alreadyInCart=signals.cartIds.has(String(product.id));
  const alreadyViewed=signals.recentIds.includes(String(product.id));
  const personalization=preference-(alreadySaved?1.2:0)-(alreadyInCart?0.7:0)+(alreadyViewed?0.15:0);
  return {quality,popularity,recency,personalization,available:stock===null||stock>0};
}
function diversifyProducts(products,limit,maxPerStore=2){
  const chosen=[],deferred=[],counts=new Map();
  for(const product of products){
    const store=String(product.vendor_id||product.id);
    if((counts.get(store)||0)<maxPerStore&&chosen.length<limit){
      chosen.push(product);counts.set(store,(counts.get(store)||0)+1);
    }else deferred.push(product);
  }
  for(const product of deferred){if(chosen.length>=limit)break;chosen.push(product);}
  return chosen;
}
function rankHomeProducts(products,mode="recommended"){
  const candidates=(products||[]).filter(p=>p&&p.id&&
    (p.stock_quantity==null||Number(p.stock_quantity)>0));
  const signals=rankingSignals(candidates);
  const scored=candidates.map(product=>{
    const m=rankingMetrics(product,signals);
    const score=mode==="trending"
      ?m.popularity*1.8+m.quality*0.9+m.recency*0.35
      :m.personalization*1.7+m.quality*1.15+m.popularity*0.65+m.recency*0.55;
    return {product,score};
  }).sort((a,b)=>b.score-a.score);
  return diversifyProducts(scored.map(x=>x.product),mode==="feed"?scored.length:8,2);
}
function updateProductArea() {
  const source=[...homeState.products];
  const rankingSource=homeState.rankingPool.length?[...homeState.rankingPool]:source;
  const renderInto=(id,products,emptyText=tx("empty"))=>{
    const host=document.getElementById(id);
    if(!host)return;
    host.innerHTML=products.length?renderProductCards(products):'<div class="z-empty-state">'+emptyText+'</div>';
    bindProductCards(host);
  };
  renderInto("z-product-area",rankHomeProducts(source,"feed"));
  renderInto("z-smart-recommended-products",rankHomeProducts(rankingSource,"recommended"));
  const deals=source.filter(p=>{
    const price=Number(p.price||0),old=Number(p.compare_at_price||p.original_price||0),pct=Number(p.discount_percent||0);
    return price>0&&(pct>0||old>price)&&(p.stock_quantity==null||Number(p.stock_quantity)>0);
  }).sort((a,b)=>{
    const discount=p=>{const price=Number(p.price||0),old=Number(p.compare_at_price||p.original_price||0),pct=Number(p.discount_percent||0);return pct>0?pct:(old>price?(1-price/old)*100:0);};
    return discount(b)-discount(a);
  }).slice(0,8);
  renderInto("z-flash-deals-products",deals,language()==="sw"?"Hakuna Flash Deals kwa sasa. Rudi tena kuona ofa mpya.":"No active Flash Deals right now. Check back for new offers.");
  const newest=source.filter(p=>p.stock_quantity==null||Number(p.stock_quantity)>0)
    .sort((a,b)=>new Date(b.created_at||0).getTime()-new Date(a.created_at||0).getTime()).slice(0,8);
  renderInto("z-new-arrivals",newest);
  const best=rankingSource.filter(p=>Number(p.sold_count??p.sales_count??p.total_sold??p.orders_count??0)>0)
    .sort((a,b)=>Number(b.sold_count??b.sales_count??b.total_sold??b.orders_count??0)-Number(a.sold_count??a.sales_count??a.total_sold??a.orders_count??0)).slice(0,8);
  renderInto("z-best-sellers-products",best.length?best:rankHomeProducts(rankingSource,"trending"));
  renderInto("z-popular-products",rankHomeProducts(rankingSource,"trending"));
  renderInto("z-trending-products",rankHomeProducts(rankingSource,"trending"));
  const rated=rankingSource.filter(p=>Number(p.average_rating??p.rating??p.review_average??0)>0)
    .sort((a,b)=>Number(b.average_rating??b.rating??b.review_average??0)-Number(a.average_rating??a.rating??a.review_average??0)).slice(0,8);
  renderInto("z-top-rated-products",rated,language()==="sw"?"Bidhaa zenye tathmini zitajitokeza hapa.":"Rated products will appear here when reviews are available.");
  document.querySelectorAll(".z-home-content #z-product-area,.z-home-content #z-smart-recommended-products,.z-home-content #z-new-arrivals,.z-home-content #z-trending-products,.z-home-content #z-best-sellers-products,.z-home-content #z-top-rated-products").forEach(bindProductCards);
}
// --------------------------------------------
// 16. LOADING STATUS AND RETRY
// --------------------------------------------

function updateLoadStatus() {
  const status = document.getElementById("z-load-status");

  if (!status) return;

  if (homeState.loading) {
    status.innerHTML = `
      <span>${tx("loading")}</span>
    `;
    return;
  }

  if (homeState.loadError) {
    status.innerHTML = `
      <span>${tx("loadError")}</span>
      <br>
      <button
        type="button"
        class="z-primary-button"
        id="z-retry-products"
        style="max-width:160px;margin:12px auto"
      >
        ${tx("retry")}
      </button>
    `;

    document
      .getElementById("z-retry-products")
      ?.addEventListener("click", () => {
        loadProducts(homeState.products.length === 0);
      });

    return;
  }

  if (!homeState.hasMore && homeState.products.length) {
    status.textContent = tx("end");
  } else {
    status.textContent = "";
  }
}

// --------------------------------------------
// MWISHO WA SEHEMU YA 2/4
// SEHEMU YA 3/4 ITAENDELEA HAPA CHINI
// --------------------------------------------
// ============================================
// ZUNE MARKETPLACE 2.0
// HOME.JS — SEHEMU YA 3/4
// ============================================


const ZUNE_HOME_SLIDES = [
 {k:"ZUNE MARKETPLACE",sw:"Karibu sokoni kwetu",en:"Welcome to our marketplace",sd:"Gundua bidhaa mbalimbali kutoka kwa wauzaji.",ed:"Discover products from different sellers.",sc:"Gundua bidhaa",ec:"Explore products",a:"explore",img:"https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1400&q=85"},
 {k:"FURSA YA BIASHARA",sw:"Fungua duka lako ZUNE",en:"Open your store on ZUNE",sd:"Fikisha bidhaa zako kwa wateja wengi zaidi.",ed:"Bring your products to more customers.",sc:"Jiunge kama Seller",ec:"Become a Seller",a:"account",img:"https://images.unsplash.com/photo-1556740738-b6a63e27c4df?auto=format&fit=crop&w=1400&q=85"},
 {k:"MAKUNDI MBALIMBALI",sw:"Kila unachohitaji sehemu moja",en:"Everything in one place",sd:"Tembelea makundi na upate unachotafuta.",ed:"Browse categories and find what you need.",sc:"Angalia makundi",ec:"Browse categories",a:"categories",img:"https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1400&q=85"},
 {k:"UNUNUZI RAHISI",sw:"Pata bidhaa unazozipenda",en:"Find products you love",sd:"Tafuta na ugundue bidhaa sokoni.",ed:"Search and discover marketplace products.",sc:"Tafuta bidhaa",ec:"Find products",a:"search",img:"https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1400&q=85"},
 {k:"THAMANI BORA",sw:"Chagua kwa uhakika",en:"Shop with confidence",sd:"Linganisha bidhaa na uchague inayokufaa.",ed:"Compare products and choose what suits you.",sc:"Anza kuchunguza",ec:"Start exploring",a:"explore",img:"https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=1400&q=85"},
 {k:"BIDHAA MPYA",sw:"Gundua bidhaa mpya",en:"Discover new arrivals",sd:"Angalia bidhaa mpya zinazoongezwa sokoni.",ed:"See the latest products added to ZUNE.",sc:"Tazama bidhaa",ec:"See products",a:"products",img:"https://images.unsplash.com/photo-1607082349566-187342175e2f?auto=format&fit=crop&w=1400&q=85"},
 {k:"JENGA BIASHARA",sw:"Panua biashara yako mtandaoni",en:"Grow your business online",sd:"Anza safari yako ya kuuza na ZUNE.",ed:"Start your selling journey with ZUNE.",sc:"Fungua akaunti",ec:"Get started",a:"account",img:"https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=1400&q=85"},
 {k:"GUNDUA ZAIDI",sw:"Kuna mengi ya kugundua",en:"There is more to discover",sd:"Vinjari bidhaa kutoka makundi tofauti.",ed:"Explore products across different categories.",sc:"Gundua sasa",ec:"Discover now",a:"explore",img:"https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=85"},
 {k:"ZUNE KWA WOTE",sw:"Nunua na uza kwa urahisi",en:"Buy and sell with ease",sd:"Soko linalowaunganisha wanunuzi na wauzaji.",ed:"A marketplace connecting buyers and sellers.",sc:"Tembelea soko",ec:"Visit marketplace",a:"products",img:"https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=1400&q=85"},
 {k:"ZUNE DELIVERY · FURSA KWA MADEREVA",sw:"Jiunge na timu ya madereva wa ZUNE",en:"Ride with ZUNE Delivery",sd:"Tafuta nafasi ya udereva, sajili taarifa zako na wasilisha nyaraka zako ili zikaguliwe. Anza safari yako ya kufanya delivery na ZUNE.",ed:"Apply to become a ZUNE driver, submit your details and documents for review. Start your delivery journey with ZUNE.",sc:"Ingia kama dereva",ec:"Driver sign in",a:"delivery",img:"https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1400&q=85"},
 {k:"ZUNE STATUS",sw:"Onyesha kinachoendelea dukani kwa Status",en:"Bring your store to life with Status",sd:"Weka picha au video za bidhaa na taarifa mpya. Wateja wataziona kwenye ukurasa wa maduka maarufu; Status huisha baada ya muda.",ed:"Post product photos, short videos and store updates. Customers can view them from Featured Stores; each Status expires automatically.",sc:"Fungua Seller Dashboard",ec:"Open Seller Dashboard",a:"seller",img:"https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1400&q=85"},
,
 {k:"FASHION & STYLE",sw:"Mtindo unaokufaa unakusubiri",en:"Find your style",sd:"Gundua mavazi, viatu na accessories kutoka maduka mbalimbali.",ed:"Explore clothing, shoes and accessories from different stores.",sc:"Gundua fashion",ec:"Explore fashion",a:"categories",img:"https://images.unsplash.com/photo-1490114538077-0a7f8cb49891?auto=format&fit=crop&w=1600&q=85"},
 {k:"HOME & LIVING",sw:"Boresha nyumba yako",en:"Make your space feel like home",sd:"Pata samani na mapambo yanayokufaa.",ed:"Discover furniture and home essentials.",sc:"Angalia bidhaa",ec:"Explore products",a:"products",img:"https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=85"},
 {k:"BEAUTY & CARE",sw:"Jitunze kwa namna unayoipenda",en:"Your beauty, your way",sd:"Gundua bidhaa za urembo na kujitunza.",ed:"Discover beauty and personal care products.",sc:"Gundua bidhaa",ec:"Explore products",a:"products",img:"https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1600&q=85"},
 {k:"KIDS & FAMILY",sw:"Mahitaji ya familia sehemu moja",en:"For every member of the family",sd:"Gundua bidhaa za watoto na familia.",ed:"Find products for kids and the whole family.",sc:"Angalia bidhaa",ec:"Explore products",a:"categories",img:"https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=1600&q=85"},
 {k:"SPORTS & FITNESS",sw:"Anza safari yako ya afya na fitness",en:"Move more. Feel stronger.",sd:"Pata vifaa vya michezo na mazoezi.",ed:"Explore sports and fitness essentials.",sc:"Gundua sasa",ec:"Explore now",a:"categories",img:"https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1600&q=85"},
 {k:"FOOD & GROCERY",sw:"Mahitaji ya kila siku karibu nawe",en:"Everyday essentials, made easy",sd:"Gundua vyakula na bidhaa za matumizi ya kila siku.",ed:"Discover food and everyday essentials.",sc:"Angalia makundi",ec:"Browse categories",a:"categories",img:"https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1600&q=85"},
 {k:"TRENDING PRODUCTS",sw:"Bidhaa zinazovuma sokoni",en:"What's trending right now",sd:"Angalia bidhaa zinazovutia wanunuzi.",ed:"Explore products catching shoppers' attention.",sc:"Tazama bidhaa",ec:"See products",a:"products",img:"https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1600&q=85"},
 {k:"GIFT IDEAS",sw:"Zawadi yenye maana kwa kila tukio",en:"Make every moment special",sd:"Gundua mawazo ya zawadi kwa watu unaowajali.",ed:"Find thoughtful gift ideas for people you care about.",sc:"Gundua zawadi",ec:"Explore gift ideas",a:"explore",img:"https://images.unsplash.com/photo-1512909006721-3d6018887383?auto=format&fit=crop&w=1600&q=85"},
 {k:"DISCOVER ZUNE",sw:"Kuna mengi zaidi ya kugundua!",en:"There is more to discover!",sd:"Tembelea ZUNE na ugundue bidhaa, maduka na fursa mbalimbali.",ed:"Explore products, stores and opportunities across ZUNE.",sc:"Anza sasa",ec:"Start exploring",a:"explore",img:"https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=1600&q=85"}
];
// Ignore malformed/empty entries so a missing slide cannot break Marketplace startup.
const ZUNE_VALID_HOME_SLIDES = ZUNE_HOME_SLIDES.filter(slide =>
 slide && typeof slide.img === "string" && slide.img.trim() &&
 typeof slide.sw === "string" && typeof slide.en === "string"
);
let ZUNE_ACTIVE_HOME_SLIDES = ZUNE_VALID_HOME_SLIDES;
async function loadPublishedHomeSlides(){
 try{
  const slideRows=[];let offset=0;const batchSize=500;
  while(true){
   const page=await supabase.from("zune_home_slides").select("id,media_type,media_path,poster_path,kicker_sw,kicker_en,title_sw,title_en,description_sw,description_en,cta_primary_label_sw,cta_primary_label_en,cta_primary_action,sort_order,duration_seconds,starts_at,ends_at,created_at").eq("status","published").or("starts_at.is.null,starts_at.lte."+new Date().toISOString()).or("ends_at.is.null,ends_at.gt."+new Date().toISOString()).order("sort_order",{ascending:true}).order("created_at",{ascending:false}).range(offset,offset+batchSize-1);
   if(page.error)throw page.error;
   const chunk=page.data||[];slideRows.push(...chunk);offset+=chunk.length;
   if(chunk.length<batchSize)break;
  }
  ZUNE_ACTIVE_HOME_SLIDES=slideRows.map(row=>({k:row.kicker_sw||row.kicker_en||"ZUNE",sw:row.title_sw||"",en:row.title_en||"",sd:row.description_sw||"",ed:row.description_en||"",sc:row.cta_primary_label_sw||"Gundua sasa",ec:row.cta_primary_label_en||"Explore now",a:({marketplace:"products",seller:"seller_dashboard",delivery:"delivery_portal"}[row.cta_primary_action]||row.cta_primary_action||"products"),img:((row.media_path||"").startsWith("https://")||(row.media_path||"").startsWith("http://")?row.media_path:supabase.storage.from("zune-home-slides").getPublicUrl(row.media_path).data.publicUrl),mediaType:row.media_type||"image",poster:row.poster_path?(row.poster_path.startsWith("https://")||row.poster_path.startsWith("http://")?row.poster_path:supabase.storage.from("zune-home-slides").getPublicUrl(row.poster_path).data.publicUrl):"",duration:row.media_type==="video"?60:(Number(row.duration_seconds)||5)}));
  homeState.carouselIndex=0;
  const old=document.getElementById("z-home-carousel");
  if(old){const holder=document.createElement("div");holder.innerHTML=renderHomeCarousel();old.replaceWith(holder.firstElementChild);bindCarouselEvents();startCarouselAutoplay();}
 }catch(error){console.warn("ZUNE Admin Slides not available; using built-in slides:",error.message);}
}
function renderHomeCarousel(){
 const slides=ZUNE_ACTIVE_HOME_SLIDES;
 if(!slides.length)return '<section class="z-home-carousel z-home-carousel-compact" id="z-home-carousel" aria-label="ZUNE promotions"></section>';
 const count=slides.length;
 const index=((Number(homeState.carouselIndex)||0)%count+count)%count;
 homeState.carouselIndex=index;
 const sw=language()==="sw";
 const visible=[-1,0,1].map(offset=>({slide:slides[(index+offset+count)%count],slideIndex:(index+offset+count)%count,active:offset===0}));
 const panels=visible.map(({slide,slideIndex,active})=>{
  const media=slide.mediaType==="video"
   ? (active?'<video class="z-slide-video" autoplay muted loop playsinline preload="metadata" poster="'+safe(slide.poster||"")+'"><source src="'+safe(slide.img)+'"></video>':'<img class="z-slide-image" src="'+safe(slide.poster||slide.img)+'" alt="" loading="lazy">')
   : '<img class="z-slide-image" src="'+safe(slide.img)+'" alt="'+safe(active?(sw?slide.sw:slide.en):"")+'" loading="'+(active&&index===0?"eager":"lazy")+'" fetchpriority="'+(active&&index===0?"high":"auto")+'">';
  if(!active)return '<button type="button" class="z-slide-panel z-slide-preview" data-slide-id="'+slideIndex+'" data-slide-preview="'+slideIndex+'" aria-label="'+(sw?"Fungua tangazo: ":"Open promotion: ")+safe(sw?slide.sw:slide.en)+'">'+media+'<span class="z-slide-preview-shade"></span></button>';
  return '<article class="z-slide-panel z-slide-active" data-slide-id="'+slideIndex+'">'+media+
   (slide.mediaType==="video"?'<div class="z-slide-audio-controls"><button type="button" class="z-slide-audio" data-slide-audio aria-label="Washa sauti" title="Washa sauti">🔇</button><input class="z-slide-volume" data-slide-volume type="range" min="0" max="1" step="0.05" value="1" aria-label="Kiwango cha sauti" title="Kiwango cha sauti"></div>':"")+
   '<div class="z-slide-copy"><span class="z-slide-kicker">'+safe(slide.k||"ZUNE")+'</span><h2>'+safe(sw?slide.sw:slide.en)+'</h2><p>'+safe(sw?slide.sd:slide.ed)+'</p><button type="button" class="z-slide-cta" data-slide-action="'+safe(slide.a||"products")+'">'+safe(sw?slide.sc:slide.ec)+' →</button></div>'+
   '<div class="z-slide-controls"><div class="z-slide-dots">'+slides.slice(0,Math.min(count,7)).map((item,dotIndex)=>'<button type="button" class="z-slide-dot '+(dotIndex===index?"active":"")+'" data-slide-index="'+dotIndex+'" aria-label="Slide '+(dotIndex+1)+' of '+count+'" aria-current="'+(dotIndex===index?"true":"false")+'"></button>').join("")+'</div><div class="z-slide-arrows"><button type="button" class="z-slide-arrow" data-slide-prev aria-label="Previous slide">‹</button><button type="button" class="z-slide-arrow" data-slide-next aria-label="Next slide">›</button></div></div></article>';
 }).join("");
 return '<section class="z-home-carousel z-home-carousel-compact" id="z-home-carousel" aria-label="ZUNE promotions" aria-roledescription="carousel"><div class="z-slide-panels">'+panels+'</div></section>';
}
let homeCarouselTransitioning=false;
function updateHomeSlide(nextIndex,direction,resetAutoplay=false){
 const count=ZUNE_ACTIVE_HOME_SLIDES.length;if(!count||homeCarouselTransitioning)return;
 const old=document.getElementById("z-home-carousel");if(!old)return;
 const next=((Number(nextIndex)||0)%count+count)%count;
 if(next===homeState.carouselIndex)return;
 homeCarouselTransitioning=true;
 homeState.carouselDirection=direction||"next";
 const previousRects=new Map();
 old.querySelectorAll("[data-slide-id]").forEach(panel=>{
  const id=panel.dataset.slideId;
  if(!previousRects.has(id))previousRects.set(id,panel.getBoundingClientRect());
 });
 homeState.carouselIndex=next;
 const holder=document.createElement("div");holder.innerHTML=renderHomeCarousel();
 const fresh=holder.firstElementChild;
 if(fresh){
  old.replaceWith(fresh);
  const duration=760;
  const reduceMotion=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  fresh.querySelectorAll("[data-slide-id]").forEach(panel=>{
   const before=previousRects.get(panel.dataset.slideId);
   const after=panel.getBoundingClientRect();
   if(!reduceMotion&&before&&after.width&&after.height&&typeof panel.animate==="function"){
    const dx=before.left-after.left,dy=before.top-after.top;
    const sx=before.width/after.width,sy=before.height/after.height;
    panel.animate([
     {translate:dx+"px "+dy+"px",scale:sx+" "+sy,opacity:.92},
     {translate:"0px 0px",scale:"1 1",opacity:1}
    ],{duration,easing:"cubic-bezier(.22,.75,.18,1)",fill:"both"});
   }else if(!reduceMotion&&typeof panel.animate==="function"){
    panel.animate([{opacity:.2,scale:"0.94 1"},{opacity:1,scale:"1 1"}],{duration:520,easing:"cubic-bezier(.16,1,.3,1)"});
   }
  });
  bindCarouselEvents();
 }
 window.setTimeout(()=>{
  homeCarouselTransitioning=false;
  if(resetAutoplay)startCarouselAutoplay();
 },800);
}
function moveHomeSlide(step){
 const count=ZUNE_ACTIVE_HOME_SLIDES.length;if(!count)return;
 const next=((Number(homeState.carouselIndex)||0)+step+count)%count;
 updateHomeSlide(next,step<0?"prev":"next",false);
}
function bindCarouselEvents(){
 const el=document.getElementById("z-home-carousel");if(!el)return;
 el.querySelector("[data-slide-prev]")?.addEventListener("click",()=>{moveHomeSlide(-1);startCarouselAutoplay();});
 el.querySelector("[data-slide-next]")?.addEventListener("click",()=>{moveHomeSlide(1);startCarouselAutoplay();});
 el.querySelectorAll("[data-slide-index]").forEach(dot=>dot.addEventListener("click",()=>{
  const next=Number(dot.dataset.slideIndex)||0;
  updateHomeSlide(next,next<homeState.carouselIndex?"prev":"next",true);
 }));
 el.querySelectorAll("[data-slide-preview]").forEach(preview=>preview.addEventListener("click",()=>{
  const next=Number(preview.dataset.slidePreview)||0;
  updateHomeSlide(next,next<homeState.carouselIndex?"prev":"next",true);
 }));
 const video=el.querySelector(".z-slide-active .z-slide-video");
 const audioButton=el.querySelector("[data-slide-audio]");
 const volumeSlider=el.querySelector("[data-slide-volume]");
 const syncAudioUi=()=>{
  if(!video||!audioButton)return;
  audioButton.textContent=video.muted||video.volume===0?"🔇":"🔊";
  const enabled=!(video.muted||video.volume===0);
  audioButton.setAttribute("aria-label",enabled?"Zima sauti":"Washa sauti");
  audioButton.setAttribute("title",enabled?"Zima sauti":"Washa sauti");
  if(volumeSlider)volumeSlider.value=String(video.muted?0:video.volume);
 };
 audioButton?.addEventListener("click",()=>{
  if(!video)return;
  video.muted=!(video.muted||video.volume===0);
  if(!video.muted){video.volume=Math.max(.1,Number(volumeSlider?.value)||1);const playback=video.play();if(playback?.catch)playback.catch(error=>console.warn("ZUNE slide audio playback:",error));}
  syncAudioUi();
 });
 volumeSlider?.addEventListener("input",()=>{
  if(!video)return;
  video.volume=Math.max(0,Math.min(1,Number(volumeSlider.value)));
  video.muted=video.volume===0;
  if(!video.muted){const playback=video.play();if(playback?.catch)playback.catch(error=>console.warn("ZUNE slide volume playback:",error));}
  syncAudioUi();
 });
 syncAudioUi();
 el.querySelector("[data-slide-action]")?.addEventListener("click",()=>{
  const a=el.querySelector("[data-slide-action]").dataset.slideAction;
  if(a==="none")return;
  if(a==="delivery_portal")window.location.assign("https://mrnehemiah.github.io/Zune-delivery-/login.html");
  else if(a==="seller_dashboard")window.location.assign("https://mrnehemiah.github.io/zuneacts/");
  else if(a==="account")renderMarketplacePage("me");
  else if(a==="orders")window.location.assign("./tracking.html");
  else if(a==="cart")renderMarketplacePage("cart");
  else if(a==="categories")renderMarketplacePage("explore");
  else if(a==="stores")document.getElementById("z-featured-stores")?.scrollIntoView({behavior:"smooth",block:"start"});
  else if(a==="flash_deals")document.getElementById("z-flash-deals-section")?.scrollIntoView({behavior:"smooth",block:"start"});
  else if(a==="search")document.getElementById("z-home-search")?.focus();
  else document.getElementById("z-product-area")?.scrollIntoView({behavior:"smooth",block:"start"});
 });
 let x=0;
 el.addEventListener("touchstart",e=>{x=e.changedTouches[0]?.clientX||0;},{passive:true});
 el.addEventListener("touchend",e=>{const d=(e.changedTouches[0]?.clientX||0)-x;if(Math.abs(d)>45){moveHomeSlide(d<0?1:-1);startCarouselAutoplay();}},{passive:true});
 el.addEventListener("mouseenter",()=>{if(homeState.carouselTimer){clearTimeout(homeState.carouselTimer);homeState.carouselTimer=null;}});
 el.addEventListener("mouseleave",()=>{if(homeState.activeTab==="home")startCarouselAutoplay();});
}
function startCarouselAutoplay(){
 if(homeState.carouselTimer)clearTimeout(homeState.carouselTimer);
 if(!ZUNE_ACTIVE_HOME_SLIDES.length)return;
 const slide=ZUNE_ACTIVE_HOME_SLIDES[homeState.carouselIndex]||{};
 const delay=(slide.mediaType==="video"?60:Math.max(3,Math.min(30,Number(slide.duration)||5)))*1000;
 homeState.carouselTimer=setTimeout(()=>{moveHomeSlide(1);startCarouselAutoplay();},delay);
}


async function loadLiveStoreStatuses(force=false){
 if(!force&&Date.now()-homeState.statusesLoadedAt<45000)return;
 homeState.statusesLoadedAt=Date.now();
 try{
  const {data,error}=await supabase.from("zune_store_statuses").select("id,store_id,owner_id,media_url,media_type,caption,target_product_id,created_at,expires_at").eq("is_active",true).gt("expires_at",new Date().toISOString()).order("created_at",{ascending:true}).limit(200);
  if(error)throw error;
  const grouped={};(data||[]).forEach(st=>{(grouped[String(st.owner_id)]??=[]).push(st);});
  homeState.statusByStore=grouped;
  const holder=document.getElementById("z-featured-stores");if(holder)holder.innerHTML=renderFeaturedStores();
 }catch(error){console.warn("ZUNE live statuses unavailable:",error.message);}
}
function hasSeenStoreStatuses(ownerId){
 const seen=readStorage("zune_status_seen:"+String(ownerId),[]);
 const ids=(homeState.statusByStore[String(ownerId)]||[]).map(x=>x.id);
 return ids.length>0&&ids.every(id=>seen.includes(id));
}

async function bindStatusEngagement(root,st,store){
 const card=(root.matches?.(".z-status-card")?root:root.querySelector(".z-status-card"));if(!card)return;
 const panel=document.createElement("section");panel.className="z-status-engagement";panel.setAttribute("aria-label","Status interactions");card.appendChild(panel);
 const currentUser=homeState.user?.id||null;
 const ownerId=String(st.owner_id);
 async function refresh(){
  const [likesResult,commentsResult]=await Promise.all([
   supabase.from("zune_status_likes").select("user_id").eq("status_id",st.id),
   supabase.from("zune_status_comments").select("id,user_id,comment,created_at").eq("status_id",st.id).order("created_at",{ascending:false}).limit(20)
  ]);
  if(likesResult.error)throw likesResult.error;
  if(commentsResult.error)throw commentsResult.error;
  const likes=likesResult.data||[],comments=commentsResult.data||[];
  const liked=!!currentUser&&likes.some(x=>String(x.user_id)===String(currentUser));
  const names={};
  const ids=[...new Set(comments.map(x=>x.user_id).filter(Boolean))];
  if(ids.length){const p=await supabase.from("profiles").select("id,full_name").in("id",ids);if(!p.error)(p.data||[]).forEach(x=>names[String(x.id)]=x.full_name||"Mtumiaji ZUNE");}
  panel.innerHTML='<div class="z-status-actions"><button type="button" class="z-status-action '+(liked?'liked':'')+'" data-status-like '+(!currentUser?'disabled':'')+'>'+(liked?'♥ Ume-like':'♡ Like')+' · '+likes.length+'</button><span class="z-status-hint">💬 '+comments.length+' maoni</span><button type="button" class="z-status-action" data-status-message '+(!currentUser||String(currentUser)===ownerId?'disabled':'')+'>✉ Tuma ujumbe</button></div><div class="z-status-comments">'+(comments.length?comments.map(x=>'<div class="z-status-comment"><strong>'+safe(names[String(x.user_id)]||"Mtumiaji ZUNE")+'</strong>'+safe(x.comment)+'</div>').join(""):'<span class="z-status-hint">Bado hakuna maoni. Anza mazungumzo.</span>')+'</div><form class="z-status-comment-form"><input name="comment" maxlength="1000" placeholder="'+(currentUser?'Andika maoni...':'Ingia ili kutoa maoni')+'" '+(!currentUser?'disabled':'')+' required><button type="submit" '+(!currentUser?'disabled':'')+'>Tuma</button></form><form class="z-status-message-form"><input name="message" maxlength="2000" placeholder="Andika ujumbe kwa duka..." required><button type="submit">Tuma</button></form>';
  panel.querySelector("[data-status-like]")?.addEventListener("click",async()=>{
   if(!currentUser)return;
   const button=panel.querySelector("[data-status-like]");button.disabled=true;
   try{
    if(liked){const r=await supabase.from("zune_status_likes").delete().eq("status_id",st.id).eq("user_id",currentUser);if(r.error)throw r.error;}
    else{const r=await supabase.from("zune_status_likes").insert({status_id:st.id,user_id:currentUser});if(r.error)throw r.error;}
    await refresh();
   }catch(e){console.error("Status like:",e);alert("Imeshindikana kuhifadhi Like. Jaribu tena.");button.disabled=false;}
  });
  panel.querySelector(".z-status-comment-form")?.addEventListener("submit",async e=>{
   e.preventDefault();if(!currentUser)return;
   const input=e.currentTarget.elements.comment,comment=input.value.trim();if(!comment)return;
   const button=e.currentTarget.querySelector("button");button.disabled=true;
   try{const r=await supabase.from("zune_status_comments").insert({status_id:st.id,user_id:currentUser,comment});if(r.error)throw r.error;await refresh();}
   catch(err){console.error("Status comment:",err);alert("Imeshindikana kutuma maoni. Jaribu tena.");button.disabled=false;}
  });
  panel.querySelector("[data-status-message]")?.addEventListener("click",()=>panel.querySelector(".z-status-message-form")?.classList.toggle("open"));
  panel.querySelector(".z-status-message-form")?.addEventListener("submit",async e=>{
   e.preventDefault();if(!currentUser||String(currentUser)===ownerId)return;
   const input=e.currentTarget.elements.message,message=input.value.trim();if(!message)return;
   const button=e.currentTarget.querySelector("button");button.disabled=true;
   try{
    const conv=await supabase.from("conversations").insert({created_by:currentUser}).select("id").single();if(conv.error)throw conv.error;
    const members=await supabase.from("conversation_participants").insert([{conversation_id:conv.data.id,user_id:currentUser},{conversation_id:conv.data.id,user_id:ownerId}]);if(members.error)throw members.error;
    const sent=await supabase.from("messages").insert({conversation_id:conv.data.id,sender_id:currentUser,content:message});if(sent.error)throw sent.error;
    input.value="";panel.querySelector(".z-status-message-form")?.classList.remove("open");
    alert("Ujumbe umetumwa kwa "+safe(store?.store_name||"duka")+".");
   }catch(err){console.error("Status direct message:",err);alert("Ujumbe haujatuma. Hakikisha akaunti yako imeingia kisha jaribu tena.");button.disabled=false;}
  });
 }
 try{await refresh();}catch(error){console.warn("Status engagement unavailable:",error.message);panel.innerHTML='<span class="z-status-hint">Maoni na Likes hazijapakia. Jaribu tena baadaye.</span>';}
}

function openStoreStatus(ownerId){
 const statuses=homeState.statusByStore[String(ownerId)]||[];if(!statuses.length)return false;
 const store=(homeState.featuredStores||[]).find(x=>String(x.owner_id)===String(ownerId));let index=0,timer=null,started=0,elapsed=0,duration=5000;
 const stop=()=>{if(timer)clearInterval(timer);timer=null;};
 const close=()=>{stop();document.getElementById("z-status-viewer")?.remove();document.removeEventListener("keydown",onKey);};
 const onKey=e=>{if(e.key==="Escape")close();if(e.key==="ArrowRight")show(index+1);if(e.key==="ArrowLeft")show(index-1);};
 const show=async next=>{
  stop();if(next<0||next>=statuses.length){close();return;}index=next;elapsed=0;started=Date.now();const st=statuses[index];
  const seen=readStorage("zune_status_seen:"+String(ownerId),[]);if(!seen.includes(st.id)){seen.push(st.id);localStorage.setItem("zune_status_seen:"+String(ownerId),JSON.stringify(seen));}
  if(homeState.user?.id)supabase.from("zune_store_status_views").upsert({status_id:st.id,viewer_id:homeState.user.id},{onConflict:"status_id,viewer_id",ignoreDuplicates:true}).then(()=>{}).catch(()=>{});
  const root=document.getElementById("z-status-viewer");if(!root)return;
  const media=st.media_type==="video"?'<video class="z-status-media" src="'+safe(st.media_url)+'" autoplay muted playsinline webkit-playsinline preload="auto"></video>':st.media_type==="image"?'<img class="z-status-media" src="'+safe(st.media_url)+'" alt="Store status">':'<div class="z-status-empty-media">'+safe(st.media_url||st.caption||"ZUNE")+'</div>';
  const productAction=st.target_product_id?'<button type="button" class="z-status-product" data-status-product="'+safe(st.target_product_id)+'">Tazama Bidhaa</button>':"";
  root.innerHTML='<div class="z-status-card"><div class="z-status-progress">'+statuses.map((x,i)=>'<span class="'+(i<index?"done":"")+'"><i></i></span>').join("")+'</div><div class="z-status-top">'+(store?.logo_url?'<img src="'+safe(store.logo_url)+'" alt="">':"")+'<strong>'+safe(store?.store_name||"ZUNE Store")+'</strong><small>'+new Date(st.created_at).toLocaleString(language()==="sw"?"sw-TZ":"en-US",{hour:"numeric",minute:"2-digit"})+'</small><button class="z-status-close" type="button" aria-label="Close">×</button></div>'+media+'<div class="z-status-caption">'+safe(st.caption||"")+'</div>'+productAction+'<div class="z-status-nav"><button type="button" data-status-prev aria-label="Previous status"></button><button type="button" data-status-next aria-label="Next status"></button></div></div>';
  root.querySelector(".z-status-close")?.addEventListener("click",close);root.querySelector("[data-status-prev]")?.addEventListener("click",()=>show(index-1));root.querySelector("[data-status-next]")?.addEventListener("click",()=>show(index+1));
  await bindStatusEngagement(root,st,store);
  root.querySelector("[data-status-product]")?.addEventListener("click",async()=>{const id=st.target_product_id;const{data,error}=await supabase.from("products").select("*").eq("id",id).maybeSingle();if(error||!data)return;data.__zuneStore=store||null;close();openProductDetails(data);});
  const video=root.querySelector("video");if(video){video.addEventListener("ended",()=>show(index+1));video.addEventListener("loadedmetadata",()=>{if(Number.isFinite(video.duration)&&video.duration>0)duration=Math.max(5000,Math.min(video.duration*1000,60000));});video.addEventListener("error",()=>{console.warn("ZUNE status video failed:",video.error?.code,st.media_url);});try{const playResult=video.play();if(playResult&&typeof playResult.catch==="function")playResult.catch(error=>console.warn("ZUNE status autoplay blocked:",error.message));}catch(error){console.warn("ZUNE status playback unavailable:",error.message);} }else duration=5000;
  const ring=document.querySelector(`[data-featured-store="${CSS.escape(String(ownerId))}"] .z-featured-store-logo`);if(ring){ring.classList.remove("has-status","has-unseen-status");ring.classList.add("status-seen");}
  const bars=[...root.querySelectorAll(".z-status-progress span i")];timer=setInterval(()=>{const progress=Math.min(1,(Date.now()-started)/duration);if(bars[index])bars[index].style.width=(progress*100)+"%";if(progress>=1&&st.media_type!=="video")show(index+1);},50);
 };
 let root=document.getElementById("z-status-viewer");if(!root){root=document.createElement("div");root.id="z-status-viewer";root.className="z-status-viewer";document.body.appendChild(root);}
 document.addEventListener("keydown",onKey);show(0);return true;
}

function renderFeaturedStores(){
 const stores=homeState.featuredStores||[];
 if(!stores.length)return `<div class="z-empty-state">${language()==="sw"?"Maduka yataonekana kadri bidhaa za wauzaji zinavyopakiwa.":"Stores will appear as seller products load."}</div>`;
 return stores.slice(0,10).map(store=>{
  const name=store.store_name||"ZUNE Store";
  const storeStatuses=homeState.statusByStore[String(store.owner_id)]||[];
  const statusClass=storeStatuses.length?(hasSeenStoreStatuses(store.owner_id)?"status-seen":"has-status has-unseen-status"):"";
  const initials=String(name).trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>part.charAt(0).toUpperCase()).join("")||"Z";
  const logo=store.logo_url||store.store_logo_url||store.logo||"";
  const logoMarkup=logo?`<img src="${safe(logo)}" alt="${safe(name)} logo" loading="lazy" onerror="this.remove()">`:safe(initials);
  return `<button type="button" class="z-featured-store" data-featured-store="${safe(store.owner_id)}" aria-label="${safe(name)}"><span class="z-featured-store-logo ${statusClass}" aria-hidden="true">${logoMarkup}</span><strong>${safe(name)} ${["verified","approved"].includes(String(store.verification_status||"").toLowerCase())?`<span class="store-verified" title="Verified Store" aria-label="Verified Store">✓</span>`:""}</strong><small>${safe([store.district,store.region].filter(Boolean).join(", ")|| (language()==="sw"?"Duka la ZUNE":"ZUNE Store"))}</small></button>`;
 }).join("");
}

function category3DIcon(name) {
  const value=String(name||"").toLowerCase();
  const icons=[
    [/fashion|clothes|clothing|apparel|mavazi|nguo|dress|shirt/,"👕"],
    [/phone|mobile|electronic|computer|laptop|simu|elektron|tech/,"📱"],
    [/home|furniture|house|samani|nyumbani|kitchen/,"🛋️"],
    [/beauty|makeup|cosmetic|urembo|vipodozi|skincare/,"💄"],
    [/food|grocery|market|chakula|vyakula|drink/,"🛒"],
    [/sport|fitness|michezo|gym|football/,"⚽"],
    [/toy|game|mtoto|watoto|kids|baby/,"🧸"],
    [/car|vehicle|motor|gari|pikipiki|auto/,"🚗"],
    [/book|education|school|kitabu|elimu|stationery/,"📚"],
    [/health|medical|dawa|afya|pharmacy/,"💊"],
    [/shoe|footwear|viatu|sneaker/,"👟"],
    [/bag|watch|jewelry|accessor|mkoba|saa/,"👜"]
  ];
  const match=icons.find(([pattern])=>pattern.test(value));
  return match?match[1]:"🎁";
}

// --------------------------------------------
// 17. RENDER CATEGORIES
// --------------------------------------------

function renderCategories() {
  const categories = (homeState.categories || []).slice(0,6);
  const themes = ["fashion","electronics","beauty","groceries","living","sports"];
  return `
    <div class="z-category-directory z-home-category-images zune-category-grid" aria-label="${language()==="sw"?"Makundi makuu":"Main categories"}">
      ${categories.map((category,index) => `
        <button type="button" class="z-home-category-card zune-category-card zune-category-${themes[index] || "other"} ${String(homeState.selectedCategory)===String(category.name)?"active":""}" data-category="${safe(category.name)}" data-category-id="${safe(category.id)}" aria-label="${safe(category.name)}" style="--category-bg-start:${/^#[0-9a-f]{6}$/i.test(category.background_start||"")?category.background_start:"#e7f2eb"};--category-bg-end:${/^#[0-9a-f]{6}$/i.test(category.background_end||"")?category.background_end:"#ffffff"}">
          <span class="zune-category-card-glow" aria-hidden="true"></span>
          <span class="z-home-category-icon zune-category-3d-icon" aria-hidden="true">${safe(category.icon_emoji || category3DIcon(category.name))}</span>
          <span class="zune-category-card-copy"><strong>${safe(category.name)}</strong><small>${(homeState.categoryTree||[]).filter(item=>String(item.parent_id)===String(category.id)).length} ${language()==="sw"?"makundi":"subcategories"}</small></span>
          ${category.category_badge ? '<span class="zune-category-badge">' + safe(category.category_badge) + '</span>' : ''}
          <span class="z-home-category-arrow" aria-hidden="true">↗</span>
        </button>
      `).join("")}
      ${categories.length ? "" : `<div class="zune-category-loading-grid" aria-label="Loading categories"><i></i><i></i><i></i><i></i><i></i><i></i></div>`}
    </div>
  `;
}

function ensureHomeVisualEnhancements(){
  if(document.getElementById("zune-home-visual-enhancements"))return;
  const style=document.createElement("style");style.id="zune-home-visual-enhancements";
  style.textContent=`
    .z-home-category-images{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px!important;margin:0 0 18px}
    .z-home-category-card{position:relative;isolation:isolate;overflow:hidden;display:block;min-width:0;aspect-ratio:1/1.12;padding:0;border:2px solid transparent;border-radius:15px;background:#dfe8e2;color:#fff;text-align:left;cursor:pointer;box-shadow:0 4px 13px rgba(13,49,32,.09)}
    .z-home-category-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .35s ease}
    .z-home-category-card:active img{transform:scale(1.06)}
    .z-home-category-card.active{border-color:var(--primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--primary) 22%,transparent)}
    .z-home-category-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.02) 20%,rgba(0,0,0,.72) 100%)}
    .z-home-category-card strong{position:absolute;left:7px;right:22px;bottom:9px;color:#fff;font-size:clamp(9px,2.5vw,12px);font-weight:900;line-height:1.15;text-shadow:0 1px 5px #000;overflow-wrap:anywhere}
    .z-home-category-arrow{position:absolute;right:6px;bottom:6px;display:grid;place-items:center;width:19px;height:19px;border-radius:50%;background:rgba(255,255,255,.22);font-size:12px}
    .z-flash-deals-section{margin:22px 0 24px;padding:15px 13px 13px;border:1px solid #f0d7b6;border-radius:19px;background:linear-gradient(135deg,#fff8ed 0%,#fff 72%);box-shadow:0 8px 22px rgba(131,75,20,.06)}
    .z-flash-deals-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:13px}
    .z-flash-deals-kicker{display:block;margin-bottom:5px;color:#a45a14;font-size:8px;font-weight:950;letter-spacing:1.5px}
    .z-flash-deals-heading h2{margin:0;color:#432a13;font-size:18px;font-weight:950}
    .z-flash-deals-heading p{margin:5px 0 0;color:#92765a;font-size:10px;line-height:1.4}
    .z-flash-deals-pill{flex:0 0 auto;padding:7px 10px;border-radius:999px;background:#e87924;color:#fff;font-size:9px;font-weight:950;letter-spacing:.6px}
    .z-flash-deals-section .z-product-row{padding-bottom:4px}
    .z-flash-deals-empty{padding:18px 12px;border:1px dashed #ead3b8;border-radius:13px;color:#8e7458;text-align:center;font-size:11px;line-height:1.5}
    @media(max-width:390px){.z-home-category-images{gap:7px!important}.z-home-category-card{border-radius:11px}.z-home-category-card strong{left:5px;bottom:7px;font-size:9px}.z-flash-deals-section{padding:12px 9px}}
    @media(min-width:700px){.z-home-category-images{grid-template-columns:repeat(8,minmax(0,1fr));gap:12px!important}.z-home-category-card{aspect-ratio:1/1.08}.z-flash-deals-section{padding:20px}}
    @media(prefers-reduced-motion:reduce){.z-home-category-card img{transition:none}}
  `;
  document.head.appendChild(style);
}

function ensurePremiumSearchStyles(){
 if(document.getElementById("zune-premium-search-styles"))return;
 const style=document.createElement("style");style.id="zune-premium-search-styles";
 style.textContent=`
 .z-search-premium{position:relative;margin:10px 0 5px}
 .z-search-premium-box{display:flex!important;align-items:center;gap:7px;min-height:54px;padding:0 10px!important;border:1px solid #dce9e1!important;border-radius:17px!important;background:#fff!important;box-shadow:0 6px 20px rgba(15,65,39,.08)!important}
 .z-search-premium-box>input[type=search]{flex:1;min-width:0;border:0!important;outline:0!important;background:transparent!important;box-shadow:none!important;font-size:13px!important}
 .z-search-tool{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;border:0;border-radius:10px;background:#eff7f1;color:#147343;font-size:19px;font-weight:800;cursor:pointer}
 .z-search-filter-trigger{background:#e7f3eb}
 .z-search-tool.is-listening{background:#d9f4e3;animation:zuneSearchPulse 1s ease-in-out infinite}
 @keyframes zuneSearchPulse{50%{box-shadow:0 0 0 6px rgba(17,142,77,.13)}}
 .z-search-hint{padding:5px 4px 0;color:#829188;font-size:10px}
 .z-search-suggestions{z-index:60}
 .z-search-filter-overlay,.z-search-image-preview{position:fixed;inset:0;z-index:9999;display:flex;align-items:flex-end;justify-content:center;padding:14px;background:rgba(8,25,16,.52);backdrop-filter:blur(4px)}
 .z-search-filter-sheet,.z-search-image-sheet{width:min(100%,520px);max-height:88vh;overflow:auto;padding:20px;border-radius:23px 23px 17px 17px;background:#fff;color:#17251c;box-shadow:0 18px 60px #0003}
 .z-search-sheet-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:17px}
 .z-search-sheet-head h3{margin:0;font-size:19px;font-weight:900}
 .z-search-sheet-close{width:34px;height:34px;border:0;border-radius:50%;background:#f1f5f2;font-size:22px}
 .z-search-filter-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
 .z-search-filter-field{display:flex;flex-direction:column;gap:6px;color:#59675e;font-size:11px;font-weight:700}
 .z-search-filter-field input,.z-search-filter-field select{width:100%;min-height:43px;padding:0 11px;border:1px solid #dce6df;border-radius:11px;background:#fff;color:#17251c;font-size:13px}
 .z-search-filter-check{display:flex;align-items:center;gap:9px;margin:15px 0;color:#33463a;font-size:13px}
 .z-search-filter-actions{display:flex;gap:9px;margin-top:18px}
 .z-search-filter-actions button{flex:1;min-height:45px;border:0;border-radius:12px;font-weight:800}
 .z-search-filter-reset{background:#f0f4f1;color:#425348}
 .z-search-filter-apply{background:#087b45;color:#fff}
 .z-search-filter-save{background:#eaf3ed;color:#17643c;border:1px solid #d2e4d8!important}
 .z-search-active-count{display:inline-grid;place-items:center;min-width:17px;height:17px;margin-left:3px;border-radius:50%;background:#087b45;color:white;font-size:10px}
 .z-search-image-preview img{display:block;width:100%;max-height:42vh;object-fit:contain;border-radius:14px;background:#f2f5f3}
 .z-search-image-note{margin:12px 0;color:#69786e;font-size:12px;line-height:1.5}
 .z-search-image-upload{display:block;width:100%;padding:13px;border:1px dashed #9bb9a5;border-radius:12px;text-align:center;color:#147343;font-weight:800}
 @media(min-width:700px){.z-search-filter-overlay,.z-search-image-preview{align-items:center}.z-search-filter-sheet,.z-search-image-sheet{border-radius:22px}}
 `;
 document.head.appendChild(style);
}

// --------------------------------------------
// 18. HOME PAGE
// --------------------------------------------

function renderHomePage() {
  const sw = language() === "sw";
  const skeleton = (count=3) => '<div class="z-home-skeleton-row">' + Array.from({length:count},()=>'<div class="z-home-skeleton-card"><span></span><i></i><b></b><em></em></div>').join("") + '</div>';
  const section = (id,kicker,title,content,action='') =>
    '<section id="' + id + '" class="z-global-section z-home-product-section"><div class="z-section-heading"><div><span class="z-global-section-kicker">' + kicker + '</span><h2>' + title + '</h2></div>' + action + '</div>' + content + '</section>';
  const viewAll = '<button type="button" class="z-home-view-all" data-view-all-products>' + (sw ? 'Tazama zote' : 'View all') + ' <span aria-hidden="true">→</span></button>';
  return [
    '<div class="z-home z-global-marketplace z-home-redesign-v3">',
      '<header class="z-home-header z-global-header">',
        '<div class="z-global-topbar">',
          '<div class="z-home-greeting"><span>' + (sw ? 'KARIBU TENA' : 'WELCOME BACK') + '</span><strong>' + (sw ? 'Habari yako 👋' : 'Hello there 👋') + '</strong></div>',
          '<div class="z-home-actions"><a class="z-icon-button z-home-notification-link" href="./notifications.html" data-open-notifications aria-label="' + (sw ? "Arifa" : "Notifications") + '" title="' + (sw ? "Arifa" : "Notifications") + '">' + zIcon("bellModern") + '<span class="zune-bell-count" data-notification-count hidden>0</span></a><a class="z-icon-button z-home-cart-link" href="./cart.html" aria-label="' + tx("cart") + '" title="' + tx("cart") + '">' + zIcon("cart") + '<span class="z-cart-badge" data-cart-count hidden>0</span></a><a class="z-icon-button z-home-account-link" href="./account.html" aria-label="' + (sw ? "Akaunti" : "Account") + '" title="' + (sw ? "Akaunti" : "Account") + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></a></div>',
        '</div>',
        '<div class="z-global-search-row"><div class="z-search-premium" id="z-search-premium"><label class="z-search-box z-search-premium-box">' + zIcon("search") +
          '<input id="z-home-search" type="search" placeholder="' + tx("search") + '" value="' + safe(homeState.search) + '" autocomplete="off" aria-controls="z-search-suggestions" aria-expanded="false">',
          '<button type="button" class="z-search-tool" id="z-search-image" aria-label="' + (sw ? "Tafuta kwa picha" : "Search by image") + '" title="' + (sw ? "Tafuta kwa picha" : "Search by image") + '">▧</button>',
          '<button type="button" class="z-search-tool" id="z-search-voice" aria-label="' + (sw ? "Tafuta kwa sauti" : "Voice search") + '" title="' + (sw ? "Tafuta kwa sauti" : "Voice search") + '">♩</button>',
          '<button type="button" class="z-search-tool" id="z-search-assistant" aria-label="Ask assistant" title="Ask assistant">✦</button><button type="button" class="z-search-tool z-search-filter-trigger" id="z-search-filter" aria-label="' + (sw ? "Chuja bidhaa" : "Filter products") + '" title="' + (sw ? "Chuja bidhaa" : "Filter products") + '">☷</button>',
          '<input type="file" id="z-search-image-file" accept="image/*" hidden><div class="z-search-suggestions" id="z-search-suggestions" role="listbox"></div></label>',
          '<div class="z-search-hint">' + (sw ? "Tafuta bidhaa, maduka au chapa" : "Search products, stores or brands") + '</div></div></div>',
      '</header>',
      '<main class="z-home-content z-global-home-content">',
        renderHomeCarousel(),
        '<section id="z-featured-stores-section" class="z-global-section z-home-featured-section"><div class="z-section-heading"><div><span class="z-global-section-kicker">' + (sw?'MADUKA YA KUAMINIKA':'TRUSTED SELLERS') + '</span><h2>' + (sw?'Maduka maarufu':'Featured stores') + '</h2></div><button type="button" class="z-home-view-all" data-nav="stores">' + (sw?'Maduka yote':'View all stores') + ' →</button></div><div class="z-featured-stores" id="z-featured-stores">' + renderFeaturedStores() + '</div></section>',
        section('z-new-arrivals-section',sw?'VILIVYOINGIA HIVI PUNDE':'JUST LANDED',sw?'Bidhaa mpya':'New arrivals','<div id="z-new-arrivals" class="z-product-row">' + skeleton(3) + '</div>',viewAll),
        '<section id="z-flash-deals-section" class="z-flash-deals-section z-global-deals"><div class="z-flash-deals-heading"><div><span class="z-flash-deals-kicker">LIMITED OFFERS</span><h2>⚡ ' + (sw?'Ofa za muda maalumu':'Flash deals') + '</h2><p>' + (sw?'Pata punguzo kwenye bidhaa zilizochaguliwa.':'Save more on selected products while offers last.') + '</p></div><button type="button" class="z-home-view-all z-deals-view-all" data-view-all-products>' + (sw?'Ona zote':'View all') + ' →</button></div><div id="z-flash-deals-products" class="z-product-row">' + skeleton(3) + '</div></section>',
        section('z-smart-recommended-section',sw?'IMECHAGULIWA KWA AJILI YAKO':'PICKED FOR YOU',sw?'Imependekezwa kwako':'Recommended for you','<div id="z-smart-recommended-products" class="z-product-row">' + skeleton(3) + '</div>',viewAll),
        section('z-best-sellers-section',sw?'ZINAZOUZWA ZAIDI':'CUSTOMER FAVOURITES',sw?'Bidhaa zinazouzwa zaidi':'Best sellers','<div id="z-best-sellers-products" class="z-product-row">' + skeleton(3) + '</div>',viewAll),
        section('z-popular-products-section',sw?'VINAVYOPENDELEWA':'POPULAR PICKS',sw?'Bidhaa maarufu':'Popular products','<div id="z-popular-products" class="z-product-row">' + skeleton(3) + '</div>',viewAll),
        section('z-trending-products-section',sw?'ZINAZOVUMA':'TRENDING NOW',sw?'Bidhaa zinazovuma':'Trending products','<div id="z-trending-products" class="z-product-row">' + skeleton(3) + '</div>',viewAll),
        section('z-top-rated-products-section',sw?'ZILIZOKADIRIWA VIZURI':'TOP CUSTOMER RATINGS',sw?'Bidhaa zilizokadiriwa vizuri':'Top rated products','<div id="z-top-rated-products" class="z-product-row">' + skeleton(3) + '</div>',viewAll),
        '<section id="z-recently-viewed-section" class="z-global-section" hidden><div class="z-section-heading"><div><span class="z-global-section-kicker">' + (sw?'ENDELEA ULIPOISHIA':'PICK UP WHERE YOU LEFT OFF') + '</span><h2>' + (sw?'Ulizotazama hivi karibuni':'Recently viewed') + '</h2></div></div><div id="z-recently-viewed-products" class="z-product-row"></div></section>',
        '<section id="z-sponsored-stores-section" class="z-global-section"><div class="z-section-heading"><div><span class="z-global-section-kicker">' + (sw?'WASHIRIKA WETU':'PARTNER STORES') + '</span><h2>' + (sw?'Maduka yaliyodhaminiwa':'Sponsored stores') + '</h2></div></div><div id="z-sponsored-stores" class="z-sponsored-stores"></div></section>',
        '<section id="z-sponsored-products-section" class="z-global-section"><div class="z-section-heading"><div><span class="z-global-section-kicker">' + (sw?'MATANGAZO':'SPONSORED PICKS') + '</span><h2>' + (sw?'Bidhaa zilizodhaminiwa':'Sponsored products') + '</h2></div><span class="z-sponsored-note">' + (sw?'Matangazo':'Ads') + '</span></div><div class="z-sponsored-products" id="z-sponsored-products"><div class="z-sponsored-empty">' + (sw?'Inapakia matangazo…':'Loading sponsored products…') + '</div></div></section>',
        '<section id="z-infinite-feed-section" class="z-global-section"><div class="z-section-heading"><div><span class="z-global-section-kicker">' + (sw?'GUNDUA ZAIDI':'MORE TO EXPLORE') + '</span><h2>' + (sw?'Endelea kugundua':'Explore more products') + '</h2></div></div><div id="z-product-area">' + (homeState.products.length ? renderProductCards(rankHomeProducts(homeState.products,"feed")) : skeleton(3)) + '</div><div class="z-load-status" id="z-load-status"></div><div id="z-scroll-trigger"></div></section>',
        '<section id="z-home-trust-benefits" class="z-home-trust-benefits"><div class="z-home-trust-heading"><span>' + (sw?'UNUNUZI WENYE AMANI':'SHOP WITH CONFIDENCE') + '</span><h2>' + (sw?'Faida za kununua ZUNE':'Why shop with ZUNE') + '</h2><p>' + (sw?'Tunajenga uzoefu salama na rahisi wa ununuzi.':'A better, safer and more convenient shopping experience.') + '</p></div><div class="z-home-benefit-grid">' +
          [['shield-check',sw?'Ulinzi wa mnunuzi':'Buyer protection',sw?'Msaada kwa changamoto za oda kulingana na masharti.':'Support for order issues under ZUNE terms.'],['lock-keyhole',sw?'Malipo salama':'Secure payments',sw?'Taarifa za malipo hushughulikiwa kwa usalama.':'Payment information is handled securely.'],['truck',sw?'Uwasilishaji':'Fast delivery',sw?'Ufuatiliaji wa delivery kulingana na eneo.':'Delivery tracking where available.'],['headset',sw?'Huduma kwa wateja':'Customer support',sw?'Pata msaada unapouhitaji.':'Get help when you need it.'],['refresh-ccw',sw?'Marejesho':'Easy returns',sw?'Kwa mujibu wa sera ya marejesho ya ZUNE.':'Subject to ZUNE’s returns policy.'],['badge-check',sw?'Maduka yaliyothibitishwa':'Verified stores',sw?'Tambua maduka yaliyopitia uthibitishaji.':'Identify stores that have completed verification.']].map((item,index)=>'<article class="z-home-benefit-card"><span class="z-home-benefit-icon z-benefit-gradient z-benefit-'+index+'" aria-hidden="true">'+({ 'shield-check':'⬡','lock-keyhole':'▣','truck':'➜','headset':'◉','refresh-ccw':'↻','badge-check':'✓'}[item[0]])+'</span><div><strong>'+item[1]+'</strong><p>'+item[2]+'</p></div></article>').join('') +
        '</div></section>',
      '</main>',
      '<footer class="z-home-footer"><div class="z-home-newsletter"><div><span class="z-home-footer-kicker">' + (sw?'HABARI MPYA':'MARKETPLACE UPDATES') + '</span><h2>' + (sw?'Pokea ofa na bidhaa mpya':'Get offers and new arrivals') + '</h2><p>' + (sw?'Jiunge kupokea taarifa muhimu za ZUNE.':'Subscribe for occasional marketplace updates.') + '</p></div><form id="z-home-newsletter-form" class="z-home-newsletter-form"><label class="sr-only" for="z-home-newsletter-email">Email</label><input id="z-home-newsletter-email" type="email" required autocomplete="email" placeholder="' + (sw?'Weka email yako':'Enter your email') + '"><button type="submit">' + (sw?'Jiunge':'Subscribe') + '</button><small id="z-home-newsletter-status" role="status"></small></form></div><div class="z-home-footer-links"><div><strong>Marketplace</strong><p>' + (sw?'Soko la kidijitali la kununua na kuuza.':'A marketplace to buy and sell with ease.') + '</p></div><nav aria-label="Footer"><a href="./about-zune.html">' + (sw?'Kuhusu soko':'About marketplace') + '</a><a href="./support.html">' + (sw?'Huduma kwa wateja':'Customer support') + '</a><a href="./support-faq.html">' + (sw?'Kituo cha msaada':'Help center') + '</a><span class="z-home-footer-pending">' + (sw?'Mitandao ya kijamii':'Social media') + '</span><span class="z-home-footer-pending">' + (sw?'Masharti na vigezo (yanatayarishwa)':'Terms & conditions (in preparation)') + '</span><a href="./privacy-security.html">' + (sw?'Faragha':'Privacy policy') + '</a></nav></div><div class="z-home-footer-bottom">© ' + new Date().getFullYear() + ' Marketplace. ' + (sw?'Haki zote zimehifadhiwa.':'All rights reserved.') + '</div></footer>',
    '</div>'
  ].join("");
}

// Newsletter signup: retain the visitor's opt-in on this browser only.
// A server-side subscriber list can be connected when its destination is configured.
let zuneNewsletterBound = false;
function bindZuneNewsletter() {
  if (zuneNewsletterBound) return;
  zuneNewsletterBound = true;
  document.addEventListener("submit", event => {
    const form = event.target.closest("#z-home-newsletter-form");
    if (!form) return;
    event.preventDefault();
    const input = form.querySelector('input[type="email"]');
    const status = form.querySelector("#z-home-newsletter-status");
    const email = String(input?.value || "").trim().toLowerCase();
    if (!email || !input?.checkValidity()) { input?.reportValidity(); return; }
    try {
      const saved = JSON.parse(localStorage.getItem("zune_newsletter_local_optins") || "[]");
      const next = Array.isArray(saved) ? saved : [];
      if (!next.includes(email)) next.push(email);
      localStorage.setItem("zune_newsletter_local_optins", JSON.stringify(next));
      if (status) status.textContent = language()==="sw" ? "Asante! Usajili umehifadhiwa kwenye kifaa hiki." : "Thank you! Your signup is saved on this device.";
      form.reset();
    } catch (error) {
      if (status) status.textContent = language()==="sw" ? "Imeshindikana kuhifadhi. Jaribu tena." : "Could not save your signup. Please try again.";
    }
  });
}
bindZuneNewsletter();

// --------------------------------------------
// 19. CATEGORY EVENTS
// --------------------------------------------

function bindCategoryEvents() {
  const area = document.getElementById("z-category-area");

  if (!area) return;

  document.querySelectorAll("#app .z-home [data-category]").forEach(button => {
    if (button.dataset.categoryBound === "1") return;
      button.dataset.categoryBound = "1";
      button.addEventListener("click", async () => {
      homeState.selectedCategory = button.dataset.category || "";
      homeState.selectedCategoryId = button.dataset.categoryId || "";
      homeState.selectedBrand = "";

      homeState.page = 0;
      homeState.products = [];
      homeState.hasMore = true;

      const categories = document.getElementById("z-category-area");

      if (categories) {
        categories.innerHTML = renderCategories();
        bindCategoryEvents();
      }

      await loadProducts(true);
    });
  });
}

// --------------------------------------------
// 20. SEARCH EVENTS
// --------------------------------------------

function openSearchFilterSheet(){
 document.getElementById("z-search-filter-overlay")?.remove();
 const f=homeState.searchFilters,sw=language()==="sw";
 const overlay=document.createElement("div");overlay.id="z-search-filter-overlay";overlay.className="z-search-filter-overlay";
 overlay.innerHTML=`<section class="z-search-filter-sheet" role="dialog" aria-modal="true" aria-label="${sw?"Chuja bidhaa":"Filter products"}">
  <div class="z-search-sheet-head"><h3>${sw?"Chuja bidhaa":"Filter products"}</h3><button type="button" class="z-search-sheet-close" aria-label="Close">×</button></div>
  <div class="z-search-filter-grid">
   <label class="z-search-filter-field">${sw?"Bei ya chini (TSh)":"Minimum price (TSh)"}<input id="z-filter-min" type="number" min="0" inputmode="numeric" value="${safe(f.minPrice)}" placeholder="0"></label>
   <label class="z-search-filter-field">${sw?"Bei ya juu (TSh)":"Maximum price (TSh)"}<input id="z-filter-max" type="number" min="0" inputmode="numeric" value="${safe(f.maxPrice)}" placeholder="—"></label>
   <label class="z-search-filter-field" style="grid-column:1/-1">${sw?"Panga matokeo":"Sort results"}<select id="z-filter-sort">
    <option value="newest" ${f.sort==="newest"?"selected":""}>${sw?"Mpya kwanza":"Newest first"}</option>
    <option value="price_low" ${f.sort==="price_low"?"selected":""}>${sw?"Bei: ndogo hadi kubwa":"Price: low to high"}</option>
    <option value="price_high" ${f.sort==="price_high"?"selected":""}>${sw?"Bei: kubwa hadi ndogo":"Price: high to low"}</option>
    <option value="name_az" ${f.sort==="name_az"?"selected":""}>${sw?"Jina: A hadi Z":"Name: A to Z"}</option>
    <option value="highest_rated" ${f.sort==="highest_rated"?"selected":""}>${sw?"Rating kubwa":"Highest rated"}</option>
    <option value="biggest_discount" ${f.sort==="biggest_discount"?"selected":""}>${sw?"Punguzo kubwa":"Biggest discounts"}</option>
   </select></label>
   <label class="z-search-filter-field">${sw?"Brand / Chapa":"Brand"}<input id="z-filter-brand" type="search" maxlength="80" value="${safe(f.brand||"")}" placeholder="${sw?"Tafuta chapa":"Search brand"}"></label>
   <label class="z-search-filter-field">${sw?"Hali ya bidhaa":"Condition"}<select id="z-filter-condition"><option value="">${sw?"Zote":"Any condition"}</option><option value="new" ${f.condition==="new"?"selected":""}>${sw?"Mpya":"New"}</option><option value="used" ${f.condition==="used"?"selected":""}>${sw?"Imetumika":"Used"}</option><option value="refurbished" ${f.condition==="refurbished"?"selected":""}>Refurbished</option></select></label>
   <label class="z-search-filter-field">${sw?"Eneo la duka":"Store location"}<input id="z-filter-location" type="search" maxlength="80" value="${safe(f.location||"")}" placeholder="${sw?"Mkoa au wilaya":"Region or district"}"></label>
   <label class="z-search-filter-field">${sw?"Rating ya chini":"Minimum rating"}<select id="z-filter-rating"><option value="">${sw?"Rating yoyote":"Any rating"}</option><option value="3" ${f.minRating==="3"?"selected":""}>3+ ★</option><option value="4" ${f.minRating==="4"?"selected":""}>4+ ★</option><option value="4.5" ${f.minRating==="4.5"?"selected":""}>4.5+ ★</option></select></label>
  </div>
  <label class="z-search-filter-check"><input id="z-filter-stock" type="checkbox" ${f.inStock?"checked":""}> ${sw?"Bidhaa zilizopo stokini":"In-stock products only"}</label>
  <label class="z-search-filter-check"><input id="z-filter-discount" type="checkbox" ${f.discountOnly?"checked":""}> ${sw?"Bidhaa zenye punguzo":"Discounted products only"}</label>
  <label class="z-search-filter-check"><input id="z-filter-verified" type="checkbox" ${f.verifiedOnly?"checked":""}> ${sw?"Maduka yaliyothibitishwa pekee":"Verified stores only"}</label>
  <label class="z-search-filter-field">${sw?"Vichujio ulivyohifadhi":"Saved filters"}<select id="z-filter-saved"><option value="">${sw?"Chagua vilivyohifadhiwa":"Choose a saved filter"}</option></select></label>
  <div class="z-search-filter-actions"><button type="button" class="z-search-filter-reset" id="z-filter-reset">${sw?"Futa vichujio":"Reset"}</button><button type="button" class="z-search-filter-save" id="z-filter-save">${sw?"Hifadhi":"Save filter"}</button><button type="button" class="z-search-filter-apply" id="z-filter-apply">${sw?"Tumia vichujio":"Apply filters"}</button></div>
 </section>`;
 document.body.appendChild(overlay);
 const close=()=>overlay.remove();
 overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
 overlay.querySelector(".z-search-sheet-close").addEventListener("click",close);
 const readForm=()=>({minPrice:overlay.querySelector("#z-filter-min").value.trim(),maxPrice:overlay.querySelector("#z-filter-max").value.trim(),sort:overlay.querySelector("#z-filter-sort").value,inStock:overlay.querySelector("#z-filter-stock").checked,verifiedOnly:overlay.querySelector("#z-filter-verified").checked,brand:overlay.querySelector("#z-filter-brand").value.trim(),condition:overlay.querySelector("#z-filter-condition").value,location:overlay.querySelector("#z-filter-location").value.trim(),minRating:overlay.querySelector("#z-filter-rating").value,discountOnly:overlay.querySelector("#z-filter-discount").checked});
 const writeForm=v=>{v=v||{};overlay.querySelector("#z-filter-min").value=v.minPrice||"";overlay.querySelector("#z-filter-max").value=v.maxPrice||"";overlay.querySelector("#z-filter-sort").value=v.sort||"newest";overlay.querySelector("#z-filter-stock").checked=!!v.inStock;overlay.querySelector("#z-filter-verified").checked=!!v.verifiedOnly;overlay.querySelector("#z-filter-brand").value=v.brand||"";overlay.querySelector("#z-filter-condition").value=v.condition||"";overlay.querySelector("#z-filter-location").value=v.location||"";overlay.querySelector("#z-filter-rating").value=v.minRating||"";overlay.querySelector("#z-filter-discount").checked=!!v.discountOnly;};
 const savedSelect=overlay.querySelector("#z-filter-saved");
 if(homeState.selectedCategoryId&&window.ZuneCategorySystem){void (async()=>{try{const saved=await window.ZuneCategorySystem.getSavedFilters(homeState.selectedCategoryId);saved.forEach(item=>{const option=document.createElement("option");option.value=item.id;option.textContent=item.label;savedSelect.appendChild(option);});savedSelect.addEventListener("change",()=>{const item=saved.find(row=>row.id===savedSelect.value);if(item)writeForm(item.filters);});}catch(error){console.warn("Saved filters unavailable:",error);}})();}else{savedSelect.disabled=true;}
 overlay.querySelector("#z-filter-reset").addEventListener("click",()=>writeForm({}));
 overlay.querySelector("#z-filter-save").addEventListener("click",async()=>{if(!homeState.selectedCategoryId){alert(sw?"Chagua Category kwanza.":"Select a category first.");return;}const label=prompt(sw?"Jina la kichujio:":"Name this filter:");if(!label?.trim())return;try{const item=await window.ZuneCategorySystem.saveFilter(homeState.selectedCategoryId,label.trim(),readForm());const option=document.createElement("option");option.value=item.id;option.textContent=item.label||label.trim();savedSelect.appendChild(option);savedSelect.value=item.id;alert(sw?"Kimehifadhiwa.":"Filter saved.");}catch(error){alert(error.message||"Unable to save filter.");}});
 overlay.querySelector("#z-filter-apply").addEventListener("click",async()=>{const next=readForm();if(next.minPrice&&next.maxPrice&&Number(next.minPrice)>Number(next.maxPrice)){alert(sw?"Bei ya chini haiwezi kuzidi bei ya juu.":"Minimum price cannot exceed maximum price.");return;}homeState.searchFilters=next;close();homeState.page=0;homeState.products=[];homeState.hasMore=true;await loadProducts(true);});
}

function openSearchImagePicker(){
 const picker=document.getElementById("z-search-image-file");picker?.click();
}

function imageSearchUrls(product){
 let images=Array.isArray(product.image_urls)?product.image_urls:[];
 if(typeof product.image_urls==="string"){try{const parsed=JSON.parse(product.image_urls);if(Array.isArray(parsed))images=parsed;}catch(_){images=product.image_urls.trim()?[product.image_urls.trim()]:[];}}
 images=images.map(item=>typeof item==="string"?item:(item&&typeof item==="object"?(item.url||item.publicUrl||item.public_url||item.src||""):"")).filter(Boolean);
 if(product.image_url&&!images.includes(product.image_url))images.unshift(product.image_url);
 return [...new Set(images)];
}
function imageDescriptor(image){
 const size=32,canvas=document.createElement("canvas");canvas.width=size;canvas.height=size;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,0,0,size,size);
 const pixels=ctx.getImageData(0,0,size,size).data,gray=[];
 let red=0,green=0,blue=0,count=0;
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  let r=0,g=0,b=0,n=0;
  for(let yy=0;yy<4;yy++)for(let xx=0;xx<4;xx++){const i=(((y*4+yy)*size)+(x*4+xx))*4;r+=pixels[i];g+=pixels[i+1];b+=pixels[i+2];n++;}
  r/=n;g/=n;b/=n;gray.push(.299*r+.587*g+.114*b);red+=r;green+=g;blue+=b;count++;
 }
 const mean=gray.reduce((a,b)=>a+b,0)/gray.length;
 return {bits:gray.map(v=>v>=mean?1:0),color:[red/count,green/count,blue/count]};
}
function imageDistance(a,b){
 let different=0;for(let i=0;i<a.bits.length;i++)if(a.bits[i]!==b.bits[i])different++;
 const color=Math.sqrt((a.color[0]-b.color[0])**2+(a.color[1]-b.color[1])**2+(a.color[2]-b.color[2])**2)/441.67;
 return different/64*.78+color*.22;
}
function loadImageForSearch(url){
 return new Promise((resolve,reject)=>{
  const image=new Image();image.crossOrigin="anonymous";image.decoding="async";
  const timer=setTimeout(()=>{image.src="";reject(new Error("Image timeout"));},9000);
  image.onload=()=>{clearTimeout(timer);try{resolve(imageDescriptor(image));}catch(error){reject(error);}};
  image.onerror=()=>{clearTimeout(timer);reject(new Error("Image unavailable for visual comparison"));};
  image.src=url;
 });
}
async function runVisualProductSearch(file,overlay,previewUrl){
 const status=overlay.querySelector(".z-search-image-note"),results=overlay.querySelector(".z-search-image-results"),run=overlay.querySelector("#z-search-image-run");
 run.disabled=true;run.textContent=language()==="sw"?"Inalinganisha picha...":"Matching images...";
 status.textContent=language()==="sw"?"Inachambua picha na kulinganisha na picha za bidhaa zilizopo...":"Analyzing your image and comparing it with marketplace product photos...";
 results.innerHTML="";
 try{
  const uploaded=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{try{resolve(imageDescriptor(image));}catch(e){reject(e);}};image.onerror=()=>reject(new Error("Could not read selected image"));image.src=previewUrl;});
  const {data,error}=await supabase.from("products").select("id,title,price,image_url,image_urls,vendor_id,stock_quantity,moderation_status").eq("moderation_status","approved").gt("stock_quantity",0).limit(80);
  if(error)throw error;
  const candidates=(data||[]).filter(p=>imageSearchUrls(p).length);
  let cursor=0,matched=[],unavailable=0;
  async function worker(){
   while(cursor<candidates.length){
    const product=candidates[cursor++];
    try{
     const descriptor=await loadImageForSearch(imageSearchUrls(product)[0]);
     matched.push({product,score:imageDistance(uploaded,descriptor)});
    }catch(_){unavailable++;}
   }
  }
  await Promise.all(Array.from({length:Math.min(5,candidates.length)},()=>worker()));
  matched.sort((a,b)=>a.score-b.score);
  const top=matched.filter(item=>item.score<.43).slice(0,12);
  if(!top.length){
   status.textContent=language()==="sw"?"Hakuna bidhaa inayofanana vya kutosha kwenye picha zilizopo. Jaribu picha nyingine iliyo wazi.":"No close visual matches were found in the available product photos. Try a clearer image.";
   results.innerHTML='<div class="z-image-search-empty">⌕<br>'+ (language()==="sw"?"Hakuna bidhaa zinazofanana kwa sasa.":"No similar products found yet.")+'</div>';
  }else{
   status.textContent=(language()==="sw"?"Bidhaa zinazofanana zaidi: ":"Closest visual matches: ")+top.length+(unavailable?" · "+unavailable+(language()==="sw"?" picha hazikuweza kuchambuliwa":" images could not be checked"):"");
   results.innerHTML=top.map((item,index)=>'<button type="button" class="z-image-search-result" data-image-result="'+safe(item.product.id)+'"><span class="z-image-search-thumb">'+productImage(item.product)+'</span><span class="z-image-search-copy"><strong>'+safe(item.product.title||"Product")+'</strong><small>'+money(item.product.price)+'</small></span><span class="z-image-search-score">'+Math.max(1,Math.round((1-item.score)*100))+'%</span></button>').join("");
   results.querySelectorAll("[data-image-result]").forEach(button=>button.addEventListener("click",()=>{
    const product=top.find(item=>String(item.product.id)===button.dataset.imageResult)?.product;
    if(product){overlay.remove();openProductDetails(product);}
   }));
  }
 }catch(error){
  console.error("ZUNE visual search:",error);
  status.textContent=language()==="sw"?"Imeshindikana kuchambua picha. Hakikisha picha na muunganisho viko sawa, kisha jaribu tena.":"Image matching failed. Check the image and connection, then try again.";
  results.innerHTML='<div class="z-image-search-empty">'+(language()==="sw"?"Tafadhali jaribu tena.":"Please try again.")+'</div>';
 }finally{run.disabled=false;run.textContent=language()==="sw"?"Tafuta bidhaa zinazofanana":"Find similar products";}
}
function showSearchImagePreview(file){
 if(!file)return;
 if(!file.type.startsWith("image/")){alert(language()==="sw"?"Chagua faili la picha.":"Please choose an image file.");return;}
 if(file.size>8*1024*1024){alert(language()==="sw"?"Picha iwe chini ya 8MB.":"Please choose an image under 8MB.");return;}
 const reader=new FileReader();
 reader.onload=()=>{
  document.getElementById("z-search-image-preview")?.remove();
  const previewUrl=String(reader.result),overlay=document.createElement("div");overlay.id="z-search-image-preview";overlay.className="z-search-image-preview";
  overlay.innerHTML='<section class="z-search-image-sheet" role="dialog" aria-modal="true" aria-label="Image search"><div class="z-search-sheet-head"><h3>'+(language()==="sw"?"Tafuta kwa picha":"Search by image")+'</h3><button type="button" class="z-search-sheet-close" aria-label="Close">×</button></div><img src="'+previewUrl+'" alt="Selected search image"><p class="z-search-image-note">'+(language()==="sw"?"Picha imechaguliwa. ZUNE italinganisha mwonekano wake na picha za bidhaa zilizopo.":"Image selected. ZUNE will compare its visual appearance with available product photos.")+'</p><div class="z-search-image-results"></div><button type="button" class="z-search-filter-apply" style="width:100%;min-height:46px;border:0;border-radius:12px" id="z-search-image-run">'+(language()==="sw"?"Tafuta bidhaa zinazofanana":"Find similar products")+'</button></section>';
  document.body.appendChild(overlay);
  const close=()=>overlay.remove();overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
  overlay.querySelector(".z-search-sheet-close").addEventListener("click",close);
  overlay.querySelector("#z-search-image-run").addEventListener("click",()=>runVisualProductSearch(file,overlay,previewUrl));
 };
 reader.readAsDataURL(file);
}
function startVoiceSearch(input){
 const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SpeechRecognition){alert(language()==="sw"?"Kivinjari hiki hakitumii voice search. Jaribu Chrome.":"Voice search is not supported by this browser. Try Chrome.");return;}
 const recognition=new SpeechRecognition();recognition.lang=language()==="sw"?"sw-TZ":"en-TZ";recognition.interimResults=false;recognition.maxAlternatives=1;
 const button=document.getElementById("z-search-voice");button?.classList.add("is-listening");
 recognition.onresult=event=>{const transcript=event.results?.[0]?.[0]?.transcript||"";input.value=transcript;input.dispatchEvent(new Event("input",{bubbles:true}));};
 recognition.onerror=()=>alert(language()==="sw"?"Imeshindikana kusikia sauti. Ruhusu microphone kisha jaribu tena.":"Voice search failed. Allow microphone access and try again.");
 recognition.onend=()=>button?.classList.remove("is-listening");
 try{recognition.start();}catch(error){button?.classList.remove("is-listening");}
}



function bindSearchEvents() {
 const input=document.getElementById("z-home-search");if(!input)return;
 let searchTimeout,suggestionRequest=0;const suggestionProducts=new Map();const suggestionBox=document.getElementById("z-search-suggestions");
 const historyKey="zune_search_history:"+(homeState.user?.id||"guest");
 const readHistory=()=>{try{return JSON.parse(localStorage.getItem(historyKey)||"[]").filter(x=>typeof x==="string").slice(0,6);}catch(_){return[];}};
 const saveHistory=value=>{const q=String(value||"").trim();if(q.length<2)return;const next=[q,...readHistory().filter(x=>x.toLowerCase()!==q.toLowerCase())].slice(0,6);try{localStorage.setItem(historyKey,JSON.stringify(next));}catch(_){}};
 const closeSuggestions=()=>{suggestionBox?.classList.remove("open");input.setAttribute("aria-expanded","false");};
 const runSearch=async value=>{
  const q=String(value||"").trim();if(!q)return;
  clearTimeout(searchTimeout);input.value=q;homeState.search=q;homeState.selectedVendor="";homeState.selectedCategory="";homeState.selectedCategoryId="";homeState.selectedBrand="";homeState.page=0;homeState.products=[];homeState.hasMore=true;saveHistory(q);closeSuggestions();input.blur();if(homeState.activeTab!=="explore")await renderMarketplacePage("explore");await loadProducts(true);
 };
 const renderSuggestions=async()=>{
  if(!suggestionBox)return;const q=input.value.trim();const request=++suggestionRequest;
  if(q.length<2){const history=readHistory();suggestionBox.innerHTML=history.length?'<div class="z-search-suggestion" style="font-weight:800;cursor:default">'+(language()==="sw"?"Ulichotafuta hivi karibuni":"Recent searches")+'</div>'+history.map(item=>'<button type="button" class="z-search-suggestion" data-search-history="'+safe(item)+'">◷ <span>'+safe(item)+'</span></button>').join(""):"";suggestionBox.classList.toggle("open",history.length>0);input.setAttribute("aria-expanded",history.length?"true":"false");return;}
  const needle=q.toLowerCase();
  const localProducts=homeState.products.filter(p=>String(p.title||"").toLowerCase().includes(needle)).slice(0,5);
  const localStores=homeState.featuredStores.filter(st=>String(st.store_name||"").toLowerCase().includes(needle)).slice(0,3);
  suggestionBox.innerHTML='<div class="z-search-suggestion" style="cursor:default;color:#718078">'+(language()==="sw"?"Inatafuta...":"Searching...")+'</div>';suggestionBox.classList.add("open");input.setAttribute("aria-expanded","true");
  let products=localProducts,stores=localStores;
  try{
   const [pResult,sResult]=await Promise.all([
    supabase.from("products").select("*").ilike("title","%"+q.replace(/[,%()]/g," ")+"%").limit(5),
    supabase.from("stores").select("owner_id,store_name,verification_status,logo_url").ilike("store_name","%"+q.replace(/[,%()]/g," ")+"%").limit(3)
   ]);
   if(request!==suggestionRequest)return;
   if(!pResult.error){const byId=new Map(localProducts.map(p=>[String(p.id),p]));(pResult.data||[]).forEach(p=>byId.set(String(p.id),p));products=[...byId.values()].slice(0,5);}
   if(!sResult.error){const byId=new Map(localStores.map(st=>[String(st.owner_id),st]));(sResult.data||[]).forEach(st=>byId.set(String(st.owner_id),st));stores=[...byId.values()].slice(0,3);}
  }catch(error){console.warn("ZUNE search suggestions:",error.message);}
  if(request!==suggestionRequest)return;
  suggestionProducts.clear();products.forEach(p=>suggestionProducts.set(String(p.id),p));
  const productRows=products.map(p=>'<button type="button" class="z-search-suggestion" data-suggest-product="'+safe(p.id)+'">⌕ <span>'+safe(p.title||"Bidhaa")+'<small>'+money(Math.round(Number(p.price||0)*(1-Math.min(100,Math.max(0,Number(p.discount_percent||0)))/100)*100)/100)+'</small></span></button>');
  const storeRows=stores.map(st=>{const name=st.store_name||"Duka";const initials=String(name).trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>part.charAt(0).toUpperCase()).join("")||"Z";const logo=st.logo_url||st.store_logo_url||st.logo||"";const avatar=logo?'<img src="'+safe(logo)+'" alt="" loading="lazy" onerror="this.remove()">' : "";return '<button type="button" class="z-search-suggestion z-search-store-suggestion" data-suggest-store="'+safe(st.owner_id)+'"><span class="z-search-store-avatar">'+avatar+'<span class="z-search-store-fallback" '+''+' aria-hidden="true">'+safe(initials)+'</span></span><span>'+safe(name)+'<small>'+(language()==="sw"?"Duka":"Store")+(["verified","approved"].includes(String(st.verification_status||"").toLowerCase())?' · ✓ Verified':'')+'</small></span></button>';}).join("");
  const viewAll='<button type="button" class="z-search-suggestion" data-search-all="'+safe(q)+'" style="justify-content:center;color:#087a55;font-weight:800;border-top:1px solid #e6eee8">'+(language()==="sw"?"Ona matokeo yote ya “"+safe(q)+"” →":"View all results for “"+safe(q)+"” →")+'</button>';
  suggestionBox.innerHTML=(productRows.length?'<div class="z-search-suggestion" style="cursor:default;font-weight:800">'+(language()==="sw"?"Bidhaa":"Products")+'</div>'+productRows.join(""):"")+(storeRows.length?'<div class="z-search-suggestion" style="cursor:default;font-weight:800">'+(language()==="sw"?"Maduka":"Stores")+'</div>'+storeRows.join(""):"")+(productRows.length||storeRows.length?viewAll:'<div class="z-search-suggestion" style="cursor:default">'+(language()==="sw"?"Hakuna pendekezo. Bonyeza Enter kuona matokeo yote.":"No suggestions. Press Enter to see all results.")+'</div>'+viewAll);
 };
 input.addEventListener("input",()=>{
  renderSuggestions();clearTimeout(searchTimeout);
  searchTimeout=setTimeout(async()=>{const q=input.value.trim();if(q.length<2)return;homeState.search=q;homeState.selectedVendor="";homeState.selectedCategory="";homeState.selectedCategoryId="";homeState.products=[];homeState.page=0;homeState.hasMore=true;await loadProducts(true);},450);
 });
 suggestionBox?.addEventListener("click",event=>{
  const all=event.target.closest("[data-search-all]");if(all){runSearch(all.dataset.searchAll);return;}
  const history=event.target.closest("[data-search-history]");if(history){input.value=history.dataset.searchHistory;runSearch(history.dataset.searchHistory);return;}
  const p=event.target.closest("[data-suggest-product]");
  if(p){const product=suggestionProducts.get(String(p.dataset.suggestProduct))||homeState.products.find(x=>String(x.id)===p.dataset.suggestProduct);if(product)openProductDetails(product);else runSearch(input.value);closeSuggestions();return;}
  const st=event.target.closest("[data-suggest-store]");
  if(st){const ownerId=st.dataset.suggestStore;closeSuggestions();input.blur();if(ownerId)openStoreDetails(ownerId);}
 });
 input.addEventListener("keydown",event=>{
  if(event.key==="Escape"){closeSuggestions();return;}
  if(event.key==="Enter"){event.preventDefault();runSearch(input.value);}
 });
 document.addEventListener("click",event=>{if(!event.target.closest(".z-search-premium")&&!event.target.closest(".z-search-box"))closeSuggestions();},{passive:true});
 document.getElementById("z-search-assistant")?.addEventListener("click",()=>{openZuneAssistant({language,safe,money,homeState,supabase,openProductDetails,openStoreDetails,renderMarketplacePage,loadProducts});});
 document.getElementById("z-search-filter")?.addEventListener("click",openSearchFilterSheet);
 document.getElementById("z-search-image")?.addEventListener("click",openSearchImagePicker);
 document.getElementById("z-search-image-file")?.addEventListener("change",event=>{showSearchImagePreview(event.target.files?.[0]);event.target.value="";});
 document.getElementById("z-search-voice")?.addEventListener("click",()=>startVoiceSearch(input));
}
 
// --------------------------------------------
// 21. HOME EVENTS
// --------------------------------------------

async function updateQuickChatUnreadBadge(){
  const badge=document.getElementById("z-quick-chat-unread");
  const userId=homeState.user?.id;
  if(!badge||!userId)return;
  try{
    const conversations=await supabase.from("chat_conversations").select("id").or("buyer_id.eq."+userId+",seller_id.eq."+userId);
    if(conversations.error)throw conversations.error;
    const ids=(conversations.data||[]).map(row=>row.id);
    if(!ids.length){badge.hidden=true;return;}
    const unread=await supabase.from("chat_messages").select("id",{count:"exact",head:true}).in("conversation_id",ids).neq("sender_id",userId).eq("is_read",false);
    if(unread.error)throw unread.error;
    const count=Number(unread.count||0);
    badge.textContent=count>99?"99+":String(count);
    badge.hidden=count===0;
  }catch(error){console.warn("ZUNE chat unread count:",error.message);}
}

function bindHomeEvents() {
  bindCategoryEvents();
  loadRecentlyViewedProducts().catch(error=>console.warn("ZUNE recently viewed:",error));
  bindSearchEvents();
  bindCarouselEvents();
  startCarouselAutoplay();
  loadPublishedHomeSlides();
  loadLiveStoreStatuses();
  document.querySelectorAll("[data-scroll-featured-stores]").forEach(button => button.addEventListener("click", () => document.getElementById("z-featured-stores-section")?.scrollIntoView({ behavior: "smooth", block: "start" })));
  document.querySelectorAll("[data-open-categories]").forEach(button => button.addEventListener("click", () => renderMarketplacePage("categories")));
  document.querySelectorAll("[data-view-all-products]").forEach(button => button.addEventListener("click", () => {
    const section=button.closest("section");
    const id=section?.id||"";
    const map={
      "z-new-arrivals-section":"new-arrivals",
      "z-flash-deals-section":"flash-deals",
      "z-smart-recommended-section":"recommended",
      "z-best-sellers-section":"best-sellers",
      "z-popular-products-section":"popular-products",
      "z-trending-products-section":"trending-products",
      "z-top-rated-products-section":"top-rated"
    };
    homeState.homeCollection=map[id]||"";
    homeState.search="";
    homeState.selectedCategory="";
    homeState.selectedCategoryId="";
    homeState.selectedBrand="";
    homeState.selectedVendor="";
    homeState.searchFilters={...homeState.searchFilters,discountOnly:false,minRating:""};
    homeState.products=[];
    homeState.page=0;
    homeState.hasMore=true;
    renderMarketplacePage("collection").then(()=>loadProducts(true));
  }));
  const quickCategoryNav = document.querySelector(".z-global-category-nav");
  if (quickCategoryNav && !quickCategoryNav.dataset.bound) {
    quickCategoryNav.dataset.bound = "1";
    quickCategoryNav.addEventListener("click", async event => {
      const button = event.target.closest("[data-category]");
      if (!button || !quickCategoryNav.contains(button)) return;
      homeState.selectedCategory = button.dataset.category || "";
      homeState.selectedCategoryId = button.dataset.categoryId || "";
      homeState.selectedBrand = "";
      homeState.page = 0;
      homeState.products = [];
      homeState.hasMore = true;
      await renderMarketplacePage("explore");
    });
  }
  // Delegate clicks from the stable section so async status refreshes can
  // replace the store buttons without removing their click behavior.
  const featuredSection=document.getElementById("z-featured-stores-section");
  if(featuredSection&&!featuredSection.dataset.statusClickBound){
    featuredSection.dataset.statusClickBound="1";
    featuredSection.addEventListener("click",event=>{
      const button=event.target.closest("[data-featured-store]");
      if(!button||!featuredSection.contains(button))return;
      const ownerId=button.dataset.featuredStore;
      if(!ownerId)return;
      if(openStoreStatus(ownerId))return;
      openStoreDetails(ownerId);
    });
  }

  document.querySelector("[data-open-cart]")
    ?.addEventListener("click", () => {
      renderMarketplacePage("cart");
    });
  document.querySelector("[data-open-account]")?.addEventListener("click",()=>renderMarketplacePage("me"));

  updateProductArea();
  updateLoadStatus();
}

// --------------------------------------------
// 22. BOTTOM NAVIGATION
// --------------------------------------------

function ensureMarketplaceNavigationStyles() {
  if (document.getElementById("zune-marketplace-navigation-responsive")) return;
  const style = document.createElement("style");
  style.id = "zune-marketplace-navigation-responsive";
  style.textContent = `
    @media (min-width: 760px) {
      .z-marketplace { padding-top: 0; padding-bottom: 94px; }
      .z-marketplace .z-bottom-nav {
        top: auto; bottom: 0; left: 0; right: 0;
        justify-content: center; gap: 22px;
        padding: 10px 20px calc(10px + env(safe-area-inset-bottom));
        border-top: 1px solid var(--border, #e4ebe7); border-bottom: 0;
        box-shadow: 0 -6px 22px rgba(0,0,0,.07);
        backdrop-filter: blur(16px);
      }
      .z-marketplace .z-nav-item {
        flex: 0 0 118px; min-height: 56px;
        flex-direction: row; gap: 9px; font-size: 12px;
      }
      .z-marketplace .z-nav-icon { width: 34px; height: 32px; }
      .z-marketplace .z-home-header { top: 0; }
    }
    @media (max-width: 759px) {
      .z-marketplace { padding-top: 0; }
      .z-marketplace .z-bottom-nav { top: auto; bottom: 0; }
      .z-marketplace .z-home-header { top: 0; }
    }
    .z-marketplace .z-bottom-nav {
      position: fixed; z-index: 180; left: 0; right: 0; bottom: 0;
      width: 100%; display: grid !important; grid-template-columns: repeat(6, minmax(0, 1fr)) !important;
      justify-content: stretch; justify-items: stretch; gap: 3px;
      padding: 7px 7px calc(7px + env(safe-area-inset-bottom));
      border: 1px solid color-mix(in srgb, var(--border, #e4ebe7) 88%, transparent);
      border-radius: 20px 20px 0 0;
      background: color-mix(in srgb, var(--surface, #fff) 94%, transparent);
      box-shadow: 0 -8px 28px rgba(12,48,31,.12);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
    }
    @media (max-width: 759px) {
      .z-marketplace { padding-bottom: calc(88px + env(safe-area-inset-bottom)); }
      .z-marketplace .z-bottom-nav .z-nav-item { min-width: 0; width: 100%; flex: none !important; padding-left: 1px; padding-right: 1px; font-size: 9px; }
      .z-marketplace .z-bottom-nav .z-nav-icon { width: 34px; }
    }
    .z-marketplace .z-nav-item {
      min-height: 58px;
      gap: 4px;
      font-size: 10px;
      font-weight: 650;
      letter-spacing: .1px;
      transition: color .18s ease, transform .18s ease;
      -webkit-tap-highlight-color: transparent;
    }
    .z-marketplace .z-nav-item:active { transform: scale(.94); }
    .z-marketplace .z-nav-icon {
      width: 42px;
      height: 32px;
      border-radius: 12px;
      color: currentColor;
      transition: background .2s ease, color .2s ease, transform .2s ease;
    }
    .z-marketplace .z-nav-icon svg { width: 22px; height: 22px; }
    .z-marketplace .z-nav-item.active { color: var(--primary, #087a55); }
    .z-marketplace .z-nav-item.active .z-nav-icon {
      background: color-mix(in srgb, var(--primary, #087a55) 13%, transparent);
      color: var(--primary, #087a55);
      transform: translateY(-1px);
    }
    .z-marketplace .z-nav-item.active .z-nav-icon svg { stroke-width: 2.2; }
    .z-marketplace .z-nav-item:focus-visible {
      outline: 2px solid var(--primary, #087a55);
      outline-offset: -3px;
      border-radius: 12px;
    }
    .z-explore-discovery { max-width: 1100px; margin: 0 auto; }
    .z-explore-intro { padding: 8px 0 16px; }
    .z-explore-intro > span, .z-reels-eyebrow {
      color: var(--primary, #087a55); font-size: 10px; font-weight: 900; letter-spacing: 1.7px;
    }
    .z-explore-intro p { color: var(--text-muted); font-size: 13px; line-height: 1.55; margin-top: 5px; }
    .z-explore-block { margin: 22px 0; }
    .z-explore-block-head { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
    .z-explore-block-head h2 { font-size:16px; font-weight:900; }
    .z-explore-block-head small { color:var(--text-muted); font-size:11px; }
    .z-explore-categories-layout{display:grid;gap:18px}
    .z-explore-category-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    .z-explore-category-card{min-height:112px;aspect-ratio:1/1.05;position:relative;overflow:hidden;border:0;border-radius:15px;padding:0;background:var(--surface);color:#fff;text-align:left;cursor:pointer}
    .z-explore-category-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .z-explore-category-card:after{content:"";position:absolute;inset:35% 0 0;background:linear-gradient(transparent,rgba(0,0,0,.78))}
    .z-explore-category-card strong{position:absolute;z-index:1;left:9px;right:7px;bottom:10px;font-size:12px;line-height:1.2}
    .z-explore-category-card.active{outline:2px solid var(--primary);outline-offset:2px}
    .z-explore-all-list{display:grid;gap:9px}
    .z-explore-category-row-wrap{padding:9px 11px;border:1px solid var(--border);border-radius:14px;background:var(--surface)}
    .z-explore-category-row{display:flex;align-items:center;gap:11px;width:100%;border:0;background:transparent;color:var(--text);text-align:left;padding:0;cursor:pointer}
    .z-explore-category-row img{width:48px;height:48px;object-fit:cover;border-radius:11px;flex:none}
    .z-explore-category-row span:nth-child(2){display:grid;gap:3px;flex:1;min-width:0}
    .z-explore-category-row strong{font-size:13px;font-weight:850}
    .z-explore-category-row small{font-size:10px;color:var(--text-muted)}
    .z-explore-row-arrow{font-size:24px;color:var(--text-muted)}
    .z-explore-subcategory-chips{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0 0 59px}
    .z-explore-subcategory-node{display:grid;justify-items:start;gap:5px;min-width:0}
    .z-explore-subcategory-node>.z-explore-subcategory-chips{margin:2px 0 0 12px;padding-left:8px;border-left:1px solid var(--border)}
    .z-explore-subcategory-chips button{border:1px solid var(--border);border-radius:999px;padding:6px 9px;background:var(--background);color:var(--text);font-size:10px;font-weight:750;cursor:pointer}
    @media(min-width:700px){.z-explore-category-grid{grid-template-columns:repeat(6,minmax(0,1fr))}.z-explore-category-card{min-height:130px}}
    .z-explore-brand-grid { display:flex; flex-wrap:wrap; gap:8px; }
    .z-explore-brand-chip {
      border:1px solid var(--border); border-radius:999px; padding:9px 13px;
      background:var(--surface); color:var(--text); font-size:12px; font-weight:750;
      cursor:pointer; transition:border-color .18s ease, background .18s ease;
    }
    .z-explore-brand-chip:active { background:color-mix(in srgb,var(--primary) 10%,var(--surface)); border-color:var(--primary); }
    .z-explore-store-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
    .z-explore-store-card {
      display:flex; align-items:center; gap:10px; min-width:0; padding:11px;
      border:1px solid var(--border); border-radius:15px; background:var(--surface);
      color:var(--text); text-align:left; cursor:pointer;
    }
    .z-explore-store-logo {
      flex:0 0 44px; width:44px; height:44px; border-radius:13px; display:grid;
      place-items:center; overflow:hidden; background:var(--background); color:var(--primary);
      font-size:15px; font-weight:900;
    }
    .z-explore-store-logo img { width:100%; height:100%; object-fit:cover; }
    .z-explore-store-meta { min-width:0; display:flex; flex-direction:column; gap:4px; }
    .z-explore-store-meta strong { font-size:12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .z-explore-store-meta small { color:var(--text-muted); font-size:10px; }
    .z-explore-results[hidden] { display:none !important; }
    .z-reels-legacy-page { min-height:calc(100vh - 95px); padding:22px 17px 120px; display:grid; place-items:center; }
    .z-reels-empty { width:min(100%,480px); padding:30px 22px; border:1px solid var(--border); border-radius:24px; background:var(--surface); text-align:center; box-shadow:0 14px 35px rgba(0,0,0,.05); }
    .z-reels-mark { width:76px; height:76px; margin:0 auto 18px; display:grid; place-items:center; border-radius:24px; background:color-mix(in srgb,var(--primary) 11%,var(--surface)); color:var(--primary); }
    .z-reels-mark svg { width:36px; height:36px; }
    .z-reels-empty h1 { font-size:23px; margin:0 0 9px; }
    .z-reels-empty p { color:var(--text-muted); font-size:13px; line-height:1.65; margin:0 auto 18px; }
    .z-reels-explore { border:0; border-radius:12px; padding:12px 18px; background:var(--primary); color:#fff; font-weight:850; }
    @media(max-width:420px) {
      .z-explore-category-grid { gap:7px; }
      .z-explore-store-grid { grid-template-columns:1fr; }
      .z-marketplace .z-nav-item { font-size:9px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .z-marketplace .z-nav-item, .z-marketplace .z-nav-icon { transition:none; }
    }
  `;
  document.head.appendChild(style);
}

function renderBottomNavigation() {
  // The shared marketplace-navigation.js controller owns the single
  // Universal Navigation bar across Home and standalone marketplace pages.
  // Reels remains full-screen and independent.
  return "";
}

// --------------------------------------------
// 23. NAVIGATION EVENTS
// --------------------------------------------

function bindNavigation() {
  const app = homeState.app;
  if (!app || app.dataset.navigationBound === "1") return;
  app.dataset.navigationBound = "1";
  if (!window.__zuneUniversalNavBadgeBound) {
    window.__zuneUniversalNavBadgeBound = true;
    window.addEventListener("zune:navigation-badge", event => {
      const detail = event.detail || {};
      const badge = document.querySelector('.z-main-marketplace-nav [data-nav-badge="' + String(detail.destination || "") + '"]');
      if (!badge) return;
      const count = Math.max(0, Math.floor(Number(detail.count) || 0));
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.hidden = count === 0;
    });
  }
  app.addEventListener("click", event => {
    const button = event.target.closest("[data-nav]");
    if (!button || !app.contains(button)) return;
    event.preventDefault();
    const page = button.dataset.nav;
    if (!page) return;
    if (page === homeState.activeTab) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (page === "home" || page === "explore") void loadProducts(true);
      if (page === "stores") void loadMarketplaceStores();
      return;
    }

    // Account is a dedicated standalone page.
    if (page === "me") {
      window.location.assign("./account.html");
      return;
    }
    if (page === "tracking") {
      window.location.assign("./tracking.html");
      return;
    }
    if (page === "wallet") {
      void renderMarketplacePage("wallet");
      return;
    }
    if (page === "delivery") {
      window.location.assign("./delivery.html");
      return;
    }
    if (page !== "live" && window.location.pathname.endsWith("/live.html")) {
      window.location.assign("./index.html?tab=" + encodeURIComponent(page));
      return;
    }
    void renderMarketplacePage(page);
  });
}

// --------------------------------------------
// 24. INFINITE SCROLL
// --------------------------------------------

function observeInfiniteScroll() {
  if (homeState.observer) {
    homeState.observer.disconnect();
    homeState.observer = null;
  }

  const trigger = document.getElementById("z-scroll-trigger");

  if (!trigger || !("IntersectionObserver" in window)) {
    return;
  }

  homeState.observer = new IntersectionObserver(entries => {
    const entry = entries[0];

    const now=Date.now();
    if (
      entry.isIntersecting &&
      !homeState.loading &&
      homeState.hasMore &&
      !homeState.loadError &&
      now-homeState.lastInfiniteLoadAt>=900
    ) {
      homeState.lastInfiniteLoadAt=now;
      loadProducts(false);
    }

  }, {
    root: null,
    rootMargin: "140px 0px",
    threshold: 0
  });

  homeState.observer.observe(trigger);
}

// --------------------------------------------
// 25. EXPLORE PAGE
// --------------------------------------------

function categoryImage(category, index = 0) {
  const storedImage = String(category?.image_url || "").trim();
  if (/^https?:\/\//i.test(storedImage)) return storedImage;
  const name = String(category?.name || category || "").toLowerCase();
  const photoRules = [
    [/fashion|clothing|apparel|nguo|mavazi/i, "photo-1483985988355-763728e1935b"],
    [/electronic|simu|phone|computer|kompyuta|gadget|tv/i, "photo-1511707171634-5f897ff02aa9"],
    [/beauty|makeup|cosmetic|urembo|skincare|ngozi/i, "photo-1596462502278-27bfdc403348"],
    [/home|nyumbani|samani|furniture|kitchen|jikoni|decor/i, "photo-1600210492486-724fe5c67fb0"],
    [/shoe|viatu|sneaker|boot|sandal/i, "photo-1542291026-7eec264c27ff"],
    [/food|vyakula|grocery|chakula|matunda|mboga/i, "photo-1542838132-92c53300491e"],
    [/sport|fitness|mazoezi|gym/i, "photo-1461896836934-ffe607ba8211"],
    [/accessor|watch|saa|bag|mkoba|jewelry|jewellery/i, "photo-1523275335684-37898b6baf30"],
    [/baby|mtoto|kids|watoto|toy|chezea/i, "photo-1516627145497-ae6968895b74"],
    [/book|kitabu|stationery|school|elimu/i, "photo-1507842217343-583bb7270b66"],
    [/car|auto|gari|motor|pikipiki|spare/i, "photo-1503376780353-7e6692767b70"],
    [/health|afya|medical|dawa/i, "photo-1576091160399-112ba8d25d1d"]
  ];
  const matched = photoRules.find(([pattern]) => pattern.test(name));
  const fallback = [
    "photo-1523275335684-37898b6baf30",
    "photo-1529139574466-a303027c1d8b",
    "photo-1490481651871-ab68de25d43d",
    "photo-1542291026-7eec264c27ff",
    "photo-1511707171634-5f897ff02aa9",
    "photo-1600210492486-724fe5c67fb0",
    "photo-1596462502278-27bfdc403348",
    "photo-1542838132-92c53300491e"
  ];
  const photoId = matched ? matched[1] : fallback[index % fallback.length];
  return "https://images.unsplash.com/" + photoId + "?auto=format&fit=crop&w=520&q=82";
}

function renderReelsPage() {
  return renderZuneReelsPage();
}

function bindReelsEvents() {
  bindZuneReelsPage({
    root: homeState.app,
    db: supabase,
    user: homeState.user,
    language: language(),
    onCart: () => renderMarketplacePage("cart"),
    onExplore: () => renderMarketplacePage("explore"),
    onBack: () => renderMarketplacePage("home"),
    onOpenProduct: product => openProductDetails(product),
    onAddToCart: product => addToCart(String(product.id), product, null, 1)
  }).catch(error => {
    console.error("ZUNE Reels could not initialize:", error);
    const host = homeState.app?.querySelector("#z-reels-feed");
    if (host) host.innerHTML = '<section class="z-reels-empty"><h2>Reels hazijafunguka</h2><p>Tafadhali jaribu tena.</p><button type="button" data-reels-retry>Jaribu tena</button></section>';
  });
}

function renderExploreCategoryChildren(parentId, ancestors = new Set()) {
  const parentKey = String(parentId);
  if (ancestors.has(parentKey)) return "";
  const nextAncestors = new Set(ancestors);
  nextAncestors.add(parentKey);
  const children = (homeState.categoryTree || []).filter(item => String(item.parent_id) === parentKey);
  if (!children.length) return "";
  return `<div class="z-explore-subcategory-chips">${children.map(child => `
    <div class="z-explore-subcategory-node">
      <button type="button" data-category="${safe(child.name)}" data-category-id="${safe(child.id)}">${safe(child.name)}</button>
      ${renderExploreCategoryChildren(child.id, nextAncestors)}
    </div>
  `).join("")}</div>`;
}

function renderCategoryChildren(parentId) {
  const children = (homeState.categoryTree || []).filter(item => String(item.parent_id) === String(parentId));
  if (!children.length) return "";
  return `<div class="z-category-subcategory-list z-category-tree-children">${children.map(child => `
    <div class="z-category-tree-node">
      <button type="button" class="z-category-subcategory zune-subcategory-card" data-category-page="${safe(child.name)}" data-category-page-id="${safe(child.id)}" data-category-name="${safe(child.name.toLowerCase())}">
        <span class="zune-subcategory-icon" aria-hidden="true">${category3DIcon(child.name)}</span><span>${safe(child.name)}</span><span class="zune-subcategory-arrow" aria-hidden="true">↗</span>
      </button>
      ${renderCategoryChildren(child.id)}
    </div>
  `).join("")}</div>`;
}

function renderCategoriesPage() {
  const categories = homeState.categories || [];
  const sw = language()==="sw";
  return `
    <section class="z-home z-all-categories-page zune-category-explorer">
      <header class="z-home-header">
        <div class="z-home-top">
          <div class="z-home-brand"><div class="zune-logo">ⓏⓊⓃⒺ</div></div>
          <div class="z-home-actions">
            <button type="button" class="z-icon-button" data-open-cart aria-label="${tx("cart")}">${zIcon("cart")}<span class="z-cart-badge" data-cart-count hidden>0</span></button>
            <button type="button" class="z-all-categories" data-back-home>← ${tx("explore")}</button>
          </div>
        </div>
        <label class="z-search-box z-category-search">
          ${zIcon("search")}
          <input id="z-all-categories-search" type="search" placeholder="${sw?"Tafuta kundi au bidhaa...":"Search categories or products..."}">
        </label>
      </header>
      <main class="z-home-content">
        <div class="z-category-page-intro zune-category-hero">
          <span>ZUNE • DISCOVERY</span>
          <h1 class="z-page-title">${sw?"Gundua Makundi":"Explore Categories"}</h1>
          <p>${sw?"Chunguza makundi, fungua aina ndogo na upate bidhaa zinazokufaa.":"Explore departments, browse subcategories and find products that fit your needs."}</p>
          <div class="zune-category-hero-meta"><b>${categories.length} ${sw?"makundi makuu":"main categories"}</b><span>3D COLLECTION</span></div>
        </div>
        <nav class="zune-category-quick-nav" aria-label="${sw?"Makundi":"Categories"}">
          ${categories.map(category=>`<button type="button" data-category-jump="${safe(category.id)}">${category3DIcon(category.name)}<span>${safe(category.name)}</span></button>`).join("")}
        </nav>
        <div class="z-categories-image-grid zune-category-explorer-grid" id="z-all-categories-grid">
          ${categories.map((category,index) => `
            <section class="z-category-group zune-category-group" id="z-category-group-${safe(category.id)}">
              <button type="button" class="z-category-image-card zune-category-explorer-card zune-category-tone-${index%6}" data-category-page="${safe(category.name)}" data-category-page-id="${safe(category.id)}" data-category-name="${safe(category.name.toLowerCase())}">
                <span class="zune-category-orb" aria-hidden="true"></span>
                <span class="z-category-image-icon zune-category-explorer-icon" aria-hidden="true">${category3DIcon(category.name)}</span>
                <span class="zune-category-card-text"><strong>${safe(category.name)}</strong><small>${(homeState.categoryTree||[]).filter(item=>String(item.parent_id)===String(category.id)).length} ${sw?"makundi madogo":"subcategories"}</small></span>
                <span class="z-category-image-arrow">↗</span>
              </button>
              <div class="z-category-subcategory-list zune-subcategory-grid">${renderCategoryChildren(category.id)}</div>
            </section>
          `).join("")}
        </div>
        ${categories.length ? "" : `<div class="zune-category-empty"><span>✦</span><h3>${sw?"Makundi yanapakia":"Categories are loading"}</h3><p>${sw?"Tafadhali subiri kidogo au jaribu tena.":"Please wait a moment or try again."}</p><button type="button" data-back-home>${sw?"Rudi nyumbani":"Back home"}</button></div>`}
      </main>
    </section>
  `;
}

function bindCategoriesPage() {
  document.querySelectorAll("[data-category-jump]").forEach(button => button.addEventListener("click",()=>{
    const target=document.getElementById("z-category-group-"+button.dataset.categoryJump);
    target?.scrollIntoView({behavior:"smooth",block:"start"});
  }));
  document.querySelectorAll("[data-category-page]").forEach(button => {
    button.addEventListener("click", async () => {
      homeState.selectedCategory = button.dataset.categoryPage || "";
      homeState.selectedCategoryId = button.dataset.categoryPageId || "";
      homeState.selectedVendor = "";
      homeState.search = "";
      homeState.page = 0;
      homeState.products = [];
      homeState.hasMore = true;
      await renderMarketplacePage("explore");
      await loadProducts(true);
    });
  });
  const search = document.getElementById("z-all-categories-search");
  search?.addEventListener("input", () => {
    const query = search.value.trim().toLowerCase();
    document.querySelectorAll(".z-category-group").forEach(group => {
      group.hidden = !group.textContent.toLowerCase().includes(query);
    });
  });
  document.querySelector("[data-back-home]")?.addEventListener("click", () => {
    renderMarketplacePage("explore");
  });
  document.querySelector("[data-open-cart]")?.addEventListener("click", () => renderMarketplacePage("cart"));
}

function renderStoresPage() {
  const sw=language()==="sw";
  return `
    <section class="z-home z-stores-directory z-stores-v2">
      <header class="z-home-header">
        <div class="z-home-top">
          <button type="button" class="z-icon-button" data-stores-back aria-label="${sw?"Rudi nyuma":"Back"}">←</button>
          <div class="z-home-brand"><div class="zune-logo">ⓏⓊⓃⒺ</div></div>
          <button type="button" class="z-icon-button" data-open-cart aria-label="${tx("cart")}">${zIcon("cart")}<span class="z-cart-badge" data-cart-count hidden>0</span></button>
        </div>
        <label class="z-search-box z-stores-search-box">${zIcon("search")}<input id="z-stores-search" type="search" placeholder="${sw?"Tafuta duka, category au eneo...":"Search stores, category or location..."}"></label>
      </header>
      <main class="z-home-content z-stores-content">
        <section class="z-store-status-section" aria-labelledby="z-store-status-title">
          <div class="z-stores-section-head"><div><span class="z-stores-eyebrow">ZUNE STORIES</span><h2 id="z-store-status-title">${sw?"Status za Maduka":"Store Status"}</h2></div><span class="z-stores-live-label"><i></i>${sw?"Saa 24":"24 HOURS"}</span></div>
          <div class="z-store-status-rail" id="z-store-status-rail"><div class="z-status-loading"><span class="z-status-ring">Z</span><small>${sw?"Inapakia status...":"Loading stories..."}</small></div></div>
        </section>
        <section class="z-stores-intro"><div><span class="z-stores-eyebrow">ZUNE MARKETPLACE</span><h1>${sw?"Gundua maduka":"Discover stores"}</h1><p>${sw?"Maduka bora, bidhaa na ofa sehemu moja.":"Discover trusted stores, products and offers in one place."}</p></div><span class="z-stores-intro-mark" aria-hidden="true">Z</span></section>
        <section class="z-stores-tools" aria-label="${sw?"Tafuta na chuja maduka":"Search and filter stores"}">
          <label class="z-stores-filter-field"><span>${sw?"Category":"Category"}</span><select id="z-stores-category"><option value="">${sw?"Makundi yote":"All categories"}</option></select></label>
          <label class="z-stores-filter-field"><span>${sw?"Eneo":"Location"}</span><input id="z-stores-location" type="search" placeholder="${sw?"Mf. Dar es Salaam":"e.g. Dar es Salaam"}"></label>
          <label class="z-stores-filter-field"><span>${sw?"Mpangilio":"Sort by"}</span><select id="z-stores-sort"><option value="verified">${sw?"Yaliyothibitishwa kwanza":"Verified first"}</option><option value="newest">${sw?"Mapya kwanza":"Newest first"}</option><option value="name">${sw?"Jina A–Z":"Name A–Z"}</option></select></label>
        </section>
        <div class="z-store-filter-tabs" role="group" aria-label="${sw?"Chuja maduka":"Filter stores"}">
          <button type="button" class="is-active" data-store-filter="all" aria-pressed="true">${sw?"Yote":"All"}</button>
          <button type="button" data-store-filter="verified" aria-pressed="false">${sw?"Verified":"Verified"}</button>
          <button type="button" data-store-filter="unverified" aria-pressed="false">${sw?"Bila badge":"Unverified"}</button>
        </div>
        <div class="z-stores-grid-heading"><div><span class="z-stores-eyebrow">${sw?"CHAGUO LA MADUKA":"STORE COLLECTION"}</span><strong>${sw?"Maduka yote":"All stores"}</strong></div><div class="z-stores-directory-count" id="z-stores-count"></div></div>
        <div class="z-stores-grid" id="z-stores-grid"><div class="z-empty-state">${sw?"Inapakia maduka...":"Loading stores..."}</div></div>
      </main>
    </section>`;
}

async function loadMarketplaceStores() {
  const host=homeState.app?.querySelector("#z-stores-grid");
  if(!host)return;
  try {
    const {data,error}=await supabase.from("stores").select("id,owner_id,store_name,description,category,verification_status,logo_url,cover_image_url,region,district,is_active,created_at").eq("is_active",true).order("store_name",{ascending:true}).limit(1000);
    if(error)throw error;
    homeState.marketplaceStores=data||[];
    const categorySelect=homeState.app?.querySelector("#z-stores-category");
    if(categorySelect){
      const categories=[...new Set(homeState.marketplaceStores.map(s=>String(s.category||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
      categorySelect.innerHTML='<option value="">'+(language()==="sw"?"Makundi yote":"All categories")+'</option>'+categories.map(c=>'<option value="'+safe(c)+'">'+safe(c)+'</option>').join("");
    }
    renderMarketplaceStores();
    void loadStoreStatusStories();
  } catch(error) {
    console.error("ZUNE stores directory:",error);
    host.innerHTML='<div class="z-empty-state" role="alert">'+(language()==="sw"?"Maduka hayakuweza kupakiwa. Tafadhali jaribu tena.":"Stores could not be loaded. Please try again.")+' <button type="button" data-stores-retry>'+(language()==="sw"?"Jaribu tena":"Retry")+'</button></div>';
  }
}

async function loadStoreStatusStories(){
  const host=homeState.app?.querySelector("#z-store-status-rail");
  if(!host)return;
  try{
    const {data,error}=await supabase.from("zune_store_statuses")
      .select("id,store_id,owner_id,media_url,media_type,caption,target_product_id,created_at,expires_at,stores!inner(store_name,logo_url,verification_status,is_active)")
      .eq("is_active",true).gt("expires_at",new Date().toISOString())
      .eq("stores.is_active",true).order("created_at",{ascending:false}).limit(80);
    if(error)throw error;
    const rows=data||[];
    const grouped=new Map();
    rows.forEach(row=>{const key=String(row.store_id);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(row);});
    if(!grouped.size){host.innerHTML='<div class="z-status-empty"><span class="z-status-empty-icon">◉</span><span>'+(language()==="sw"?"Status mpya za maduka zitaonekana hapa.":"New store stories will appear here.")+'</span></div>';return;}
    host.innerHTML=[...grouped.entries()].map(([storeId,items])=>{
      const first=items[0],store=first.stores||{},name=store.store_name||"ZUNE Store";
      const logo=store.logo_url||"";
      const initials=name.trim().split(/\\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
      return '<button type="button" class="z-store-status-item" data-open-store-status="'+safe(storeId)+'" data-status-owner="'+safe(first.owner_id)+'"><span class="z-status-avatar-ring"><span class="z-status-avatar">'+(logo?'<img src="'+safe(logo)+'" alt="" loading="lazy">':safe(initials||"Z"))+'</span></span><strong>'+safe(name)+'</strong></button>';
    }).join("");
    host.querySelectorAll("[data-open-store-status]").forEach(button=>button.addEventListener("click",()=>openStoreStatusViewer(grouped.get(button.dataset.openStoreStatus)||[])));
  }catch(error){
    console.info("ZUNE Store Status is not available yet:",error?.message||error);
    host.innerHTML='<div class="z-status-empty"><span class="z-status-empty-icon">◉</span><span>'+(language()==="sw"?"Status za maduka zitaonekana hapa.":"Store stories will appear here.")+'</span></div>';
  }
}

function openStoreStatusViewer(items){
  if(!items?.length)return;
  let index=0;
  const overlay=document.createElement("div");
  overlay.className="z-store-story-viewer z-status-card";
  const close=()=>overlay.remove();
  const render=()=>{
    const item=items[index],store=item.stores||{};
    const media=String(item.media_url||"");
    const isVideo=String(item.media_type||"").toLowerCase().includes("video");
    const productLink=item.target_product_id?'<a class="z-story-product-link" href="./index.html?product_id='+encodeURIComponent(item.target_product_id)+'">'+(language()==="sw"?"Tazama bidhaa":"View product")+' →</a>':"";
    overlay.innerHTML='<div class="z-story-progress">'+items.map((_,i)=>'<span class="'+(i<=index?"is-done":"")+'"></span>').join("")+'</div><button type="button" class="z-story-close" aria-label="Close">×</button><div class="z-story-head"><strong>'+safe(store.store_name||"ZUNE Store")+'</strong><small>'+(index+1)+' / '+items.length+'</small></div><div class="z-story-media">'+(isVideo?'<video src="'+safe(media)+'" autoplay playsinline controls></video>':'<img src="'+safe(media)+'" alt="'+safe(item.caption||"Store status")+'">')+'</div><div class="z-story-caption">'+safe(item.caption||"")+productLink+'</div><div class="z-story-controls"><button type="button" data-story-prev '+(index===0?"disabled":"")+' >‹</button><button type="button" data-story-next>'+(index===items.length-1?(language()==="sw"?"Funga":"Close"):"›")+'</button></div>';
    overlay.querySelector(".z-story-close")?.addEventListener("click",close);
    overlay.querySelector("[data-story-prev]")?.addEventListener("click",()=>{index=Math.max(0,index-1);render();});
    overlay.querySelector("[data-story-next]")?.addEventListener("click",()=>{if(index<items.length-1){index++;render();}else close();});
    const viewerUser=homeState.user?.id;
    if(viewerUser)void supabase.from("zune_store_status_views").upsert({status_id:item.id,viewer_id:viewerUser},{onConflict:"status_id,viewer_id",ignoreDuplicates:true});
    void bindStatusEngagement(overlay,item,store);
  };
  document.body.appendChild(overlay);render();
}

function renderMarketplaceStores(query="") {
  const host=homeState.app?.querySelector("#z-stores-grid");
  const count=homeState.app?.querySelector("#z-stores-count");
  if(!host)return;
  const needle=String(query||"").trim().toLowerCase();
  const filter=homeState.storeVerificationFilter||"all";
  const category=homeState.app?.querySelector("#z-stores-category")?.value||"";
  const location=String(homeState.app?.querySelector("#z-stores-location")?.value||"").trim().toLowerCase();
  const sort=homeState.app?.querySelector("#z-stores-sort")?.value||"verified";
  const stores=(homeState.marketplaceStores||[]).filter(store=>{
    const verified=["verified","approved"].includes(String(store.verification_status||"").toLowerCase());
    const matchesStatus=filter==="all"||(filter==="verified"&&verified)||(filter==="unverified"&&!verified);
    const matchesSearch=!needle||[store.store_name,store.category,store.region,store.district].some(value=>String(value||"").toLowerCase().includes(needle));
    const matchesCategory=!category||String(store.category||"")===category;
    const matchesLocation=!location||[store.region,store.district].some(value=>String(value||"").toLowerCase().includes(location));
    return matchesStatus&&matchesSearch&&matchesCategory&&matchesLocation;
  });
  stores.sort((a,b)=>{
    if(sort==="newest")return new Date(b.created_at||0)-new Date(a.created_at||0);
    if(sort==="name")return String(a.store_name||"").localeCompare(String(b.store_name||""));
    const av=["verified","approved"].includes(String(a.verification_status||"").toLowerCase())?1:0;
    const bv=["verified","approved"].includes(String(b.verification_status||"").toLowerCase())?1:0;
    return bv-av||String(a.store_name||"").localeCompare(String(b.store_name||""));
  });
  if(count)count.textContent=language()==="sw"?stores.length+" duka"+(stores.length===1?"":""):stores.length+" store"+(stores.length===1?"":"s");
  if(!stores.length){host.innerHTML='<div class="z-empty-state">'+(needle||category||location?(language()==="sw"?"Hakuna duka linalolingana na vichujio.":"No stores match these filters."):(language()==="sw"?"Bado hakuna maduka yaliyo tayari kuonekana.":"No active stores are available yet."))+'</div>';return;}
  host.innerHTML=stores.map(store=>{
    const name=store.store_name||"ZUNE Store";
    const initials=String(name).trim().split(/\\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase()||"Z";
    const logo=store.logo_url||"";
    const verified=["verified","approved"].includes(String(store.verification_status||"").toLowerCase());
    const locationText=[store.district,store.region].filter(Boolean).join(", ");
    const cover=store.cover_image_url||"";
    return '<button type="button" class="z-directory-store-card z-store-glass-card" data-explore-store="'+safe(store.owner_id)+'"><span class="z-directory-store-cover">'+(cover?'<img class="z-store-card-cover-image" src="'+safe(cover)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'<span class="z-directory-store-cover-mark" aria-hidden="true">'+zIcon("store")+'</span><span class="z-directory-store-logo">'+(logo?'<img src="'+safe(logo)+'" alt="" loading="lazy" onerror="this.remove()">':safe(initials))+'</span></span><span class="z-directory-store-info"><strong>'+safe(name)+(verified?'<span class="store-verified" aria-label="Verified Store" title="Verified Store">✓</span>':"")+'</strong><span class="z-store-verification '+(verified?"is-verified":"is-unverified")+'">'+(verified?(language()==="sw"?"Imethibitishwa":"Verified"):(language()==="sw"?"Haijathibitishwa":"Unverified"))+'</span><small>'+zIcon("map-pin")+' '+safe(locationText||(language()==="sw"?"Duka la ZUNE":"ZUNE Store"))+'</small><em class="z-directory-store-visit">'+(language()==="sw"?"Tembelea duka":"Visit store")+' '+zIcon("arrow-up-right")+'</em></span></button>';
  }).join("");
}

function bindStoresPage() {
  const search=homeState.app?.querySelector("#z-stores-search");
  const refresh=()=>renderMarketplaceStores(search?.value||"");
  search?.addEventListener("input",refresh);
  ["#z-stores-category","#z-stores-location","#z-stores-sort"].forEach(selector=>homeState.app?.querySelector(selector)?.addEventListener("input",refresh));
  ["#z-stores-category","#z-stores-location","#z-stores-sort"].forEach(selector=>homeState.app?.querySelector(selector)?.addEventListener("change",refresh));
  homeState.app?.querySelectorAll("[data-store-filter]").forEach(button=>button.addEventListener("click",()=>{
    homeState.storeVerificationFilter=button.dataset.storeFilter||"all";
    homeState.app?.querySelectorAll("[data-store-filter]").forEach(item=>{
      const active=item===button;item.classList.toggle("is-active",active);item.setAttribute("aria-pressed",String(active));
    });
    refresh();
  }));
  homeState.app?.querySelector("[data-stores-back]")?.addEventListener("click",()=>renderMarketplacePage("home"));
  homeState.app?.querySelector("[data-open-cart]")?.addEventListener("click",()=>renderMarketplacePage("cart"));
  homeState.app?.addEventListener("click",event=>{
    if(event.target.closest("[data-stores-retry]"))void loadMarketplaceStores();
    const button=event.target.closest("[data-explore-store]");
    if(button&&homeState.activeTab==="stores")void openStoreDetails(button.dataset.exploreStore);
  });
}

function renderExplorePage() {
  const categories = (homeState.categories || []);
  const brands = [...new Set((homeState.products || []).map(product => product.brand || product.brand_name).filter(Boolean).map(String))].slice(0, 12);
  const stores = (homeState.featuredStores || []).slice(0, 8);
  const showResults = Boolean(homeState.search.trim() || homeState.selectedCategory || homeState.selectedBrand);
  return `
    <section class="z-home z-explore-redesign">
      <header class="z-home-header">
        <div class="z-home-top">
          <div class="z-home-brand"><div class="zune-logo">ⓏⓊⓃⒺ</div></div>
          <div class="z-home-actions">
            <a class="z-icon-button z-home-notification-link" href="./notifications.html" aria-label="${language()==="sw"?"Arifa":"Notifications"}" title="${language()==="sw"?"Arifa":"Notifications"}">${zIcon("bellModern")}<span class="zune-bell-count" data-notification-count hidden>0</span></a>
            <button type="button" class="z-icon-button z-global-account" data-nav="me" aria-label="${language()==="sw"?"Akaunti":"Account"}" title="${language()==="sw"?"Akaunti":"Account"}">${zIcon("account")}</button>
          </div>
        </div>
        <label class="z-search-box z-explore-search-box">
          ${zIcon("search")}
          <input id="z-explore-search" type="search" placeholder="${language()==="sw"?"Tafuta bidhaa au jina la duka...":"Search products or stores..."}" value="${safe(homeState.search)}">
        </label>
      </header>
      <main class="z-home-content z-explore-discovery">
        <div class="z-explore-intro">
          <span>${language()==="sw"?"ZUNE DISCOVERY CENTER":"ZUNE DISCOVERY CENTER"}</span>
          <h1 class="z-page-title">${language()==="sw"?"Gundua Marketplace":"Explore Marketplace"}</h1>
          <p>${language()==="sw"?"Tafuta unachohitaji au chunguza makundi, brands na maduka yote sehemu moja.":"Search for what you need or browse categories, brands and stores in one place."}</p>
        </div>

        <section class="z-explore-block z-explore-categories-section">
          <div class="z-explore-block-head">
            <h2>${tx("categories")}</h2>
            <button type="button" class="z-explore-see-all" id="z-explore-see-all">${language()==="sw"?"Makundi yote":"All categories"} →</button>
          </div>
          <div id="z-explore-category-area" class="z-explore-categories-layout">
            <div class="z-explore-category-grid" aria-label="${language()==="sw"?"Makundi maarufu":"Popular categories"}">
              ${categories.slice(0, 6).map((category,index) => `
                <button type="button" class="z-explore-category-card ${String(homeState.selectedCategory)===String(category.name)?"active":""}" data-category="${safe(category.name)}" data-category-id="${safe(category.id)}">
                  <img src="${categoryImage(category,index)}" alt="${safe(category.name)}" loading="lazy" decoding="async">
                  <span class="z-explore-category-shade"></span><strong>${safe(category.name)}</strong>
                </button>
              `).join("")}
            </div>
            <div class="z-explore-all-list">
              ${categories.map((category,index) => {
                return `
                  <div class="z-explore-category-row-wrap">
                    <button type="button" class="z-explore-category-row ${String(homeState.selectedCategory)===String(category.name)?"active":""}" data-category="${safe(category.name)}" data-category-id="${safe(category.id)}">
                      <img src="${categoryImage(category,index)}" alt="" loading="lazy" decoding="async">
                      <span><strong>${safe(category.name)}</strong><small>${(homeState.categoryTree||[]).some(item=>String(item.parent_id)===String(category.id)) ? (language()==="sw"?"Ina makundi madogo":"Has subcategories") : (language()==="sw"?"Tazama bidhaa":"Browse products")}</small></span>
                      <span class="z-explore-row-arrow" aria-hidden="true">›</span>
                    </button>
                    ${renderExploreCategoryChildren(category.id)}
                  </div>`;
              }).join("")}
            </div>
          </div>
          ${categories.length ? "" : `<div class="z-empty-state">${language()==="sw"?"Makundi yataonekana hapa baada ya kupakiwa.":"Categories will appear here when loaded."}</div>`}
        </section>

        <section class="z-explore-block">
          <div class="z-explore-block-head"><h2>${language()==="sw"?"Chunguza Brands":"Discover Brands"}</h2><small>${language()==="sw"?"Kutoka bidhaa zilizopo":"From available products"}</small></div>
          <div class="z-explore-brand-grid" id="z-explore-brand-area">
            ${brands.map(brand => `<button type="button" class="z-explore-brand-chip" data-brand="${safe(brand)}">${safe(brand)}</button>`).join("")}
          </div>
          ${brands.length ? "" : `<div class="z-empty-state">${language()==="sw"?"Brands zitaonekana kadri bidhaa zenye taarifa za brand zinavyopakiwa.":"Brands will appear as products with brand information load."}</div>`}
        </section>

        <section class="z-explore-block">
          <div class="z-explore-block-head"><h2>${language()==="sw"?"Gundua Maduka":"Discover Stores"}</h2><small>${language()==="sw"?"Maduka ya Marketplace":"Marketplace stores"}</small></div>
          <div class="z-explore-store-grid" id="z-explore-store-area">
            ${stores.map(store => {
              const name = store.store_name || (language()==="sw"?"Duka la ZUNE":"ZUNE Store");
              const logo = store.logo_url || store.store_logo_url || store.logo || "";
              const initials = String(name).trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase() || "Z";
              return `<button type="button" class="z-explore-store-card" data-explore-store="${safe(store.owner_id)}">
                <span class="z-explore-store-logo">${logo ? `<img src="${safe(logo)}" alt="" loading="lazy" onerror="this.remove()">` : safe(initials)}</span>
                <span class="z-explore-store-meta"><strong>${safe(name)}</strong><small>${safe([store.district,store.region].filter(Boolean).join(", ") || (language()==="sw"?"Fungua duka":"Open store"))}</small></span>
              </button>`;
            }).join("")}
          </div>
          ${stores.length ? "" : `<div class="z-empty-state">${language()==="sw"?"Maduka yataonekana baada ya taarifa za wauzaji kupakiwa.":"Stores will appear as seller information loads."}</div>`}
        </section>

        <section class="z-explore-block z-explore-results" id="z-explore-results" ${showResults ? "" : "hidden"}>
          <div class="z-explore-block-head"><h2>${language()==="sw"?"Matokeo ya utafutaji":"Search results"}</h2><button type="button" class="z-explore-see-all" id="z-explore-clear">${language()==="sw"?"Futa":"Clear"}</button></div>
          <div id="z-explore-store-results"></div>
          <div id="z-product-area">${homeState.products.length ? `<div class="z-product-grid">${homeState.products.map(productCard).join("")}</div>` : ""}</div>
          <div class="z-load-status" id="z-load-status"></div><div id="z-scroll-trigger"></div>
        </section>
      </main>
    </section>
  `;
}

// --------------------------------------------
function renderHomeCollectionPage(){
  const sw=language()==="sw";
  const labels={
    "featured-stores":sw?"Maduka maarufu":"Featured stores",
    "new-arrivals":sw?"Bidhaa mpya":"New arrivals",
    "flash-deals":sw?"Ofa za muda maalumu":"Flash deals",
    "recommended":sw?"Imependekezwa kwako":"Recommended for you",
    "best-sellers":sw?"Bidhaa zinazouzwa zaidi":"Best sellers",
    "popular-products":sw?"Bidhaa maarufu":"Popular products",
    "trending-products":sw?"Bidhaa zinazovuma":"Trending products",
    "top-rated":sw?"Bidhaa zilizokadiriwa vizuri":"Top rated products"
  };
  const title=labels[homeState.homeCollection]|| (sw?"Bidhaa zote":"All products");
  return '<section class="z-home z-explore-redesign"><header class="z-home-header"><div class="z-home-top"><button type="button" class="z-explore-see-all" data-collection-back>← '+(sw?"Nyumbani":"Home")+'</button><h1 class="z-page-title">'+title+'</h1></div></header><main class="z-home-content"><section class="z-explore-block z-explore-results"><div class="z-explore-block-head"><h2>'+title+'</h2><span>'+ (sw?"Bidhaa zinazohusiana":"Matching products") +'</span></div><div id="z-product-area">'+(homeState.products.length?renderProductCards(homeState.products):'<div class="z-empty-state">'+(sw?"Inapakia bidhaa...":"Loading products...")+'</div>')+'</div><div class="z-load-status" id="z-load-status"></div><div id="z-scroll-trigger"></div></section></main></section>';
}
function bindHomeCollectionEvents(){
  document.querySelector("[data-collection-back]")?.addEventListener("click",()=>{homeState.homeCollection="";renderMarketplacePage("home");});
  const host=document.getElementById("z-product-area");
  if(host)bindProductCards(host);
  observeInfiniteScroll();
}
\n// 26. EXPLORE EVENTS
// --------------------------------------------

function bindExploreEvents() {
  const categoryArea = document.getElementById("z-explore-category-area");
  const results = document.getElementById("z-explore-results");
  const storeResults = document.getElementById("z-explore-store-results");
  let storeSearchRequest = 0;
  const revealResults = () => { if (results) results.hidden = false; };
  const searchStores = async query => {
    const request = ++storeSearchRequest;
    if (!storeResults) return;
    if (!query) { storeResults.innerHTML = ""; return; }
    try {
      const { data, error } = await supabase.from("stores")
        .select("owner_id,store_name,verification_status,logo_url,region,district")
        .ilike("store_name", "%" + query.replace(/[,%()]/g, " ") + "%")
        .limit(8);
      if (request !== storeSearchRequest) return;
      if (error) throw error;
      const matches = data || [];
      storeResults.innerHTML = matches.length ? `
        <section class="z-explore-block">
          <div class="z-explore-block-head"><h2>${language()==="sw"?"Maduka yanayolingana":"Matching stores"}</h2></div>
          <div class="z-explore-store-grid">${matches.map(store => {
            const name = store.store_name || (language()==="sw"?"Duka la ZUNE":"ZUNE Store");
            const initials = String(name).trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase() || "Z";
            const logo = store.logo_url || "";
            return `<button type="button" class="z-explore-store-card" data-explore-store="${safe(store.owner_id)}">
              <span class="z-explore-store-logo">${logo ? `<img src="${safe(logo)}" alt="" loading="lazy" onerror="this.remove()">` : safe(initials)}</span>
              <span class="z-explore-store-meta"><strong>${safe(name)}</strong><small>${safe([store.district,store.region].filter(Boolean).join(", ") || "ZUNE Store")}</small></span>
            </button>`;
          }).join("")}</div>
        </section>` : "";
      storeResults.querySelectorAll("[data-explore-store]").forEach(button => button.addEventListener("click", () => openStoreDetails(button.dataset.exploreStore)));
    } catch (error) {
      console.warn("ZUNE Explore store search unavailable:", error.message);
      if (request === storeSearchRequest) storeResults.innerHTML = "";
    }
  };
  categoryArea?.querySelectorAll("[data-category]").forEach(button => {
    button.addEventListener("click", async () => {
      homeState.selectedCategory = button.dataset.category || "";
      homeState.selectedCategoryId = button.dataset.categoryId || "";
      homeState.selectedBrand = "";
      homeState.selectedVendor = "";
      homeState.search = "";
      homeState.products = [];
      homeState.page = 0;
      homeState.hasMore = true;
      revealResults();
      if (storeResults) storeResults.innerHTML = "";
      const input = document.getElementById("z-explore-search");
      if (input) input.value = "";
      await loadProducts(true);
      categoryArea.querySelectorAll("[data-category]").forEach(item => item.classList.toggle("active", item.dataset.category === homeState.selectedCategory));
    });
  });
  document.getElementById("z-explore-see-all")?.addEventListener("click", () => renderMarketplacePage("categories"));
  document.querySelectorAll("[data-brand]").forEach(button => {
    button.addEventListener("click", async () => {
      homeState.selectedBrand = button.dataset.brand || "";
      homeState.selectedCategory = "";
      homeState.selectedCategoryId = "";
      homeState.selectedVendor = "";
      homeState.search = "";
      homeState.products = [];
      homeState.page = 0;
      homeState.hasMore = true;
      revealResults();
      if (storeResults) storeResults.innerHTML = "";
      const input = document.getElementById("z-explore-search");
      if (input) input.value = "";
      await loadProducts(true);
    });
  });
  document.querySelectorAll("[data-explore-store]").forEach(button => {
    button.addEventListener("click", () => openStoreDetails(button.dataset.exploreStore));
  });
  document.querySelector("[data-open-cart]")?.addEventListener("click", () => renderMarketplacePage("cart"));
  document.getElementById("z-explore-clear")?.addEventListener("click", async () => {
    homeState.selectedCategory = "";
      homeState.selectedCategoryId = "";
    homeState.selectedBrand = "";
    homeState.selectedVendor = "";
    homeState.search = "";
    homeState.products = [];
    homeState.page = 0;
    homeState.hasMore = true;
    const input = document.getElementById("z-explore-search");
    if (input) input.value = "";
    if (results) results.hidden = true;
    if (storeResults) storeResults.innerHTML = "";
    storeSearchRequest++;
    await loadProducts(true);
  });
  const input = document.getElementById("z-explore-search");
  if (input) {
    let searchTimeout;
    input.addEventListener("input", () => {
      clearTimeout(searchTimeout);
      homeState.search = input.value.trim();
      homeState.selectedCategory = "";
      homeState.selectedCategoryId = "";
      homeState.selectedBrand = "";
      if (homeState.search) revealResults();
      else if (results) results.hidden = true;
      searchTimeout = setTimeout(async () => {
        homeState.products = [];
        homeState.page = 0;
        homeState.hasMore = true;
        if (homeState.search) {
          await Promise.all([loadProducts(true), searchStores(homeState.search)]);
        } else {
          storeSearchRequest++;
          if (storeResults) storeResults.innerHTML = "";
        }
      }, 450);
    });
  }
  updateProductArea();
  updateLoadStatus();
}

// --------------------------------------------
// MWISHO WA SEHEMU YA 3/4
// SEHEMU YA 4/4 ITAENDELEA HAPA CHINI
// --------------------------------------------
// ============================================
// ZUNE MARKETPLACE 2.0
// HOME.JS — SEHEMU YA 4/4
// ============================================

// --------------------------------------------
// 27. CART PAGE
// --------------------------------------------

function renderCartPage() {
  if (!cartModule) return `<section class="z-cart-loading" role="status" aria-live="polite"><div class="z-cart-brand-loader" aria-hidden="true"><span style="--i:0">Ⓩ</span><span style="--i:1">Ⓤ</span><span style="--i:2">Ⓝ</span><span style="--i:3">Ⓔ</span></div></section>`;
  return cartModule.renderCartPage({
    cart: homeState.cart,
    products: homeState.cartProducts,
    language: language(),
    loading: homeState.cartProductsLoading,
    error: homeState.cartProductsError
  });
}

function bindCartEvents() {
  if (!cartModule) return;
  cartModule.bindCartEvents(document, {
    onQuantityChange: (productId, change) => {
      changeCartQuantity(productId, change);
      renderMarketplacePage("cart");
    },
    onRemove: productId => {
      removeCartItem(productId);
      renderMarketplacePage("cart");
    },
    onRemoveSelected: selectedKeys => {
      const selected = new Set(selectedKeys || []);
      homeState.cart = homeState.cart.filter(item => !selected.has(homeCartItemKey(item)));
      saveCart();
      homeState.cartProductsKey = "";
      renderMarketplacePage("cart");
    },
    onSelectionChange: () => {},
    onContinueShopping: () => renderMarketplacePage("home"),
    onCheckout: selectedKeys => {
      const selected = Array.isArray(selectedKeys) ? selectedKeys : [];
      if (!selected.length) { window.alert(language() === "en" ? "Select at least one item to continue." : "Chagua angalau bidhaa moja kuendelea."); return; }
      sessionStorage.setItem("zune_checkout_selected_items:" + homeState.user.id, JSON.stringify(selected));
      window.location.assign("./checkout.html");
    },
    onRetry: () => {
      homeState.cartProductsKey = "";
      homeState.cartProductsLoading = false;
      homeState.cartProductsError = false;
      renderMarketplacePage("cart");
    }
  });

  const key = homeState.cart.map(item => homeCartItemKey(item)).sort().join("|");
  if (key === homeState.cartProductsKey || homeState.cartProductsLoading) return;

  homeState.cartProductsLoading = true;
  homeState.cartProductsError = false;
  cartModule.loadCartProducts(homeState.cart).then(products => {
    homeState.cartProducts = products;
    homeState.cartProductsKey = key;
  }).catch(error => {
    console.error("ZUNE cart products error:", error);
    homeState.cartProductsError = true;
    homeState.cartProductsKey = key;
  }).finally(() => {
    homeState.cartProductsLoading = false;
    if (homeState.activeTab === "cart") renderMarketplacePage("cart");
  });
}

// --------------------------------------------
// LIVE SHOPPING — MARKETPLACE PAGE
// --------------------------------------------

function ensureLiveShoppingStyles() {
  if (document.getElementById("zune-live-shopping-page-styles")) return;
  const style = document.createElement("style");
  style.id = "zune-live-shopping-page-styles";
  style.textContent = `
    .z-live-page{max-width:1180px;margin:0 auto;padding:20px 15px 125px}
    .z-live-hero{position:relative;overflow:hidden;padding:26px 22px;border-radius:24px;background:radial-gradient(circle at 85% 15%,rgba(255,255,255,.2),transparent 32%),linear-gradient(135deg,#062f25,#087a55 58%,#0b9a68);color:#fff;box-shadow:0 16px 35px rgba(5,75,48,.2)}
    .z-live-kicker{display:inline-flex;align-items:center;gap:7px;padding:7px 11px;border:1px solid #ffffff55;border-radius:999px;background:#ffffff18;font-size:10px;font-weight:900;letter-spacing:1.4px}
    .z-live-pulse{width:8px;height:8px;border-radius:50%;background:#ff4b55;box-shadow:0 0 0 5px #ff4b5530}
    .z-live-hero h1{margin:15px 0 8px;font-size:clamp(27px,5vw,42px);font-weight:950;line-height:1.08;letter-spacing:-1px;color:#fff}
    .z-live-hero p{max-width:560px;color:#e0f3e9;font-size:13px;line-height:1.6}
    .z-live-section{margin-top:24px}
    .z-live-section-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
    .z-live-section-head h2{font-size:17px;font-weight:900}
    .z-live-section-head span{color:var(--text-muted);font-size:10px;font-weight:800;letter-spacing:1px}
    .z-live-empty{display:flex;align-items:center;gap:14px;padding:18px;border:1px solid var(--border);border-radius:18px;background:var(--surface);box-shadow:var(--shadow)}
    .z-live-empty-icon{width:48px;height:48px;flex:0 0 48px;display:grid;place-items:center;border-radius:15px;background:color-mix(in srgb,var(--primary) 10%,var(--surface));color:var(--primary);font-size:23px}
    .z-live-empty strong{display:block;margin-bottom:4px;font-size:13px}
    .z-live-empty p{color:var(--text-muted);font-size:11px;line-height:1.5}
    .z-live-page .z-live-tabs{display:flex;gap:8px;overflow:auto;padding:2px 0 5px}
    .z-live-page .z-live-tab{flex:0 0 auto;padding:9px 13px;border:1px solid var(--border);border-radius:999px;background:var(--surface);color:var(--text);font-size:11px;font-weight:800}
    .z-live-page .z-live-tab.active{border-color:var(--primary);background:var(--primary);color:#fff}
    .z-live-refresh{margin-top:12px;padding:11px 16px;border:1px solid #ffffff55;border-radius:12px;background:#ffffff1c;color:#fff;font-size:12px;font-weight:900;cursor:pointer;backdrop-filter:blur(10px)}
    .z-live-refresh:hover{background:#ffffff30;transform:translateY(-1px)}
    .z-live-broadcast-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:14px}
    .z-live-broadcast-card{min-width:0;overflow:hidden;padding:16px;border:1px solid var(--border);border-radius:20px;background:linear-gradient(145deg,var(--surface),color-mix(in srgb,var(--surface) 90%,var(--primary) 10%));box-shadow:var(--shadow);transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease}
    .z-live-broadcast-card:hover{transform:translateY(-3px);border-color:color-mix(in srgb,var(--primary) 45%,var(--border));box-shadow:0 14px 30px rgba(0,0,0,.09)}
    .z-live-card-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}
    .z-live-status{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:999px;background:color-mix(in srgb,var(--primary) 10%,var(--surface));color:var(--primary);font-size:9px;font-weight:950;letter-spacing:.6px}
    .z-live-status.is-live{background:#e9233d18;color:#e9233d}
    .z-live-status.is-past{background:color-mix(in srgb,var(--text-muted) 12%,var(--surface));color:var(--text-muted)}
    .z-live-card-date{color:var(--text-muted);font-size:10px;font-weight:700;text-align:right}
    .z-live-broadcast-card h3{margin:0 0 6px;color:var(--text);font-size:16px;font-weight:900;line-height:1.35}
    .z-live-store-name{margin:0 0 8px;color:var(--primary);font-size:11px;font-weight:850}
    .z-live-description{margin:0 0 12px;color:var(--text-muted);font-size:11px;line-height:1.55}
    .z-live-card-actions{display:flex;align-items:center;gap:8px;margin-top:14px}
    .z-live-watch-button{width:100%;padding:11px 14px;border:0;border-radius:12px;background:var(--primary);color:#fff;font-size:11px;font-weight:900;cursor:pointer;box-shadow:0 7px 16px color-mix(in srgb,var(--primary) 22%,transparent)}
    .z-live-watch-button:hover{filter:brightness(1.08);transform:translateY(-1px)}
    .z-live-player-panel{margin:22px 0;padding:16px;border:1px solid var(--border);border-radius:22px;background:var(--surface);box-shadow:var(--shadow)}
    .z-live-player-panel>.z-live-section-head h2{font-size:19px;font-weight:950}
    #z-live-close-player{padding:8px 11px;border:1px solid var(--border);border-radius:10px;background:var(--surface);color:var(--text);font-weight:800}
    .z-live-video-wrap{position:relative;width:100%;overflow:hidden;aspect-ratio:16/9;border-radius:16px;background:#050807;box-shadow:0 12px 30px rgba(0,0,0,.2)}
    .z-live-video-wrap iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
    .z-live-player-store{margin:12px 0 4px;color:var(--text-muted);font-size:12px}
    .z-live-pinned-products{margin-top:16px;padding-top:14px;border-top:1px solid var(--border)}
    .z-live-pinned-products>strong{display:block;margin-bottom:10px;font-size:12px;font-weight:900}
    .z-live-product-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:9px}
    .z-live-product{display:flex;align-items:center;gap:10px;min-width:0;padding:9px;border:1px solid var(--border);border-radius:14px;background:var(--surface)}
    .z-live-product>img{width:54px;height:54px;flex:0 0 54px;object-fit:cover;border-radius:10px;background:var(--border)}
    .z-live-product-info{display:flex;flex:1;flex-direction:column;gap:4px;min-width:0}
    .z-live-product-info b{overflow:hidden;color:var(--text);font-size:11px;text-overflow:ellipsis;white-space:nowrap}
    .z-live-product-info span{color:var(--primary);font-size:11px;font-weight:900}
    .z-live-product>button{width:32px;height:32px;flex:0 0 32px;border:0;border-radius:10px;background:var(--primary);color:#fff;font-size:20px;font-weight:900}
    .z-live-feed-error{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:14px 0;padding:13px;border:1px solid #e5484d55;border-radius:14px;background:#e5484d0c;color:var(--text);font-size:11px}
    .z-live-feed-error button{padding:8px 11px;border:0;border-radius:9px;background:var(--primary);color:#fff;font-weight:850}
    @media(max-width:520px){.z-live-page{padding:14px 12px 110px}.z-live-hero{padding:22px 17px;border-radius:20px}.z-live-player-panel{padding:11px;border-radius:17px}.z-live-broadcast-grid{grid-template-columns:1fr}.z-live-broadcast-card{padding:14px}}
    .z-live-player-meta{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0 16px;color:var(--text-muted);font-size:12px}
    .z-live-player-meta strong{color:var(--text);font-weight:900}
    .z-live-viewer-controls{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
    .z-live-viewer-controls button{border:1px solid var(--border);border-radius:999px;padding:9px 13px;background:var(--surface);color:var(--text);font-size:12px;font-weight:850;cursor:pointer}
    .z-live-viewer-controls button.primary{background:var(--primary);border-color:var(--primary);color:#fff}
    .z-live-viewer-controls button.liked{background:#fff0f3;border-color:#ef476f;color:#d62958}
    .z-live-swipe-hint{margin:5px 0 0;color:var(--text-muted);font-size:10px;text-align:center}
    .z-live-mini-player{position:fixed;z-index:9998;right:14px;bottom:88px;width:min(310px,calc(100vw - 28px));padding:9px;border:1px solid var(--border);border-radius:16px;background:var(--surface);box-shadow:0 18px 48px #0005}
    .z-live-mini-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px;font-size:11px}
    .z-live-mini-head>div{display:flex;gap:5px}
    .z-live-mini-head button{width:28px;height:26px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-weight:900}
    .z-live-mini-video{position:relative;aspect-ratio:16/9;overflow:hidden;border-radius:10px;background:#050505}
    .z-live-mini-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
    .z-live-gift-count{font-size:10px;color:var(--primary);font-weight:900}
    .z-live-video-wrap{touch-action:pan-y}
    .z-live-chat-panel{margin:18px 0;padding:14px;border:1px solid var(--border);border-radius:18px;background:var(--surface);box-shadow:var(--shadow)}
    .z-live-chat-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
    .z-live-chat-head h3{font-size:15px;font-weight:900}
    .z-live-chat-head span,.z-live-chat-note{color:var(--text-muted);font-size:10px}
    .z-live-chat-desktop iframe{display:block;width:100%;height:430px;border:0;border-radius:12px;background:#fff}
    .z-live-chat-mobile{display:none}
    .z-live-chat-mobile>button{width:100%;padding:12px 14px;border:0;border-radius:12px;background:var(--primary);color:#fff;text-align:center;font-size:12px;font-weight:900;cursor:pointer}
    .z-live-chat-mobile-panel[hidden]{display:none!important}
    .z-live-chat-mobile-panel iframe{display:block;width:100%;height:min(55svh,480px);min-height:320px;margin-top:10px;border:0;border-radius:12px;background:#fff}
    .z-live-chat-mobile-panel>a{display:inline-flex;margin-top:8px;padding:9px 12px;border:1px solid var(--border);border-radius:10px;color:var(--text);font-size:11px;font-weight:850;text-decoration:none}
    .z-live-chat-note{margin-top:9px;line-height:1.5}
    @media(max-width:759px){.z-live-chat-desktop{display:none}.z-live-chat-mobile{display:block}}
    @media(min-width:760px){.z-live-page{padding:28px 24px 60px}.z-live-hero{padding:38px}.z-live-empty{padding:22px}}
    /* Immersive, one-stream-at-a-time viewer. The close control returns to the Live directory. */
    .z-live-immersive{background:#050807!important;color:#fff!important}
    .z-live-immersive .z-live-page{max-width:100%;min-height:calc(100svh - 70px);padding:0 0 24px}
    .z-live-immersive .z-live-hero,.z-live-immersive>.z-live-page>.z-live-tabs,.z-live-immersive .z-live-section{display:none!important}
    .z-live-immersive .z-live-player-panel{position:relative;display:flex;flex-direction:column;gap:10px;min-height:calc(100svh - 82px);margin:0;padding:12px 12px 22px;border:0;border-radius:0;background:#050807;color:#fff;box-shadow:none}
    .z-live-immersive .z-live-player-panel>.z-live-section-head{position:sticky;top:0;z-index:4;margin:0;padding:5px 0 9px;background:#050807}
    .z-live-immersive .z-live-player-panel>.z-live-section-head h2{color:#fff;font-size:16px;line-height:1.3}
    .z-live-immersive #z-live-close-player{flex:0 0 auto;border-color:#ffffff44;background:#ffffff18;color:#fff}
    .z-live-immersive .z-live-video-wrap{flex:1 0 auto;min-height:min(58svh,620px);max-height:72svh;aspect-ratio:auto;border-radius:16px}
    .z-live-immersive .z-live-player-store,.z-live-immersive .z-live-player-meta{color:#e3eee8}
    .z-live-immersive .z-live-viewer-controls{display:flex;flex-wrap:wrap;gap:7px}
    .z-live-immersive .z-live-viewer-controls button{min-height:39px;padding:8px 11px;border:1px solid #ffffff38;border-radius:999px;background:#ffffff16;color:#fff;font-size:11px;font-weight:850}
    .z-live-immersive .z-live-viewer-controls button.liked{background:#d92e5b;border-color:#d92e5b}
    .z-live-immersive .z-live-swipe-hint{color:#d6e6dd;font-size:10px;line-height:1.5}
    .z-live-immersive .z-live-gift-count{display:block;margin-top:4px;color:#8de2ba}
    .z-live-immersive .z-live-chat-panel{margin:8px 0 0;background:#101915;border-color:#ffffff25;color:#fff}
    .z-live-immersive .z-live-chat-head h3{color:#fff}
    .z-live-immersive .z-live-chat-head span,.z-live-immersive .z-live-chat-note{color:#c1d1c8}
    .z-live-immersive .z-live-pinned-products{border-color:#ffffff28}
    .z-live-immersive .z-live-pinned-products>strong{color:#fff}
    .z-live-immersive .z-live-product{background:#101915;border-color:#ffffff25}
    .z-live-immersive .z-live-product-info b{color:#fff}
    @media(max-width:759px){
      .z-live-immersive .z-live-page{padding-bottom:12px}
      .z-live-immersive .z-live-player-panel{min-height:calc(100svh - 62px);padding:9px 10px 18px}
      .z-live-immersive .z-live-video-wrap{min-height:52svh;max-height:66svh}
      .z-live-immersive .z-live-viewer-controls button{flex:1 1 calc(33.333% - 7px)}
    }
    @media(prefers-reduced-motion:reduce){.z-live-immersive *{scroll-behavior:auto!important;transition:none!important}}
  `;
  document.head.appendChild(style);
}

function liveBroadcastCard(item, sw) {
  const storeName = safe(item.store?.name || "ZUNE Seller");
  const products = Array.isArray(item.products) ? item.products : [];
  const dateValue = item.section === "live" ? item.actual_start_time : item.scheduled_start_time;
  const dateLabel = dateValue ? new Date(dateValue).toLocaleString(sw ? "sw-TZ" : "en-TZ", { dateStyle:"medium", timeStyle:"short" }) : "";
  const isLive = item.section === "live";
  const isPast = item.section === "past";
  return `
    <article class="z-live-broadcast-card">
      <div class="z-live-card-top">
        <span class="z-live-status ${isLive ? "is-live" : isPast ? "is-past" : "is-upcoming"}">${isLive ? "● LIVE NOW" : isPast ? (sw ? "IMEMALIZIKA" : "ENDED") : (sw ? "INAYOKUJA" : "UPCOMING")}</span>
        <span class="z-live-card-date">${safe(dateLabel)}</span>
      </div>
      <h3>${safe(item.title)}</h3>
      <p class="z-live-store-name">${storeName}</p>
      ${item.description ? `<p class="z-live-description">${safe(item.description)}</p>` : ""}
      <div class="z-live-card-actions">
        <button type="button" class="z-live-watch-button" data-live-watch="${safe(item.id)}">${isPast ? (sw ? "Tazama rekodi" : "Watch replay") : isLive ? (sw ? "Tazama Live" : "Watch Live") : (sw ? "Angalia taarifa" : "View details")}</button>
      </div>
      ${products.length ? `
        <div class="z-live-pinned-products">
          <strong>${sw ? "Bidhaa kwenye matangazo" : "Products in this Live"}</strong>
          <div class="z-live-product-row">
            ${products.map(product => `
              <div class="z-live-product">
                ${product.image_url ? `<img src="${safe(product.image_url)}" alt="${safe(product.title)}" loading="lazy">` : ""}
                <div class="z-live-product-info"><b>${safe(product.title)}</b><span>${money(product.price)}</span></div>
                <button type="button" data-live-add-product="${safe(product.id)}" aria-label="${sw ? "Ongeza kikapuni" : "Add to cart"}">+</button>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}
    </article>
  `;
}

function preserveLiveMiniPlayer() {
  const player = document.querySelector("#z-live-player .z-live-video-wrap iframe");
  if (!player) return;
  let mini = document.getElementById("z-live-mini-player");
  if (!mini) {
    mini = document.createElement("aside");
    mini.id = "z-live-mini-player";
    mini.className = "z-live-mini-player";
    mini.innerHTML = `<div class="z-live-mini-head"><strong>${language()==="sw"?"ZUNE Live inaendelea":"ZUNE Live is playing"}</strong><div><button type="button" data-mini-expand aria-label="Expand Live">↗</button><button type="button" data-mini-close aria-label="Close Live">×</button></div></div><div class="z-live-mini-video"></div>`;
    document.body.appendChild(mini);
  }
  mini.querySelector(".z-live-mini-video")?.appendChild(player);
  homeState.liveMiniPlayer = true;
}

function renderLiveMiniPlayer() {
  if (!homeState.liveMiniPlayer) return;
  const mini = document.getElementById("z-live-mini-player");
  if (!mini) return;
  mini.querySelector("[data-mini-expand]")?.addEventListener("click", () => renderMarketplacePage("live"));
  mini.querySelector("[data-mini-close]")?.addEventListener("click", () => closeLiveMiniPlayer(true));
}

function closeLiveMiniPlayer(clearSelection = true) {
  document.getElementById("z-live-mini-player")?.remove();
  homeState.liveMiniPlayer = false;
  if (clearSelection) homeState.liveSelectedId = "";
}

function moveLiveSelection(direction) {
  const liveItems = (homeState.liveBroadcasts || []).filter(item => item.section === "live");
  if (liveItems.length < 2) return;
  const currentIndex = liveItems.findIndex(item => String(item.id) === String(homeState.liveSelectedId));
  const nextIndex = (Math.max(0, currentIndex) + direction + liveItems.length) % liveItems.length;
  homeState.liveSelectedId = String(liveItems[nextIndex].id);
  renderMarketplacePage("live");
  document.getElementById("z-live-player")?.scrollIntoView({behavior:"smooth",block:"start"});
}

function renderLivePage() {
  ensureLiveShoppingStyles();
  const sw = language() === "sw";
  const items = homeState.liveBroadcasts || [];
  const selected = items.find(item => String(item.id) === String(homeState.liveSelectedId));
  const live = items.filter(item => item.section === "live");
  const upcoming = items.filter(item => item.section === "upcoming");
  const past = items.filter(item => item.section === "past");
  const section = (id, title, subtitle, rows, empty) => `
    <section class="z-live-section" id="z-live-section-${id}">
      <div class="z-live-section-head"><h2>${title}</h2><span>${subtitle}</span></div>
      ${rows.length ? `<div class="z-live-broadcast-grid">${rows.map(item => liveBroadcastCard(item, sw)).join("")}</div>` : `<div class="z-live-empty"><span class="z-live-empty-icon">${id==="now"?"●":id==="upcoming"?"◷":"↺"}</span><div><strong>${sw ? "Hakuna matangazo kwa sasa" : "Nothing to show yet"}</strong><p>${empty}</p></div></div>`}
    </section>`;
  const selectedProducts = selected?.products || [];
  const videoId = /^[a-zA-Z0-9_-]{6,20}$/.test(selected?.youtube_video_id || "") ? selected.youtube_video_id : "";
  return `
    <section class="z-home z-live-shopping ${selected?.section === "live" ? "z-live-immersive" : ""}"><main class="z-live-page">
      <header class="z-live-hero">
        <span class="z-live-kicker"><i class="z-live-pulse"></i> ZUNE LIVE SHOPPING</span>
        <h1>${sw ? "Nunua ukiwa unatazama Live." : "Shop while you watch Live."}</h1>
        <p>${sw ? "Tazama wauzaji wakionyesha bidhaa moja kwa moja, uliza maswali na gundua bidhaa unazoweza kununua." : "Watch sellers showcase products, ask questions and discover items you can buy."}</p>
        <button type="button" class="z-live-refresh" id="z-live-refresh">${sw ? "↻ Sasisha matangazo" : "↻ Refresh broadcasts"}</button>
      </header>
      <nav class="z-live-tabs" aria-label="Live sections">
        <button type="button" class="z-live-tab" data-live-scroll="now">${sw ? "Live sasa" : "Live now"} (${live.length})</button>
        <button type="button" class="z-live-tab" data-live-scroll="upcoming">${sw ? "Yanayokuja" : "Upcoming"} (${upcoming.length})</button>
        <button type="button" class="z-live-tab" data-live-scroll="past">${sw ? "Zilizopita" : "Past"} (${past.length})</button>
      </nav>
      ${homeState.liveLoading && !homeState.liveLoaded ? `<div class="z-live-empty"><div><strong>${sw ? "Inapakia matangazo..." : "Loading broadcasts..."}</strong></div></div>` : ""}
      ${homeState.liveError ? `<div class="z-live-feed-error" role="alert">${safe(homeState.liveError)} <button type="button" id="z-live-retry">${sw ? "Jaribu tena" : "Try again"}</button></div>` : ""}
      ${selected ? `
        <section class="z-live-player-panel" id="z-live-player">
          <div class="z-live-section-head z-live-swipe-zone" data-live-swipe-zone tabindex="0" role="group" aria-label="${sw ? "Eneo la kubadilisha matangazo ya Live" : "Live stream navigation area"}"><h2>${safe(selected.title)}</h2><button type="button" id="z-live-close-player">${sw ? "Funga" : "Close"} ×</button></div>
          ${videoId ? `<div class="z-live-video-wrap"><iframe src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0" title="${safe(selected.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>` : `<p>${sw ? "Video ya matangazo haya haipatikani kwa sasa." : "The video for this broadcast is not available yet."}</p>`}
          <p class="z-live-player-store">${sw ? "Duka:" : "Store:"} <strong>${safe(selected.store?.name || "ZUNE Seller")}</strong></p>
          <div class="z-live-player-meta">
            <span>👁 ${sw ? "Watazamaji:" : "Viewers:"} <strong>${selected.concurrent_viewers == null ? (sw ? "Haipatikani" : "Unavailable") : new Intl.NumberFormat(sw ? "sw-TZ" : "en-TZ").format(Number(selected.concurrent_viewers))}</strong></span>
          </div>
          ${selected.section === "live" ? `
            <div class="z-live-viewer-controls" aria-label="Live viewer controls">
              <button type="button" data-live-prev>↑ ${sw ? "Live iliyotangulia" : "Previous Live"}</button>
              <button type="button" data-live-next>↓ ${sw ? "Live inayofuata" : "Next Live"}</button>
              <button type="button" data-live-like class="${homeState.liveLikedIds.has(String(selected.id)) ? "liked" : ""}">${homeState.liveLikedIds.has(String(selected.id)) ? "♥" : "♡"} ${sw ? "Penda" : "Like"}</button>
              <button type="button" data-live-gift="👏">👏 ${sw ? "Makofi" : "Applause"}</button>
              <button type="button" data-live-gift="⭐">⭐ ${sw ? "Nyota" : "Star"}</button>
              <button type="button" data-live-gift="❤️">❤️ ${sw ? "Moyo" : "Heart"}</button>
            </div>
            <p class="z-live-swipe-hint">${sw ? "Telezesha juu kuona Live inayofuata, au chini kurudi iliyotangulia." : "Swipe up for the next Live, or down for the previous one."} <span class="z-live-gift-count" id="z-live-gift-count">${Number(homeState.liveGiftCounts[String(selected.id)] || 0)} ${sw ? "zawadi za bure zimetumwa kwenye kipindi hiki" : "free gifts sent in this session"}</span></p>
          ` : ""}
          ${selected.section === "live" && videoId ? `
            <section class="z-live-chat-panel" aria-label="YouTube Live Chat">
              <div class="z-live-chat-head"><h3>💬 ${sw ? "Mazungumzo ya Live" : "Live chat"}</h3><span>${sw ? "Mazungumzo ya YouTube" : "YouTube chat"}</span></div>
              <div class="z-live-chat-desktop">
                <iframe src="https://www.youtube.com/live_chat?v=${videoId}&embed_domain=mrnehemiah.github.io" title="YouTube Live Chat" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>
              </div>
              <div class="z-live-chat-mobile">
                <button type="button" data-live-chat-toggle aria-expanded="false">${sw ? "Fungua mazungumzo ndani ya ZUNE ↓" : "Open chat inside ZUNE ↓"}</button>
                <div class="z-live-chat-mobile-panel" data-live-chat-panel hidden>
                  <iframe data-live-chat-frame data-src="https://www.youtube.com/live_chat?is_popout=1&v=${safe(videoId)}&embed_domain=mrnehemiah.github.io" src="about:blank" title="YouTube Live Chat" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>
                  <a href="https://www.youtube.com/live_chat?v=${safe(videoId)}" target="_blank" rel="noopener noreferrer">${sw ? "Fungua kwenye YouTube ikiwa chat haionekani" : "Open in YouTube if chat does not load"} ↗</a>
                </div>
              </div>
              <p class="z-live-chat-note">${sw ? "Ingia kwenye akaunti ya YouTube ili kutuma ujumbe. Ikiwa iframe haitumiki kwenye kifaa chako, tumia kiungo cha YouTube." : "Sign in to YouTube to send messages. If the embedded chat is not supported on your device, use the YouTube link."}</p>
            </section>` : ""}
          ${selectedProducts.length ? `<div class="z-live-pinned-products"><strong>${sw ? "Nunua bidhaa zinazoonyeshwa" : "Shop featured products"}</strong><div class="z-live-product-row">${selectedProducts.map(product => `<div class="z-live-product">${product.image_url ? `<img src="${safe(product.image_url)}" alt="${safe(product.title)}" loading="lazy">` : ""}<div class="z-live-product-info"><b>${safe(product.title)}</b><span>${money(product.price)}</span></div><button type="button" data-live-add-product="${safe(product.id)}">+</button></div>`).join("")}</div></div>` : ""}
        </section>` : ""}
      ${section("now", sw ? "LIVE SASA" : "LIVE NOW", sw ? "MATANGAZO YANAYOENDELEA" : "STREAMING RIGHT NOW", live, sw ? "Matangazo ya moja kwa moja yataonekana hapa yakianza." : "Public broadcasts will appear here when sellers go live.")}
      ${section("upcoming", sw ? "YANAYOKUJA" : "UPCOMING", sw ? "RATIBA YA MATANGAZO" : "SCHEDULED BROADCASTS", upcoming, sw ? "Matangazo ya umma yaliyopangwa yataonekana hapa." : "Upcoming public broadcasts will appear here.")}
      ${section("past", sw ? "ZILIZOPITA" : "PAST LIVE", sw ? "REKODI ZA MATANGAZO" : "RECENT REPLAYS", past, sw ? "Rekodi za matangazo ya umma zitaonekana hapa." : "Public replay listings will appear here.")}
    </main></section>`;
}

async function loadMarketplaceLiveFeed(force = false) {
  if (homeState.liveLoading || (homeState.liveLoaded && !force)) return;
  homeState.liveLoading = true;
  homeState.liveError = "";
  if (homeState.activeTab === "live") renderMarketplacePage("live");
  try {
    const { data, error } = await supabase.functions.invoke("marketplace-live", { body: {} });
    if (error) throw error;
    if (!data?.ok || !Array.isArray(data.broadcasts)) throw new Error(data?.error || "Live feed response was invalid");
    const previousSelection = String(homeState.liveSelectedId || "");
    homeState.liveBroadcasts = data.broadcasts;
    data.broadcasts.forEach(item => { homeState.liveGiftCounts[String(item.id)] = Number(item.gift_count || 0); });
    homeState.liveLoaded = true;
    if (previousSelection) {
      const current = homeState.liveBroadcasts.find(item => String(item.id) === previousSelection);
      if (!current) {
        const nextLive = homeState.liveBroadcasts.find(item => item.section === "live");
        homeState.liveSelectedId = nextLive ? String(nextLive.id) : "";
      } else if (current.section !== "live") {
        const nextLive = homeState.liveBroadcasts.find(item => item.section === "live" && String(item.id) !== previousSelection);
        if (nextLive) homeState.liveSelectedId = String(nextLive.id);
      }
    }
  } catch (error) {
    console.error("ZUNE Marketplace Live feed:", error);
    homeState.liveError = language() === "sw" ? "Imeshindikana kupakia matangazo. Hakikisha intaneti ipo kisha jaribu tena." : "Could not load Live broadcasts. Check your connection and try again.";
    homeState.liveLoaded = true;
  } finally {
    homeState.liveLoading = false;
    if (homeState.activeTab === "live") renderMarketplacePage("live");
  }
}

function bindLivePage() {
  if (!homeState.liveLoaded && !homeState.liveLoading) loadMarketplaceLiveFeed();
  if (!homeState.liveAutoNextTimer) {
    homeState.liveAutoNextTimer = window.setInterval(async () => {
      if (homeState.activeTab !== "live") {
        window.clearInterval(homeState.liveAutoNextTimer);
        homeState.liveAutoNextTimer = null;
        return;
      }
      const previousId = String(homeState.liveSelectedId || "");
      const previous = homeState.liveBroadcasts.find(item => String(item.id) === previousId);
      if (!previous || previous.section !== "live") return;
      homeState.liveLoaded = false;
      await loadMarketplaceLiveFeed(true);
      const current = homeState.liveBroadcasts.find(item => String(item.id) === previousId);
      if (current?.section === "live") return;
      const next = homeState.liveBroadcasts.find(item => item.section === "live" && String(item.id) !== previousId);
      homeState.liveSelectedId = next ? String(next.id) : "";
      renderMarketplacePage("live");
      if (next) document.getElementById("z-live-player")?.scrollIntoView({behavior:"smooth",block:"start"});
    }, 30000);
  }
  document.getElementById("z-live-refresh")?.addEventListener("click", () => {
    homeState.liveLoaded = false;
    loadMarketplaceLiveFeed(true);
  });
  document.getElementById("z-live-retry")?.addEventListener("click", () => {
    homeState.liveLoaded = false;
    loadMarketplaceLiveFeed(true);
  });
  document.querySelectorAll("[data-live-scroll]").forEach(button => button.addEventListener("click", () => {
    document.getElementById("z-live-section-" + button.dataset.liveScroll)?.scrollIntoView({behavior:"smooth",block:"start"});
  }));
  document.querySelectorAll("[data-live-watch]").forEach(button => button.addEventListener("click", () => {
    homeState.liveSelectedId = button.dataset.liveWatch || "";
    renderMarketplacePage("live");
    document.getElementById("z-live-player")?.scrollIntoView({behavior:"smooth",block:"start"});
  }));
  document.querySelector("[data-live-prev]")?.addEventListener("click", () => moveLiveSelection(-1));
  document.querySelector("[data-live-next]")?.addEventListener("click", () => moveLiveSelection(1));
  document.querySelector("[data-live-like]")?.addEventListener("click", () => {
    const id = String(homeState.liveSelectedId);
    if (homeState.liveLikedIds.has(id)) homeState.liveLikedIds.delete(id); else homeState.liveLikedIds.add(id);
    renderMarketplacePage("live");
  });
  document.querySelectorAll("[data-live-gift]").forEach(button => button.addEventListener("click", () => {
    const broadcastId = String(homeState.liveSelectedId || "");
    const giftType = ({ "👏":"applause", "⭐":"star", "❤️":"heart" })[button.dataset.liveGift];
    if (!broadcastId || !giftType || button.disabled) return;
    button.disabled = true;
    const originalLabel = button.textContent;
    button.textContent = language() === "sw" ? "Inatuma…" : "Sending…";
    (async () => {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!authData?.user) throw new Error(language() === "sw" ? "Ingia kwenye akaunti yako ili kutuma zawadi." : "Sign in to send a gift.");
        const { data, error } = await supabase.rpc("zune_send_live_gift", {
          p_broadcast_id: broadcastId,
          p_gift_type: giftType
        });
        if (error) throw error;
        if (!data?.ok) throw new Error(data?.message || (language() === "sw" ? "Zawadi haikutumwa." : "Gift was not sent."));
        homeState.liveGiftCounts[broadcastId] = Number(data.gift_count || (Number(homeState.liveGiftCounts[broadcastId] || 0) + 1));
        const count = document.getElementById("z-live-gift-count");
        if (count) count.textContent = `${homeState.liveGiftCounts[broadcastId]} ${language() === "sw" ? "zawadi zimetumwa kwenye kipindi hiki" : "gifts sent in this Live"}`;
        button.textContent = language() === "sw" ? "Imetumwa ✓" : "Sent ✓";
      } catch (error) {
        console.warn("ZUNE Live gift:", error);
        button.textContent = originalLabel;
        window.alert(error?.message || (language() === "sw" ? "Imeshindikana kutuma zawadi. Jaribu tena." : "Could not send the gift. Try again."));
      } finally {
        window.setTimeout(() => { if (button.isConnected) { button.disabled = false; button.textContent = originalLabel; } }, 900);
      }
    })();
  }));
  // Use ZUNE-owned controls for gestures; YouTube iframe touch events do not bubble here.
  document.querySelectorAll("#z-live-player [data-live-swipe-zone]").forEach(zone => {
    let startY = null;
    let startX = null;
    zone.addEventListener("touchstart", event => {
      if (event.target?.closest?.("button,a,input,select,textarea")) { startY = null; startX = null; return; }
      startY = event.touches?.[0]?.clientY ?? null;
      startX = event.touches?.[0]?.clientX ?? null;
    }, {passive:true});
    zone.addEventListener("touchend", event => {
      if (startY === null || startX === null) return;
      const endY = event.changedTouches?.[0]?.clientY ?? startY;
      const endX = event.changedTouches?.[0]?.clientX ?? startX;
      const deltaY = startY - endY;
      const deltaX = Math.abs(startX - endX);
      startY = null;
      startX = null;
      if (Math.abs(deltaY) > 55 && Math.abs(deltaY) > deltaX * 1.2) moveLiveSelection(deltaY > 0 ? 1 : -1);
    }, {passive:true});
    zone.addEventListener("touchcancel", () => { startY = null; startX = null; }, {passive:true});
    zone.addEventListener("keydown", event => {
      if (event.target?.closest?.("button,a,input,select,textarea")) return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        moveLiveSelection(event.key === "ArrowUp" ? 1 : -1);
      }
    });
  });
  document.querySelector("[data-live-chat-toggle]")?.addEventListener("click", event => {
    const button = event.currentTarget;
    const panel = document.querySelector("[data-live-chat-panel]");
    const frame = panel?.querySelector("[data-live-chat-frame]");
    const expanded = button.getAttribute("aria-expanded") === "true";
    if (!panel) return;
    panel.hidden = expanded;
    button.setAttribute("aria-expanded", String(!expanded));
    button.textContent = expanded
      ? (language() === "sw" ? "Fungua mazungumzo ndani ya ZUNE ↓" : "Open chat inside ZUNE ↓")
      : (language() === "sw" ? "Funga mazungumzo ↑" : "Close chat ↑");
    if (!expanded && frame?.dataset.src && frame.getAttribute("src") === "about:blank") {
      frame.setAttribute("src", frame.dataset.src);
    }
  });
  document.getElementById("z-live-close-player")?.addEventListener("click", () => {
    homeState.liveSelectedId = "";
    renderMarketplacePage("live");
  });
  document.querySelectorAll("[data-live-add-product]").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.liveAddProduct;
    const product = homeState.liveBroadcasts.flatMap(item => item.products || []).find(item => String(item.id) === String(id));
    if (product) addToCart(product.id, product);
  }));
}

// --------------------------------------------
// 29. SAVED PAGE
// --------------------------------------------

function renderSavedPage() {
  const savedIds = homeState.saved.map(String);

  const products = homeState.products.filter(product =>
    savedIds.includes(String(product.id))
  );

  return `
    <section class="z-home">

      <main class="z-home-content">

        <h1 class="z-page-title">
          ${tx("savedTitle")}
        </h1>

        ${
          products.length
            ? `
              <div id="z-product-area">
                <div class="z-product-grid">
                  ${products.map(productCard).join("")}
                </div>
              </div>
            `
            : `
              <div class="z-empty-state">

                <div class="z-empty-icon z-wishlist-empty-icon" aria-hidden="true">${zIcon("saved")}</div>

                <h2>${tx("noSaved")}</h2>

                <p>${tx("noSavedText")}</p>

                <button
                  type="button"
                  class="z-primary-button"
                  data-go-home
                >
                  ${tx("exploreProducts")}
                </button>

              </div>
            `
        }

      </main>

    </section>
  `;
}

// --------------------------------------------
// 30. SAVED EVENTS
// --------------------------------------------

function bindSavedEvents() {
  document.querySelectorAll("[data-go-home]").forEach(button => {
    button.addEventListener("click", () => {
      renderMarketplacePage("home");
    });
  });

  updateProductArea();
}

// --------------------------------------------
// 31. ACCOUNT PAGE
// --------------------------------------------

const ZUNE_THEMES = [
  { id: "emerald", sw: "Emerald", en: "Emerald Green", color: "#087A55" },
  { id: "luxury", sw: "Luxury Dark", en: "Luxury Dark", color: "#C69B36" },
  { id: "ocean", sw: "Ocean Blue", en: "Ocean Blue", color: "#1676C5" },
  { id: "royal", sw: "Royal Purple", en: "Royal Purple", color: "#7546B8" },
  { id: "nature", sw: "Nature", en: "Nature", color: "#426B3D" },
  { id: "blossom", sw: "Blossom Pink", en: "Blossom Pink", color: "#D94F83" },
  { id: "sunset", sw: "Sunset", en: "Sunset", color: "#D65B3C" },
  { id: "minimal", sw: "Minimal Light", en: "Minimal Light", color: "#424B57" }
];

const ZUNE_FONTS = [
  { id: "inter", name: "Inter", stack: '"Inter",ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif', description: "Clean and balanced" },
  { id: "poppins", name: "Poppins", stack: '"Poppins",ui-sans-serif,system-ui,sans-serif', description: "Modern and rounded" },
  { id: "dm-sans", name: "DM Sans", stack: '"DM Sans",ui-sans-serif,system-ui,sans-serif', description: "Simple and premium" },
  { id: "roboto", name: "Roboto", stack: '"Roboto",Arial,sans-serif', description: "Clear and familiar" },
  { id: "nunito-sans", name: "Nunito Sans", stack: '"Nunito Sans",ui-sans-serif,system-ui,sans-serif', description: "Friendly and readable" },
  { id: "playfair", name: "Playfair Display", stack: '"Playfair Display",Georgia,serif', description: "Elegant editorial style" }
];
let currentFontPreference = "inter";

function applyZuneFont(fontId, userId = homeState.user?.id) {
  const selected = ZUNE_FONTS.some(font => font.id === fontId) ? fontId : "inter";
  const font = ZUNE_FONTS.find(item => item.id === selected) || ZUNE_FONTS[0];
  currentFontPreference = selected;
  document.documentElement.style.setProperty("--zune-user-font", font.stack);
  document.documentElement.setAttribute("data-zune-font", selected);
  if (userId) {
    try { localStorage.setItem(`zune_marketplace_font:${userId}`, selected); }
    catch (error) { console.warn("ZUNE font preference could not be cached:", error); }
  }
  return selected;
}

function renderFontSettings() {
  const sw = language() === "sw";
  return `<section class="z-font-panel" aria-labelledby="z-font-panel-title">
    <div class="z-font-panel-heading">
      <div><span class="z-account-eyebrow">${sw ? "UBORESHAJI WA MAANDISHI" : "TYPOGRAPHY PERSONALIZATION"}</span>
      <h3 id="z-font-panel-title">${sw ? "Chagua font yako" : "Choose your font"}</h3>
      <p>${sw ? "Font utakayochagua itaonekana kwenye Marketplace yako pekee." : "Your selected font changes only your Marketplace experience."}</p></div>
      <span class="z-font-preview-mark" aria-hidden="true">Aa</span>
    </div>
    <div class="z-font-options">
      ${ZUNE_FONTS.map(font => `<button type="button" class="z-font-option ${currentFontPreference === font.id ? "active" : ""}" data-zune-font="${font.id}" aria-pressed="${currentFontPreference === font.id}">
        <span class="z-font-option-sample" style="font-family:${font.stack.replace(/"/g, "&quot;")}">Aa</span>
        <span class="z-font-option-copy"><strong>${font.name}</strong><small>${sw ? ({ "Clean and balanced":"Safi na yenye uwiano","Modern and rounded":"Ya kisasa na laini","Simple and premium":"Rahisi na ya kifahari","Clear and familiar":"Wazi na inayofahamika","Friendly and readable":"Rafiki na rahisi kusoma","Elegant editorial style":"Ya kifahari na ya kiuhariri" }[font.description]) : font.description}</small></span>
        <span class="z-font-option-check" aria-hidden="true">${currentFontPreference === font.id ? "✓" : ""}</span>
      </button>`).join("")}
    </div>
    <p class="z-font-save-status" id="z-font-save-status" role="status" aria-live="polite">${sw ? "Chaguo lako litahifadhiwa kwenye akaunti yako." : "Your choice will be saved to your account."}</p>
  </section>`;
}

function applyZuneTheme(themeId) {
  const valid = ZUNE_THEMES.some(theme => theme.id === themeId);
  const selected = valid ? themeId : "emerald";
  document.documentElement.setAttribute("data-theme", selected);
  try { localStorage.setItem("zune_theme", selected); } catch (error) {
    console.warn("ZUNE theme preference could not be saved:", error);
  }
}

function renderThemeSettings() {
  const sw = language() === "sw";
  const selected = localStorage.getItem("zune_theme") || "emerald";
  return `<section class="z-seller-panel z-theme-panel">
    <h2>${sw ? "Muonekano wa ZUNE" : "ZUNE Appearance"}</h2>
    <p>${sw ? "Chagua rangi na muonekano unaoupenda. Chaguo lako litahifadhiwa kwenye kifaa hiki." : "Choose the colors and appearance you prefer. Your choice will be saved on this device."}</p>
    <div class="z-theme-grid">
      ${ZUNE_THEMES.map(theme => `<button type="button" class="z-theme-option ${selected === theme.id ? "active" : ""}" data-zune-theme="${theme.id}" aria-pressed="${selected === theme.id}">
        <span class="z-theme-swatch" style="--theme-swatch:${theme.color}"></span>
        <span>${sw ? theme.sw : theme.en}</span>
        <span class="z-theme-check">${selected === theme.id ? "✓" : ""}</span>
      </button>`).join("")}
    </div>
  </section>`;
}

function renderAccountPage() {
  const user = homeState.user;
  const sw = language() === "sw";
  const label = (a,b) => sw ? a : b;
  const email = user?.email || "";
  const name = homeState.accountProfile?.full_name || user?.user_metadata?.full_name || user?.user_metadata?.name || email.split("@")[0] || "ZUNE Customer";
  const role = homeState.accountProfile?.role || "buyer";
  const application = homeState.sellerApplication;
  const isSeller = role === "vendor" && String(homeState.accountProfile?.account_status || "active") === "active" && !homeState.accountProfile?.removed_at && application?.status === "approved" && homeState.sellerStore?.is_active === true;
  const initials = name.trim().split(/\s+/).slice(0,2).map(part => part.charAt(0)).join("").toUpperCase();
  let sellerContent = "";
  if (isSeller) {
    const storeName = homeState.sellerStore?.store_name || application?.store_name || label("Duka lako","Your store");
    const rawStoreImage = String(homeState.sellerStore?.logo_url || "").trim();
    const storeImage = (rawStoreImage.startsWith("https://") || rawStoreImage.startsWith("http://")) ? safe(rawStoreImage) : "";
    const storeVisual = storeImage
      ? `<img class="z-account-store-photo" src="${storeImage}" alt="${label("Picha ya duka","Store photo")}" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><div class="z-account-store-photo-fallback" hidden>${zIcon("store")}</div>`
      : `<div class="z-account-store-photo-fallback">${zIcon("store")}</div>`;
    sellerContent = `<section class="z-account-seller z-account-section z-account-seller-approved" aria-label="${label("Kituo cha muuzaji","Seller Centre")}">
      <div class="z-seller-centre-cover">
        ${storeVisual}
        <span class="z-seller-centre-cover-shade"></span>
        <span class="z-seller-centre-kicker">ZUNE · SELLER CENTRE</span>
        <span class="z-account-approved-pill"><span aria-hidden="true">✓</span>${label("Imeidhinishwa","Approved")}</span>
      </div>
      <div class="z-seller-centre-body">
        <div class="z-seller-centre-store-mark">${zIcon("store")}</div>
        <span class="z-account-eyebrow">${label("BIASHARA YAKO","YOUR BUSINESS")}</span>
        <h2>${safe(storeName)}</h2>
        <p>${label("Dhibiti duka lako, bidhaa na oda zako kutoka sehemu moja.","Your store, products and orders — all managed in one place.")}</p>
        <button type="button" class="z-primary-button" data-open-seller-dashboard><span>${label("Fungua Seller Dashboard","Open Seller Dashboard")}</span><span class="z-seller-centre-button-arrow" aria-hidden="true">↗</span></button>
      </div>
    </section>`;
  } else if (role === "vendor" && application?.status === "approved") {
    sellerContent = `<section class="z-account-seller z-account-section"><span class="z-account-eyebrow">${label("BIASHARA YANGU","MY BUSINESS")}</span><h2>${label("Duka linahitaji kuhakikiwa","Store setup needs attention")}</h2><p>${label("Ombi limeidhinishwa, lakini duka halijathibitishwa kuwa tayari na hai. Wasiliana na Support.","Your application is approved, but an active store is not available. Contact Support.")}</p><a class="z-primary-button" href="./support.html">${label("Wasiliana na Support","Contact Support")} →</a></section>`;
  } else if (application) {
    const status = String(application.status || "pending").toLowerCase();
    let title = label("Maombi yametumwa","Application submitted");
    let detail = label("Maombi yako yanasubiri kupitia Admin Mkuu.","Your application is awaiting Admin Mkuu review.");
    let statusClass = "pending";
    if (status === "approved") { title = label("Maombi yameidhinishwa","Application approved"); detail = label("Akaunti yako inasubiri kusasishwa kuwa muuzaji.","Your account is awaiting seller-role update."); statusClass = "approved"; }
    if (status === "rejected") { title = label("Maombi yamekataliwa","Application rejected"); detail = application.admin_note || label("Wasiliana na msaada kwa maelezo zaidi.","Contact support for more information."); statusClass = "rejected"; }
    if (["more_info_required","needs_information","more_information"].includes(status)) { title = label("Tunahitaji maelezo zaidi","More information required"); detail = application.admin_note || label("Tafadhali wasiliana na msaada.","Please contact support."); statusClass = "review"; }
    sellerContent = `<section class="z-account-seller z-account-section"><span class="z-account-eyebrow">${label("OMBI LA MUUZAJI","SELLER APPLICATION")}</span><h2>${title}</h2><p>${safe(detail)}</p><div class="z-seller-status ${statusClass}"><strong>${label("Hali ya maombi","Application status")}: ${safe(status.replace(/_/g," "))}</strong></div>${["rejected","more_info_required","needs_information","more_information"].includes(status) ? `<a class="z-primary-button" href="./seller-application.html">${label("Endelea na maombi","Continue application")} →</a>` : ""}</section>`;
  } else {
    sellerContent = `<section class="z-account-seller z-account-section"><span class="z-account-eyebrow">${label("BIASHARA YANGU","MY BUSINESS")}</span><h2>${label("Fungua duka lako ZUNE","Open your ZUNE store")}</h2><p>${label("Omba kuwa Seller na uanze kuuza bidhaa zako kwenye Marketplace.","Apply to become a Seller and start selling on ZUNE Marketplace.")}</p><a class="z-primary-button" href="./seller-application.html">${label("Anza maombi ya Seller","Start Seller application")} →</a></section>`;
  }
  let customerVerificationContent = "";
  if (role === "buyer") {
    const request = homeState.customerVerificationRequest;
    const requestStatus = String(request?.status || "").toLowerCase();
    const customerVerified = homeState.accountProfile?.is_verified === true;
    let statusMarkup = "";
    if (customerVerified) {
      statusMarkup = `<div class="z-seller-status approved"><strong>✓ Verified Account</strong><span>${label("Akaunti yako ya mteja imethibitishwa.","Your customer account is verified.")}</span></div>`;
    } else if (requestStatus === "pending") {
      statusMarkup = `<div class="z-seller-status pending"><strong>${label("Ombi linasubiri ukaguzi","Request pending review")}</strong><span>${label("Admin Mkuu atakagua ombi lako.","Admin Mkuu will review your request.")}</span></div>`;
    } else if (requestStatus === "rejected") {
      statusMarkup = `<div class="z-seller-status rejected"><strong>${label("Ombi limekataliwa","Request rejected")}</strong><span>${safe(request.rejection_reason || label("Unaweza kutuma ombi jipya.","You may submit a new request."))}</span></div>`;
    } else if (["more_info_required","needs_information","more_information"].includes(requestStatus)) {
      statusMarkup = `<div class="z-seller-status review"><strong>${label("Taarifa zaidi zinahitajika","More information required")}</strong><span>${safe(request.rejection_reason || label("Sasisha taarifa zako kisha tuma tena.","Update your details and submit again."))}</span></div>`;
    }
    customerVerificationContent = `<section class="z-account-seller z-account-section z-account-verification"><span class="z-account-eyebrow">${label("CUSTOMER VERIFICATION","CUSTOMER VERIFICATION")}</span><h2>${label("Uthibitisho wa mteja","Customer verification")}</h2><p>${label("Omba Verified Account. Beji ya orange itaonekana baada ya Admin Mkuu kuidhinisha ombi lako.","Request Verified Account. The orange badge appears after Admin Mkuu approves your request.")}</p>${statusMarkup}${customerVerified || (requestStatus === "pending" && request?.document_path) ? "" : `<form id="z-customer-verification-form" class="z-seller-form"><label>${label("Jina lako kamili","Your full name")}<input name="full_name" maxlength="140" required value="${safe(name)}"></label><label>${label("Picha ya kitambulisho (mbele)","Identity document image (front)")}<input name="identity_document" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required></label><p class="z-account-message">${label("JPG, PNG, WEBP au PDF. Ukubwa usizidi MB 10. Picha itaonekana kwa Admin Mkuu pekee.","JPG, PNG, WEBP or PDF. Maximum 10 MB. Only Admin Mkuu can view this document.")}</p><button type="submit" class="z-primary-button" id="z-customer-verification-submit">${label("Omba Verified Account","Apply for Verified Account")}</button><p class="z-account-message" id="z-customer-verification-message" role="status"></p></form>`}</section>`;
  }

  return `<section class="z-home z-account-page"><main class="z-home-content">
    <div class="z-account-heading"><div><span class="z-account-eyebrow">${label("NAFASI YAKO","YOUR SPACE")}</span><h1 class="z-page-title">${label("Akaunti yangu","My account")}</h1></div><span class="z-account-heading-mark">ⓏⓊⓃⒺ</span></div>
    <section class="z-account-hero" data-account-profile role="button" tabindex="0" aria-label="${label("Fungua taarifa binafsi","Open personal information")}">${homeState.accountProfile?.avatar_display_url ? `<img class="z-account-avatar" src="${safe(homeState.accountProfile.avatar_display_url)}" alt="Profile photo">` : `<div class="z-account-avatar">${safe(initials || "Z")}</div>`}<div class="z-account-identity"><span class="z-account-eyebrow">${label("KARIBU TENA","WELCOME BACK")}</span><h2>${safe(name)}</h2><p>${safe(email)}</p>${role === "buyer" && homeState.accountProfile?.is_verified ? `<span class="z-account-verified"><svg viewBox="-30 -30 60 60" role="img" aria-label="Verified Account"><g fill="#F28C28"><rect x="-22" y="-22" width="44" height="44" rx="6"/><rect x="-22" y="-22" width="44" height="44" rx="6" transform="rotate(30)"/><rect x="-22" y="-22" width="44" height="44" rx="6" transform="rotate(60)"/></g><path d="M-9 0 L-3 6 L10 -7" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Verified Account</span></span>` : ""}</div><span class="z-account-role ${isSeller ? "vendor" : ""}">${isSeller ? label("MUUZAJI","SELLER") : label("MTEJA","CUSTOMER")}</span></section>
    ${homeState.accountLoading ? `<p class="z-account-message">${label("Inapakia taarifa za akaunti...","Loading account details...")}</p>` : ""}
    ${homeState.accountError ? `<p class="z-account-message" role="alert">${safe(homeState.accountError)}</p>` : ""}
    <section class="z-account-section"><div class="z-account-section-heading"><div><span class="z-account-eyebrow">${label("SHUGHULI ZA MANUNUZI","SHOPPING ACTIVITY")}</span><h2>${label("Manunuzi yangu","My shopping")}</h2></div></div><div class="z-account-shortcuts">
      <button type="button" class="z-account-shortcut" data-account-orders><span class="shortcut-icon">▤</span><span><strong>${label("Oda zangu","My orders")}</strong><small>${label("Angalia na fuatilia oda zako","View and track your orders")}</small></span><b>›</b></button>
      <button type="button" class="z-account-shortcut" data-account-saved><span class="shortcut-icon saved z-wishlist-shortcut-icon" aria-hidden="true">${zIcon("saved")}</span><span><strong>${label("Zilizohifadhiwa","Saved items")}</strong><small>${label("Bidhaa ulizopenda","Your favourites")}</small></span><b>›</b></button>
      <button type="button" class="z-account-shortcut" data-account-cart><span class="shortcut-icon">🛒</span><span><strong>${label("Kikapu changu","My cart")}</strong><small>${label("Bidhaa ulizochagua","Items you selected")}</small></span><b>›</b></button>
    </div></section>
    <section class="z-account-section"><div class="z-account-section-heading"><div><span class="z-account-eyebrow">${label("FAIDA ZA MTEJA","CUSTOMER BENEFITS")}</span><h2>${label("Zawadi na mialiko","Rewards & referrals")}</h2></div></div>
      <a class="z-account-menu-row" href="./index.html?tab=features&tool=rewards"><span class="shortcut-icon">◆</span><span><strong>${label("ZUNE Rewards","ZUNE Rewards")}</strong><small>${label("Angalia pointi na zawadi zako","View your points and rewards")}</small></span><b>›</b></a>
      <a class="z-account-menu-row" href="./index.html?tab=features&tool=referrals"><span class="shortcut-icon">↗</span><span><strong>${label("Referral Program","Referral Program")}</strong><small>${label("Alika marafiki na pata zawadi","Invite friends and earn rewards")}</small></span><b>›</b></a>
    </section>
    ${customerVerificationContent}
    ${sellerContent}
    <section class="z-account-section z-account-settings-card" id="z-account-settings">
      <div class="z-account-section-heading"><div><span class="z-account-eyebrow">${label("AKAUNTI YAKO","YOUR ACCOUNT")}</span><h2>${label("Mipangilio ya akaunti","Account Settings")}</h2><p>${label("Dhibiti taarifa na mapendeleo yako sehemu moja.","Manage your personal details and preferences in one place.")}</p></div></div>
      <div class="z-account-settings-list">
        <button type="button" class="z-account-menu-row z-account-setting-row" data-open-settings="personal"><span class="shortcut-icon">${zIcon("account")}</span><span><strong>${label("Taarifa binafsi","Personal Information")}</strong><small>${label("Jina, simu na picha ya wasifu","Name, phone and profile photo")}</small></span><b aria-hidden="true">›</b></button>
        <button type="button" class="z-account-menu-row z-account-setting-row" data-open-settings="notifications"><span class="shortcut-icon">${zIcon("notification")}</span><span><strong>${label("Arifa","Notifications")}</strong><small>${label("Taarifa na masasisho yako","Your alerts and updates")}</small></span><b aria-hidden="true">›</b></button>
        <button type="button" class="z-account-menu-row z-account-setting-row" data-account-language><span class="shortcut-icon">${zIcon("languages")}</span><span><strong>${label("Lugha","Language")}</strong><small>${language()==="sw"?"Kiswahili":"English"} · ${label("Gusa kubadilisha lugha","Tap to change language")}</small></span><b aria-hidden="true">›</b></button>
        <button type="button" class="z-account-menu-row z-account-setting-row" data-scroll-theme><span class="shortcut-icon">${zIcon("palette")}</span><span><strong>${label("Muonekano","Appearance")}</strong><small>${safe((ZUNE_THEMES.find(theme=>theme.id===(localStorage.getItem("zune_theme")||"emerald"))||ZUNE_THEMES[0])[language()==="sw"?"sw":"en"])} · ${label("Chagua mandhari","Choose your theme")}</small></span><b aria-hidden="true">›</b></button>
        <button type="button" class="z-account-menu-row z-account-setting-row" data-open-fonts aria-controls="z-account-font-area" aria-expanded="false"><span class="shortcut-icon">${Aa}</span><span><strong>Font &amp; Typography</strong><small>${label("Chagua aina ya maandishi unayopenda","Choose your preferred font style")}</small></span><b aria-hidden="true">›</b></button>
        <button type="button" class="z-account-menu-row z-account-setting-row" data-open-settings="security"><span class="shortcut-icon">${zIcon("shield")}</span><span><strong>Privacy &amp; Security</strong><small>${label("Nenosiri, vifaa, faragha na data yako","Password, devices, privacy and your data")}</small></span><b aria-hidden="true">›</b></button>
      </div>
      <div class="z-account-font-area" id="z-account-font-area" hidden>${renderFontSettings()}</div>
      <div class="z-account-theme-area" id="z-account-theme-area">${renderThemeSettings()}</div>
    </section>
    <section class="z-account-section z-account-support-section">
      <button type="button" class="z-account-menu-row z-account-setting-row" data-open-settings="contact"><span class="shortcut-icon">${zIcon("chat")}</span><span><strong>${label("Msaada na huduma kwa wateja","Help & support")}</strong><small>${label("Wasiliana na timu ya ZUNE","Contact the ZUNE team")}</small></span><b aria-hidden="true">›</b></button>
    </section>
    <button type="button" class="z-account-logout" id="z-logout-button">↪ ${tx("logout")}</button><p class="z-account-version">ⓏⓊⓃⒺ MARKETPLACE · 2.0</p>
  </main></section>`;
}
async function loadAccountDetails() {
  const user = homeState.user;
  if (!user?.id || homeState.accountLoadedFor === user.id || homeState.accountLoading) return;
  homeState.accountLoading = true;
  homeState.accountError = "";
  try {
    const [profile, application, store, verification] = await Promise.all([
      supabase.from("profiles").select("id,full_name,role,is_verified,avatar_path,account_status,removed_at").eq("id",user.id).maybeSingle(),
      supabase.from("seller_applications").select("id,store_name,status,admin_note,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(1).maybeSingle(),
      supabase.from("stores").select("id,store_name,logo_url,is_active").eq("owner_id",user.id).maybeSingle(),
      supabase.from("verified_badge_requests").select("id,status,rejection_reason,document_path,created_at").eq("user_id",user.id).eq("verification_type","customer").order("created_at",{ascending:false}).limit(1).maybeSingle()
    ]);
    if (profile.error) throw profile.error;
    if (application.error) throw application.error;
    if (store.error) throw store.error;
    if (verification.error) throw verification.error;
    homeState.accountProfile = profile.data || null;
    if (homeState.accountProfile?.avatar_path) { const {data:avatarBlob,error:avatarError}=await supabase.storage.from("zune-avatars").download(homeState.accountProfile.avatar_path); if (!avatarError && avatarBlob) homeState.accountProfile.avatar_display_url=URL.createObjectURL(avatarBlob); }
    homeState.sellerApplication = application.data || null;
    homeState.sellerStore = store.data || null;
    homeState.customerVerificationRequest = verification.data || null;
    homeState.accountLoadedFor = user.id;
  } catch (error) {
    console.error("ZUNE account load error:",error);
    homeState.accountError = language() === "sw" ? "Imeshindikana kupakia taarifa za akaunti." : "Unable to load account details.";
    // Zuia ukurasa kujirudia kuomba data bila mwisho hitilafu ikitokea.
    homeState.accountLoadedFor = user.id;
  } finally {
    homeState.accountLoading = false;
    if (homeState.activeTab === "me") renderMarketplacePage("me");
  }
}


function navigateWithZuneWave(destination) {
  if (homeState.accountNavigating) return;
  homeState.accountNavigating = true;
  // Ondoa transition overlay ya pili; fungua ukurasa husika moja kwa moja.
  try { destination(); }
  finally { homeState.accountNavigating = false; }
}

function bindAccountEvents() {
  document.querySelectorAll("[data-zune-font]").forEach(button => {
    button.addEventListener("click", async () => {
      const fontId = button.dataset.zuneFont;
      applyZuneFont(fontId, homeState.user?.id);
      document.querySelectorAll("[data-zune-font]").forEach(option => {
        const active = option.dataset.zuneFont === fontId;
        option.classList.toggle("active", active);
        option.setAttribute("aria-pressed", String(active));
        const check = option.querySelector(".z-font-option-check");
        if (check) check.textContent = active ? "✓" : "";
      });
      const status = document.getElementById("z-font-save-status");
      if (!homeState.user?.id) {
        if (status) status.textContent = language() === "sw" ? "Font imehifadhiwa kwenye kifaa hiki." : "Font saved on this device.";
        return;
      }
      if (status) status.textContent = language() === "sw" ? "Inahifadhi..." : "Saving...";
      try {
        await saveAccountPreferenceSection(supabase, homeState.user.id, "appearance", { fontFamily: fontId });
        if (status) status.textContent = language() === "sw" ? "Font yako imehifadhiwa kwenye akaunti." : "Your font preference is saved to your account.";
      } catch (error) {
        console.error("ZUNE font preference sync failed:", error);
        if (status) status.textContent = language() === "sw" ? "Imehifadhiwa kwenye kifaa hiki; usawazishaji wa akaunti haukufanikiwa." : "Saved on this device; account sync could not be completed.";
      }
    });
  });
  document.querySelectorAll("[data-zune-theme]").forEach(button => {
    button.addEventListener("click", () => {
      applyZuneTheme(button.dataset.zuneTheme);
      document.querySelectorAll("[data-zune-theme]").forEach(option => {
        const active = option.dataset.zuneTheme === button.dataset.zuneTheme;
        option.classList.toggle("active", active);
        option.setAttribute("aria-pressed", String(active));
        const check = option.querySelector(".z-theme-check");
        if (check) check.textContent = active ? "✓" : "";
      });
    });
  });
  document.querySelector("[data-open-seller-dashboard]")?.addEventListener("click",()=>navigateWithZuneWave(()=>window.location.assign("https://mrnehemiah.github.io/zuneacts/")));
  document.querySelector("[data-account-profile]")?.addEventListener("click",()=>navigateWithZuneWave(()=>window.location.assign("./privacy-security.html")));
  document.querySelector("[data-account-profile]")?.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();navigateWithZuneWave(()=>window.location.assign("./privacy-security.html"));}});
  document.querySelectorAll("[data-open-settings]").forEach(button=>button.addEventListener("click",()=>navigateWithZuneWave(()=>window.location.assign("./privacy-security.html"))));
  document.querySelector("[data-account-language]")?.addEventListener("click",()=>{
    const next=language()==="sw"?"en":"sw";
    localStorage.setItem("zune_language",next);
    renderMarketplacePage("me");
  });
  document.querySelector("[data-scroll-theme]")?.addEventListener("click",()=>{
    const area=document.getElementById("z-account-theme-area");
    area?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
  });
  document.querySelector("[data-open-fonts]")?.addEventListener("click",event=>{
    const trigger=event.currentTarget;
    const area=document.getElementById("z-account-font-area");
    if(!area) return;
    const opening=area.hidden;
    area.hidden=!opening;
    trigger.setAttribute("aria-expanded",String(opening));
    if(opening) area.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
  });
  document.querySelector("[data-account-orders]")?.addEventListener("click",()=>navigateWithZuneWave(()=>window.location.assign("./tracking.html")));
  document.querySelector("[data-account-saved]")?.addEventListener("click",()=>navigateWithZuneWave(()=>renderMarketplacePage("saved")));
  document.querySelector("[data-account-cart]")?.addEventListener("click",()=>navigateWithZuneWave(()=>renderMarketplacePage("cart")));
  document.getElementById("z-logout-button")?.addEventListener("click",async()=>{
    try { await unregisterZunePushToken(); }
    catch (error) { console.warn("ZUNE push token cleanup:", error); }
    if (typeof homeState.onLogout === "function") { await homeState.onLogout(); return; }
    const {error} = await supabase.auth.signOut({scope: "local"}); if (error) alert(error.message);
  });
  document.getElementById("z-customer-verification-form")?.addEventListener("submit",async event=>{
    event.preventDefault();
    const user = homeState.user;
    const form = event.currentTarget;
    const message = document.getElementById("z-customer-verification-message");
    const submit = document.getElementById("z-customer-verification-submit");
    const formData = new FormData(form);
    const full_name = String(formData.get("full_name") || "").trim();
    const documentFile = formData.get("identity_document");
    if (!user?.id || homeState.accountProfile?.role !== "buyer") {
      if (message) message.textContent = language()==="sw" ? "Verification hii inapatikana kwa akaunti za Customer pekee." : "This verification is only available to customer accounts.";
      return;
    }
    if (full_name.length < 3 || !(documentFile instanceof File) || !documentFile.size) {
      if (message) message.textContent = language()==="sw" ? "Weka jina lako kamili." : "Enter your full name.";
      return;
    }
    if (documentFile.size > 10*1024*1024 || !["image/jpeg","image/png","image/webp","application/pdf"].includes(documentFile.type)) { if(message) message.textContent=language()==="sw"?"Chagua JPG, PNG, WEBP au PDF isiyozidi MB 10.":"Choose JPG, PNG, WEBP or PDF up to 10 MB."; return; }
    if (submit) { submit.disabled = true; submit.textContent = language()==="sw" ? "Inatuma ombi..." : "Submitting..."; }
    if (message) message.textContent = "";
    try {
      const extension = documentFile.type === "application/pdf" ? "pdf" : documentFile.type.split("/")[1].replace("jpeg","jpg");
      const documentPath = user.id + "/customer/" + Date.now() + "-" + Math.random().toString(36).slice(2) + "." + extension;
      const upload = await supabase.storage.from("zune-verification-documents").upload(documentPath, documentFile, {contentType:documentFile.type,upsert:false});
      if (upload.error) throw upload.error;
      if (homeState.customerVerificationRequest?.status === "pending" && !homeState.customerVerificationRequest.document_path) {
        const {data,error}=await supabase.rpc("zune_attach_verification_document",{p_request_id:homeState.customerVerificationRequest.id,p_document_path:documentPath});
        if(error)throw error;
        homeState.customerVerificationRequest=data;
        renderMarketplacePage("me");
        return;
      }
      const { data, error } = await supabase.from("verified_badge_requests").insert({
        user_id: user.id, full_name, business_name: null, verification_type: "customer", document_path: documentPath, status: "pending"
      }).select("id,status,rejection_reason,document_path,created_at").single();
      if (error) throw error;
      homeState.customerVerificationRequest = data;
      renderMarketplacePage("me");
    } catch (error) {
      console.error("ZUNE customer verification:", error);
      if (message) message.textContent = error.message || (language()==="sw" ? "Imeshindikana kutuma ombi. Jaribu tena." : "Could not submit request. Please try again.");
      if (submit) { submit.disabled = false; submit.textContent = language()==="sw" ? "Omba Verified Account" : "Apply for Verified Account"; }
    }
  });

  if(homeState.accountLoadedFor !== homeState.user?.id && !homeState.accountLoading) loadAccountDetails();
}

// 33. MAIN PAGE RENDERER
// --------------------------------------------


/* Apply the signed-in customer's selected template to the live Marketplace UI. */
function applyMarketplaceTemplate() {
  const id = homeState.user?.id;
  let selected = "classic";
  try { if (id) selected = localStorage.getItem("zune_template_customer:" + id) || "classic"; } catch (_) {}
  const allowed = ["classic","editorial","hero","compact","boutique","catalog","stories","minimal","deals","showcase"];
  const template = allowed.includes(selected) ? selected : "classic";
  const marketplace = homeState.app?.querySelector(".z-marketplace");
  if (marketplace) marketplace.setAttribute("data-zune-template", template);
  if (document.getElementById("zuneMarketplaceTemplateStyles")) return;
  const style = document.createElement("style");
  style.id = "zuneMarketplaceTemplateStyles";
  style.textContent = `
    .z-marketplace[data-zune-template="editorial"] .z-home-content{max-width:1240px}.z-marketplace[data-zune-template="editorial"] .z-home-carousel{border-radius:4px;min-height:285px}.z-marketplace[data-zune-template="editorial"] .z-section-heading h2{font-family:Georgia,serif;font-size:20px}.z-marketplace[data-zune-template="editorial"] .z-product-grid{gap:18px}.z-marketplace[data-zune-template="editorial"] .z-product-card{border-radius:5px;box-shadow:none}.z-marketplace[data-zune-template="editorial"] .z-product-media{aspect-ratio:1/1}
    .z-marketplace[data-zune-template="hero"] .z-home-content{max-width:1180px}.z-marketplace[data-zune-template="hero"] .z-home-carousel,.z-marketplace[data-zune-template="hero"] .z-slide-copy{min-height:340px}.z-marketplace[data-zune-template="hero"] .z-home-carousel{border-radius:26px}.z-marketplace[data-zune-template="hero"] .z-home-welcome{display:none}
    .z-marketplace[data-zune-template="compact"] .z-home-header{padding:8px 12px}.z-marketplace[data-zune-template="compact"] .z-home-top{margin-bottom:8px}.z-marketplace[data-zune-template="compact"] .z-icon-button{width:35px;height:35px;border-radius:10px}.z-marketplace[data-zune-template="compact"] .z-search-box{min-height:40px}.z-marketplace[data-zune-template="compact"] .z-home-content{padding:10px}.z-marketplace[data-zune-template="compact"] .z-home-carousel,.z-marketplace[data-zune-template="compact"] .z-slide-copy{min-height:150px}.z-marketplace[data-zune-template="compact"] .z-product-grid{gap:7px}.z-marketplace[data-zune-template="compact"] .z-product-card{border-radius:10px}.z-marketplace[data-zune-template="compact"] .z-product-media{aspect-ratio:1/1}
    .z-marketplace[data-zune-template="boutique"] .z-home-header{background:#28211f;color:#fff;border:0}.z-marketplace[data-zune-template="boutique"] .z-home-header .z-icon-button{background:#3a302d;color:#fff;border-color:#51443f}.z-marketplace[data-zune-template="boutique"] .zune-logo{color:#e5c6a8}.z-marketplace[data-zune-template="boutique"] .z-home-carousel{border-radius:30px 5px 30px 5px}.z-marketplace[data-zune-template="boutique"] .z-product-card{border-radius:4px;box-shadow:none}.z-marketplace[data-zune-template="boutique"] .z-product-media{aspect-ratio:4/5}
    .z-marketplace[data-zune-template="catalog"] .z-home-content{max-width:1300px}.z-marketplace[data-zune-template="catalog"] .z-category-directory{grid-template-columns:repeat(4,minmax(0,1fr))}.z-marketplace[data-zune-template="catalog"] .z-product-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.z-marketplace[data-zune-template="catalog"] .z-product-card{border-radius:9px}.z-marketplace[data-zune-template="catalog"] .z-product-media{aspect-ratio:1/1}
    .z-marketplace[data-zune-template="stories"] .z-home-carousel{border-radius:26px 26px 8px 8px}.z-marketplace[data-zune-template="stories"] .z-category-directory .z-category{min-height:70px;border-radius:18px;white-space:normal}.z-marketplace[data-zune-template="stories"] .z-product-row{grid-auto-columns:minmax(180px,55%)}.z-marketplace[data-zune-template="stories"] .z-product-card{border-radius:22px}
    .z-marketplace[data-zune-template="minimal"] .z-home-header{box-shadow:none;border:0;background:var(--background)}.z-marketplace[data-zune-template="minimal"] .z-icon-button{border:0;background:transparent}.z-marketplace[data-zune-template="minimal"] .z-home-carousel{border-radius:0;min-height:185px}.z-marketplace[data-zune-template="minimal"] .z-slide-copy{min-height:185px}.z-marketplace[data-zune-template="minimal"] .z-product-card{border:0;border-radius:0;box-shadow:none}.z-marketplace[data-zune-template="minimal"] .z-product-media{aspect-ratio:1/1}
    .z-marketplace[data-zune-template="deals"] .z-home-carousel{min-height:255px;border:3px solid #f0a33b}.z-marketplace[data-zune-template="deals"] .z-product-card{border-radius:12px}.z-marketplace[data-zune-template="deals"] .z-product-flag.discount{font-size:10px;padding:6px 9px}
    .z-marketplace[data-zune-template="showcase"] .z-home-content{max-width:1240px}.z-marketplace[data-zune-template="showcase"] .z-home-carousel,.z-marketplace[data-zune-template="showcase"] .z-slide-copy{min-height:310px}.z-marketplace[data-zune-template="showcase"] .z-home-carousel{border-radius:24px}.z-marketplace[data-zune-template="showcase"] .z-product-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.z-marketplace[data-zune-template="showcase"] .z-product-card{border-radius:20px}.z-marketplace[data-zune-template="showcase"] .z-product-media{aspect-ratio:1/1.08}
    @media(min-width:760px){.z-marketplace[data-zune-template="catalog"] .z-product-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.z-marketplace[data-zune-template="showcase"] .z-product-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-width:520px){.z-marketplace[data-zune-template="catalog"] .z-category-directory{grid-template-columns:repeat(2,minmax(0,1fr))}.z-marketplace[data-zune-template="catalog"] .z-product-grid,.z-marketplace[data-zune-template="showcase"] .z-product-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    /* Full-surface template system: themes apply to every Marketplace view, not only Home. */
    .z-marketplace{--z-template-radius:16px;--z-template-shadow:0 8px 26px rgba(18,35,28,.07)}
    .z-marketplace[data-zune-template="classic"]{--background:#f5f8f6;--surface:#fff;--text:#17251f;--text-muted:#718078;--border:#e2ebe5;--primary:#087a55;--z-template-radius:16px}
    .z-marketplace[data-zune-template="editorial"]{--background:#f7f4ef;--surface:#fffdf9;--text:#29251f;--text-muted:#82786d;--border:#e8e0d5;--primary:#8a5b38;--z-template-radius:5px;--z-template-shadow:0 2px 10px rgba(41,37,31,.05);font-family:Georgia,serif}
    .z-marketplace[data-zune-template="hero"]{--background:#101d35;--surface:#192a49;--text:#f4f7ff;--text-muted:#bdc9df;--border:#314565;--primary:#e9b85d;--z-template-radius:22px;--z-template-shadow:0 12px 32px rgba(0,0,0,.2)}
    .z-marketplace[data-zune-template="compact"]{--background:#f2f5f7;--surface:#fff;--text:#1e2933;--text-muted:#71808c;--border:#e0e6eb;--primary:#286b8f;--z-template-radius:9px;--z-template-shadow:0 2px 8px rgba(20,35,45,.05)}
    .z-marketplace[data-zune-template="boutique"]{--background:#f4eee8;--surface:#fffaf5;--text:#34251f;--text-muted:#8a766c;--border:#e8d9cf;--primary:#9a6048;--z-template-radius:4px;--z-template-shadow:0 5px 18px rgba(65,39,28,.08)}
    .z-marketplace[data-zune-template="catalog"]{--background:#f1f5fa;--surface:#fff;--text:#1e2c40;--text-muted:#718198;--border:#dce5f0;--primary:#2864a4;--z-template-radius:10px;--z-template-shadow:0 3px 12px rgba(30,60,95,.07)}
    .z-marketplace[data-zune-template="stories"]{--background:#f7f2fa;--surface:#fff;--text:#30233a;--text-muted:#85748e;--border:#eadff0;--primary:#8b55a5;--z-template-radius:22px;--z-template-shadow:0 8px 24px rgba(75,42,91,.08)}
    .z-marketplace[data-zune-template="minimal"]{--background:#fff;--surface:#fff;--text:#202020;--text-muted:#858585;--border:#ededed;--primary:#333;--z-template-radius:0;--z-template-shadow:none}
    .z-marketplace[data-zune-template="deals"]{--background:#fff8ed;--surface:#fff;--text:#382817;--text-muted:#927b61;--border:#f1dfc5;--primary:#d87519;--z-template-radius:12px;--z-template-shadow:0 5px 18px rgba(154,91,22,.09)}
    .z-marketplace[data-zune-template="showcase"]{--background:#111820;--surface:#1b2732;--text:#f3f6f8;--text-muted:#b4c0c9;--border:#35434e;--primary:#d6aa58;--z-template-radius:20px;--z-template-shadow:0 12px 30px rgba(0,0,0,.22)}
    .z-marketplace{background:var(--background);color:var(--text);min-height:100vh}
    .z-marketplace .z-home,.z-marketplace .z-home-content{background:var(--background);color:var(--text)}
    .z-marketplace .z-home-content{border-color:var(--border)}
    .z-marketplace .z-home-header,.z-marketplace .z-bottom-nav,.z-marketplace .z-account-section,.z-marketplace .z-empty-state,.z-marketplace .z-category-directory,.z-marketplace .z-search-results,.z-marketplace .z-cart-panel,.z-marketplace .z-order-summary{background:var(--surface);color:var(--text);border-color:var(--border)}
    .z-marketplace .z-section-heading h1,.z-marketplace .z-section-heading h2,.z-marketplace .z-page-title,.z-marketplace .z-account-section h2{color:var(--text)}
    .z-marketplace .z-product-card,.z-marketplace .z-category,.z-marketplace .z-account-shortcut,.z-marketplace .z-cart-item,.z-marketplace .z-seller-status{background:var(--surface);color:var(--text);border-color:var(--border);border-radius:var(--z-template-radius);box-shadow:var(--z-template-shadow)}
    .z-marketplace .z-product-card{overflow:hidden}
    .z-marketplace .z-product-card button,.z-marketplace .z-primary-button,.z-marketplace .z-search-submit{border-radius:var(--z-template-radius)}
    .z-marketplace .z-product-card h3,.z-marketplace .z-product-card strong,.z-marketplace .z-product-card .z-product-title{color:var(--text)}
    .z-marketplace .z-product-card p,.z-marketplace .z-product-card small,.z-marketplace .z-muted{color:var(--text-muted)}
    .z-marketplace .z-icon-button,.z-marketplace .z-bottom-nav button{color:var(--text);border-color:var(--border)}
    .z-marketplace .z-bottom-nav{border-top:1px solid var(--border)}
    .z-marketplace .z-home-carousel{border-radius:var(--z-template-radius);overflow:hidden}
    .z-marketplace .z-category{transition:transform .18s ease,box-shadow .18s ease}
    .z-marketplace .z-category:active,.z-marketplace .z-product-card:active{transform:scale(.99)}
    .z-marketplace[data-zune-template="hero"] .z-home-header,.z-marketplace[data-zune-template="showcase"] .z-home-header{background:var(--surface);color:var(--text);border-color:var(--border)}
    .z-marketplace[data-zune-template="hero"] .z-primary-button,.z-marketplace[data-zune-template="showcase"] .z-primary-button{background:var(--primary);color:#17202a}
    .z-marketplace[data-zune-template="minimal"] .z-product-card,.z-marketplace[data-zune-template="minimal"] .z-account-section{box-shadow:none}
    .z-marketplace[data-zune-template="compact"] .z-product-card{border-radius:8px}
    .z-marketplace[data-zune-template="stories"] .z-category{border-radius:22px}
    @media(prefers-reduced-motion:reduce){.z-marketplace .z-category{transition:none}}

    /* Animated Tanzania flag edge for Marketplace product cards. */
    .z-marketplace .z-product-card,
    .z-storefront-sheet .z-product-card{
      border:2px solid transparent !important;
      background-color:transparent !important;
      background-image:
        linear-gradient(var(--surface,#fff),var(--surface,#fff)),
        linear-gradient(135deg,#159447 0 34%,#f6d21a 34% 40%,#171717 40% 60%,#f6d21a 60% 66%,#168bd2 66% 100%) !important;
      background-origin:padding-box,border-box !important;
      background-clip:padding-box,border-box !important;
      background-size:100% 100%,260% 260% !important;
      background-position:center,0% 50% !important;
      animation:zuneTanzaniaFlagEdge 7s ease-in-out infinite !important;
    }
    @keyframes zuneTanzaniaFlagEdge{
      0%,100%{background-position:center,0% 50%}
      50%{background-position:center,100% 50%}
    }
    @media(prefers-reduced-motion:reduce){
      .z-marketplace .z-product-card,
      .z-storefront-sheet .z-product-card{animation:none !important}
    }


  `;
  document.head.appendChild(style);
}

/* Robust animated Tanzania-flag border overlay for all Marketplace product cards. */
function ensureZuneProductFlagMotion(){
  if(document.getElementById("zune-product-flag-motion"))return;
  const style=document.createElement("style");
  style.id="zune-product-flag-motion";
  style.textContent=`
    /* Match the animated Tanzania-flag edge used by ZUNEACTS product cards. */
    .z-marketplace .z-product-card,
    .z-storefront-sheet .z-product-card{
      border:2px solid transparent!important;
      background:
        linear-gradient(var(--surface,#fff),var(--surface,#fff)) padding-box,
        linear-gradient(135deg,
          #1eb53a 0%,#1eb53a 22%,
          #fcd116 22%,#fcd116 27%,
          #111 27%,#111 70%,
          #fcd116 70%,#fcd116 75%,
          #00a3dd 75%,#00a3dd 100%) border-box!important;
      background-size:auto,260% 260%!important;
      background-position:0 0,0% 50%!important;
      animation:zuneTanzaniaFlagFlow 7s ease-in-out infinite!important;
    }
    .z-marketplace .z-product-card:hover,
    .z-storefront-sheet .z-product-card:hover{
      background-position:0 0,100% 50%!important;
      box-shadow:0 12px 28px #153d2918;
    }
    @keyframes zuneTanzaniaFlagFlow{
      0%{background-position:0 0,0% 50%}
      50%{background-position:0 0,100% 50%}
      100%{background-position:0 0,0% 50%}
    }
    @media(prefers-reduced-motion:reduce){
      .z-marketplace .z-product-card,
      .z-storefront-sheet .z-product-card{animation:none!important}
    }
  `;
  document.head.appendChild(style);
}

async function renderMarketplacePage(page) {
  if (page !== "collection") homeState.homeCollection = "";
  if (homeState.activeTab === "live" && page !== "live" && homeState.liveAutoNextTimer) {
    window.clearInterval(homeState.liveAutoNextTimer);
    homeState.liveAutoNextTimer = null;
  }
  if (homeState.activeTab === "live" && page !== "live" && homeState.liveSelectedId) preserveLiveMiniPlayer();
  if (page === "live" && homeState.liveMiniPlayer) closeLiveMiniPlayer(false);
  ensureZuneProductFlagMotion();
  ensureHomeVisualEnhancements();
  ensurePremiumSearchStyles();
  homeState.activeTab = page;
  window.dispatchEvent(new CustomEvent("zune:navigation-active", { detail: { page } }));
  if (page !== "home" && homeState.carouselTimer) {
    clearInterval(homeState.carouselTimer);
    homeState.carouselTimer = null;
  }

  if (homeState.observer) {
    homeState.observer.disconnect();
    homeState.observer = null;
  }

  const app = homeState.app;

  if (!app) return;

  if (page === "seller") {
    window.location.assign("https://mrnehemiah.github.io/zuneacts/");
    return;
  }

  let content;

  switch (page) {
    case "home":
      content = renderHomePage();
      break;

    case "explore":
      content = renderExplorePage();
      break;

    case "collection":
      content = renderHomeCollectionPage();
      break;

    case "stores":
      content = renderStoresPage();
      break;

    case "categories":
      content = renderCategoriesPage();
      break;

    case "live":
      content = renderLivePage();
      break;

    case "reels":
      content = renderReelsPage();
      break;

    case "cart":
      if (!cartModule) {
        app.innerHTML = '<section class="z-cart-loading" role="status" aria-live="polite"><div class="z-cart-brand-loader" aria-hidden="true"><span style="--i:0">Ⓩ</span><span style="--i:1">Ⓤ</span><span style="--i:2">Ⓝ</span><span style="--i:3">Ⓔ</span></div></section>';
        try {
          cartModule = await import("./cart.js?v=20261128-smart-3d-fix1");
        } catch (error) {
          console.error("ZUNE cart module could not be loaded:", error);
          app.innerHTML = '<section class="z-cart-loading" role="alert"><h2>Kikapu hakijafunguka</h2><p>Tafadhali jaribu tena.</p><button type="button" id="z-cart-retry">Jaribu tena</button></section>';
          app.querySelector("#z-cart-retry")?.addEventListener("click", () => renderMarketplacePage("cart"));
          return;
        }
        if (homeState.activeTab !== "cart") return;
      }
      content = renderCartPage();
      break;

    case "wallet":
      content = '<section class="z-home z-wallet-host"><main class="z-home-content"><div id="z-wallet-root"></div></main></section>';
      break;

    case "saved":
      content = renderSavedPage();
      break;

    case "me":
      content = renderAccountPage();
      break;

    case "features":
      content = '<div id="z-feature-suite-root"></div>';
      break;

    default:
      homeState.activeTab = "home";
      content = renderHomePage();
  }

  app.innerHTML = `
    <div class="z-marketplace">

      ${content}

      ${renderBottomNavigation()}

    </div>
  `;

  if (homeState.activeTab !== "live") renderLiveMiniPlayer();
  applyMarketplaceTemplate();
  renderSponsoredPlacementBlocks();
  bindSponsoredAdEvents();
  bindNavigation();
  app.querySelectorAll("[data-open-features]").forEach(button => {
    button.addEventListener("click", () => renderMarketplacePage("features"));
  });

  switch (homeState.activeTab) {
    case "home":
      bindHomeEvents();
      observeInfiniteScroll();
      break;

    case "explore":
      bindExploreEvents();
      observeInfiniteScroll();
      break;

    case "collection":
      bindHomeCollectionEvents();
      break;

    case "stores":
      bindStoresPage();
      void loadMarketplaceStores();
      break;

    case "categories":
      bindCategoriesPage();
      break;

    case "live":
      bindLivePage();
      break;

    case "reels":
      bindReelsEvents();
      break;

    case "cart":
      bindCartEvents();
      break;

    case "wallet":
      try {
        if (!walletModule) walletModule = await import("./wallet.js?v=20261126-wallet-1");
        if (homeState.activeTab !== "wallet") return;
        await walletModule.mountWallet({ root: app.querySelector("#z-wallet-root"), supabase, user: homeState.user, language: language() });
      } catch (error) {
        console.error("ZUNE Wallet could not initialize:", error);
        const host = app.querySelector("#z-wallet-root");
        if (host) host.innerHTML = '<section class="z-empty-state"><h2>Wallet haijafunguka</h2><p>Tafadhali jaribu tena.</p></section>';
      }
      break;

    case "saved":
      bindSavedEvents();
      break;

    case "me":
      bindAccountEvents();
      break;

    case "features":
      try {
        const featureModule = await import("./marketplace-features.js?v=20261128-phase2-final-4");
        await featureModule.mountMarketplaceFeatures({
          root: app.querySelector("#z-feature-suite-root"),
          user: homeState.user,
          language: language(),
          onHome: () => renderMarketplacePage("home"),
          onOpenProduct: product => openProductDetails(product)
        });
      } catch (error) {
        console.error("ZUNE feature suite could not be loaded:", error);
        const featureRoot = app.querySelector("#z-feature-suite-root");
        if (featureRoot) featureRoot.innerHTML = '<section class="z-empty-state"><h2>Vipengele havijafunguka</h2><p>Tafadhali jaribu tena.</p></section>';
      }
      break;
  }

  updateCartBadges();
}

// --------------------------------------------
// 34. INITIALIZE MARKETPLACE
// --------------------------------------------

export async function renderMarketplaceHome({
  app,
  user,
  onLogout
}) {
  if (!app) {
    console.error("ZUNE: App container haijapatikana.");
    return;
  }

  homeState.app = app;
  homeState.user = user || null;
  homeState.onLogout = onLogout || null;
  homeState.privacyPreferences = { personalized: false };
  if (homeState.user?.id) {
    const privacyUserId = homeState.user.id;
    void loadAccountPreferences(supabase, privacyUserId).then(preferences => {
      const privacy = preferences.privacy && typeof preferences.privacy === "object" ? preferences.privacy : {};
      const appearance = preferences.appearance && typeof preferences.appearance === "object" ? preferences.appearance : {};
      homeState.privacyPreferences = { personalized: privacy.personalized !== false };
      if (homeState.user?.id === privacyUserId && appearance.fontFamily) {
        applyZuneFont(appearance.fontFamily, privacyUserId);
        if (homeState.activeTab === "me") renderMarketplacePage("me");
      }
      if (homeState.user?.id === privacyUserId && homeState.activeTab === "home") {
        renderMarketplacePage("home");
      }
    }).catch(error => {
      console.warn("ZUNE privacy preferences unavailable; personalized ranking stays off:", error?.message || error);
    });
  }
  // Cart na Wishlist ni za akaunti iliyoingia pekee; cloud ndiyo chanzo kikuu baada ya migration ya kwanza.
  homeState.saved = readUserStorage("zune_saved_products", []);
  homeState.cart = readUserStorage("zune_cart", []);
  // Usawazishaji wa Cart/Wishlist ufanyike nyuma; usizuie Marketplace kuonekana.
  if (homeState.user?.id) {
    const userId = homeState.user.id;
    const marker = "zune_collections_cloud_ready:" + userId;
    void (async () => {
      try {
        const [cloudCart, cloudSaved] = await Promise.all([
          supabase.from("cart_items").select("product_id,variant_id,quantity").eq("user_id", userId),
          supabase.from("wishlists").select("product_id").eq("user_id", userId)
        ]);
        if (cloudCart.error) throw cloudCart.error;
        if (cloudSaved.error) throw cloudSaved.error;

        // Tumia hali ya sasa ya kifaa ili bidhaa zilizoongezwa wakati wa sync zisipotee.
        if (localStorage.getItem(marker) !== "1") {
          const cartMap = new Map((cloudCart.data || []).map(row => [String(row.product_id)+"::"+String(row.variant_id||""), { productId: row.product_id, variantId:row.variant_id||null, quantity: Number(row.quantity) || 1 }]));
          homeState.cart.forEach(item => {
            const id = String(item.productId)+"::"+String(item.variantId||""), existing = cartMap.get(id);
            cartMap.set(id, { productId: item.productId, variantId:item.variantId||null, quantity: Math.max(Number(item.quantity) || 1, existing?.quantity || 1) });
          });
          homeState.cart = [...cartMap.values()];
          await saveCart();
          const cartCheck = await supabase.from("cart_items").select("product_id").eq("user_id", userId);
          if (cartCheck.error) throw cartCheck.error;
          if ((cartCheck.data || []).length !== homeState.cart.length) throw new Error("Cart cloud sync verification failed");

          const savedSet = new Set((cloudSaved.data || []).map(row => String(row.product_id)));
          homeState.saved.forEach(id => savedSet.add(String(id)));
          homeState.saved = [...savedSet];
          const cloudSavedSet = new Set((cloudSaved.data || []).map(row => String(row.product_id)));
          for (const id of homeState.saved.filter(value => !cloudSavedSet.has(String(value)))) {
            const result = await supabase.from("wishlists").insert({ user_id: userId, product_id: id });
            if (result.error && result.error.code !== "23505") throw result.error;
          }
          localStorage.setItem(marker, "1");
        } else {
          homeState.cart = (cloudCart.data || []).map(row => ({ productId: row.product_id, variantId:row.variant_id||null, quantity: row.quantity }));
          homeState.saved = (cloudSaved.data || []).map(row => row.product_id);
        }
        // Usihamishe data ya akaunti nyingine ikiwa mtumiaji amebadilisha session.
        if (homeState.user?.id !== userId) return;
        localStorage.setItem("zune_cart:" + userId, JSON.stringify(homeState.cart));
        localStorage.setItem("zune_saved_products:" + userId, JSON.stringify(homeState.saved));
        updateCartBadges();
        if (homeState.activeTab === "cart" || homeState.activeTab === "saved") {
          void renderMarketplacePage(homeState.activeTab);
        }
      } catch (error) {
        console.warn("ZUNE cloud collections load; using this device cache:", error.message);
      }
    })();
  }
  homeState.cartProducts = [];
  homeState.cartProductsKey = "";
  homeState.cartProductsLoading = false;
  homeState.cartProductsError = false;

  applyZuneTheme(localStorage.getItem("zune_theme") || "emerald");
  const fontUserId = homeState.user?.id;
  const cachedFont = fontUserId ? localStorage.getItem(`zune_marketplace_font:${fontUserId}`) : null;
  applyZuneFont(cachedFont || "inter", fontUserId);
  addHomeStyles();

  // Fungua sehemu iliyoombwa na kiungo cha Marketplace, kama ipo.
  const queryParams = new URLSearchParams(window.location.search);
  const requestedTab = queryParams.get("tab");
  const requestedSearch = queryParams.get("q");
  if (requestedSearch) homeState.search = requestedSearch.slice(0, 160);
  const allowedTabs = new Set(["home", "live", "reels", "explore", "stores", "categories", "cart", "saved", "wallet", "me", "features"]);
  const initialTab = allowedTabs.has(requestedTab) ? requestedTab : (requestedSearch ? "explore" : "home");

  // Onyesha ukurasa ulioombwa mara moja.
  renderMarketplacePage(initialTab);

  // Marketplace shell iko tayari. Ficha splash sasa; data ipakiwe bila kuzuia app.
  window.dispatchEvent(new Event("zune:app-ready"));

  // Pakia categories na bidhaa nyuma. Mtumiaji anaweza kutumia app wakati huo.
  void Promise.all([
    loadCategories(),
    loadProducts(true)
  ]).then(async () => {
    if (homeState.app && homeState.activeTab === initialTab) {
      renderMarketplacePage(initialTab);
    }
    // Public storefront links can open the same full product-detail experience as Marketplace cards.
    const sharedProductId = new URLSearchParams(window.location.search).get("product_id");
    if (sharedProductId && /^[0-9a-f-]{16,}$/i.test(sharedProductId)) {
      try {
        const { data: sharedProduct, error: sharedProductError } = await supabase
          .from("products").select("*").eq("id", sharedProductId)
          .eq("moderation_status", "approved").is("removed_at", null).maybeSingle();
        if (sharedProductError) throw sharedProductError;
        if (!sharedProduct) throw new Error("Product is unavailable or no longer published.");
        if (sharedProduct.vendor_id) {
          const { data: store } = await supabase.from("stores")
            .select("store_code,store_name,verification_status,district,region,address")
            .eq("owner_id", sharedProduct.vendor_id).eq("is_active", true).maybeSingle();
          if (store) sharedProduct.__zuneStore = store;
        }
        openProductDetails(sharedProduct);
      } catch (error) {
        console.warn("ZUNE shared product link:", error?.message || error);
      }
    }
  }).catch(error => {
    console.warn("ZUNE: bidhaa au categories hazijapakiwa bado:", error?.message || error);
  });
}

// ============================================
// MWISHO WA HOME.JS
// ZUNE MARKETPLACE 2.0
// ============================================