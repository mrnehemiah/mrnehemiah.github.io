
import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";
import { loadAccountPreferences } from "./account-preferences.js?v=account-preferences-v1-20261129";

/* =====================================
   ZUNE NOTIFICATION BELL
===================================== */

let currentUser = null;
let realtimeChannel = null;
let authListener = null;
let observer = null;
let bellMount = null;
let unreadCount = 0;
let notificationPreferences = { orders: true, messages: true, promotions: true, account: true };
let notificationPreferencesLoaded = false;

/* =====================================
   STYLES
===================================== */

function addStyles() {
  if (document.getElementById("zune-bell-styles")) return;

  const style = document.createElement("style");
  style.id = "zune-bell-styles";

  style.textContent = `
    .zune-bell-mount {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .zune-bell-link {
      position: relative;
      width: 42px;
      height: 42px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 1px solid var(--border-color, #e5ebe7);
      border-radius: 13px;
      background: var(--bg-secondary, #f5f7f6);
      color: var(--text-primary, #17231e);
      text-decoration: none;
      font-size: 20px;
      cursor: pointer;
    }

    .zune-bell-count {
      position: absolute;
      top: 1px;
      right: 1px;
      width: 9px;
      min-width: 9px;
      height: 9px;
      padding: 0;
      display: block;
      border: 2px solid var(--bg-primary, #fff);
      border-radius: 50%;
      background: #e54848;
      color: transparent;
      font-size: 0;
      box-shadow: 0 0 0 2px rgba(229,72,72,.10);
    }

    .zune-bell-count[hidden] {
      display: none;
    }
    .zune-priority-alert{position:fixed;z-index:9999;top:calc(env(safe-area-inset-top,0px) + 12px);left:50%;transform:translate(-50%,-145%);width:min(560px,calc(100vw - 24px));display:flex;align-items:center;gap:11px;padding:13px 14px;border:1px solid #b9dfc8;border-radius:17px;background:rgba(250,255,251,.97);color:#153b2a;text-align:left;box-shadow:0 16px 42px rgba(6,48,29,.20);backdrop-filter:blur(16px);opacity:0;pointer-events:none;transition:transform .28s ease,opacity .28s ease}
    .zune-priority-alert.show{transform:translate(-50%,0);opacity:1;pointer-events:auto}
    .zune-priority-alert-mark{width:35px;height:35px;flex:0 0 35px;display:grid;place-items:center;border-radius:12px;background:#087a55;color:#fff;font-weight:900}
    .zune-priority-alert-copy{display:grid;gap:3px;min-width:0;flex:1}
    .zune-priority-alert-copy strong{font-size:12px;line-height:1.3}
    .zune-priority-alert-copy small{font-size:10px;line-height:1.4;color:#557061;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .zune-priority-alert-close{font-size:20px;color:#63816f}
    @media(prefers-color-scheme:dark){.zune-priority-alert{background:rgba(17,35,26,.97);color:#e7f5ec;border-color:#345e46}.zune-priority-alert-copy small{color:#a8c4b2}}
  `;

  document.head.appendChild(style);
}

/* =====================================
   FIND HOME HEADER
===================================== */

function findHomeActions() {
  const actions = document.querySelector(".z-home-actions");

  if (!actions) return;

  // The home-page notification link is rendered in home.js and stays visible
  // before authentication and unread-count loading complete.
  const staticBell = actions.querySelector("[data-open-notifications]");
  if (staticBell) {
    bellMount = staticBell;
    renderBell();
    return;
  }

  if (!currentUser) return;

  // MutationObserver also sees changes made inside the bell itself.
  // Do not re-render when the bell is already mounted, or the observer
  // would trigger itself continuously and freeze the entire marketplace.
  if (bellMount && bellMount.isConnected && actions.contains(bellMount)) {
    return;
  }

  if (!bellMount || !bellMount.isConnected) {
    bellMount = document.createElement("div");
    bellMount.className = "zune-bell-mount";
    bellMount.id = "zune-notification-bell";
  }

  // Keep notifications first in the approved header order: Notifications, Cart, Account.
  actions.prepend(bellMount);
  renderBell();
}

/* =====================================
   RENDER BELL
===================================== */

function renderBell() {
  if (!bellMount) return;

  // Preserve the static Home Page link and only refresh its unread badge.
  if (bellMount.matches("[data-open-notifications]")) {
    const badge = bellMount.querySelector("[data-notification-count]");
    if (badge) {
      const shouldHide = unreadCount === 0;
      const label = unreadCount ? (unreadCount + " unread notifications") : "No unread notifications";
      if (badge.hidden !== shouldHide) badge.hidden = shouldHide;
      if (badge.textContent !== "") badge.textContent = "";
      badge.setAttribute("aria-label", label);
      badge.title = label;
      badge.style.cssText = shouldHide
        ? "display:none!important"
        : "display:block!important;position:absolute;top:-2px;right:-2px;width:9px;min-width:9px;height:9px;padding:0;border:2px solid #fff;border-radius:50%;background:#e54848;color:transparent;font-size:0;line-height:0;box-shadow:0 0 0 2px rgba(229,72,72,.10)";
    }
    return;
  }

  if (!currentUser) return;

  addStyles();

  bellMount.innerHTML = "";

  const link = document.createElement("a");
  link.href = "./notifications.html";
  link.className = "zune-bell-link";
  link.setAttribute("aria-label", "Notifications");
  link.title = "Notifications";

  const icon = document.createElement("span");
  icon.textContent = "🔔";

  const badge = document.createElement("span");
  badge.className = "zune-bell-count";
  badge.hidden = unreadCount === 0;
  badge.textContent = "";
  badge.setAttribute("aria-label", unreadCount + " unread notifications");
  badge.title = unreadCount + " unread notifications";

  link.append(icon, badge);
  bellMount.appendChild(link);
}

/* =====================================
   LOAD UNREAD COUNT
===================================== */

async function loadUnreadCount() {
  if (!currentUser) return;

  const userId = currentUser.id;

  const { data, error } = await supabase
    .from("notifications")
    .select("type")
    .eq("user_id", userId)
    .eq("is_read", false);

  if (error) {
    console.error("ZUNE notification bell:", error);
    return;
  }

  if (currentUser?.id !== userId) return;

  if (!notificationPreferencesLoaded) {
    try {
      const saved = await loadAccountPreferences(supabase, userId);
      let section = saved.notifications && typeof saved.notifications === "object" ? saved.notifications : null;
      if (!section) {
        const legacyRaw = localStorage.getItem("zune_notification_preferences:" + userId) || localStorage.getItem("zune_notification_preferences");
        if (legacyRaw) {
          try {
            const legacy = JSON.parse(legacyRaw);
            if (legacy && typeof legacy === "object" && !Array.isArray(legacy)) section = legacy;
          } catch (migrationError) {
            console.warn("ZUNE legacy notification preferences:", migrationError);
          }
        }
      }
      notificationPreferences = { ...notificationPreferences, ...(section || {}) };
    } catch (preferenceError) {
      console.warn("ZUNE notification preferences:", preferenceError);
    }
    notificationPreferencesLoaded = true;
  }
  unreadCount = (data || []).filter(item => {
    const type = String(item.type || "").toLowerCase();
    const orderTypes = ["order", "new_order", "order_update", "payment", "refund", "wallet", "wallet_update", "wallet_transaction", "commission"];
    const messageTypes = ["message", "review", "comment", "like", "follow", "reel", "reels", "reel_like", "reel_comment"];
    const storeTypes = ["seller_application","seller_approved","seller_rejected","store","store_update","store_verification","store_verification_pending","store_verification_approved","store_verification_rejected"];
    const promotionTypes = ["promotion", "promotions", "coupon", "offer"];
    const group = orderTypes.includes(type) ? "orders"
      : messageTypes.includes(type) ? "messages"
      : storeTypes.includes(type) ? "stores"
      : promotionTypes.includes(type) ? "promotions"
      : "account";
    const criticalSecurity = type.startsWith("security") || ["account_locked","account_email_changed","account_password_changed","account_password_reset"].includes(type);
    return criticalSecurity || notificationPreferences[group] !== false;
  }).length;

  renderBell();
}

/* =====================================
   REALTIME
===================================== */

function notificationGroup(type) {
  const value = String(type || "").toLowerCase();
  const orderTypes = ["order","new_order","order_update","payment","refund","wallet","wallet_update","wallet_transaction","commission"];
  const messageTypes = ["message","review","comment","like","follow","reel","reels","reel_like","reel_comment"];
  const storeTypes = ["seller_application","seller_approved","seller_rejected","store","store_update","store_verification","store_verification_pending","store_verification_approved","store_verification_rejected"];
  const promotionTypes = ["promotion","promotions","coupon","offer"];
  return orderTypes.includes(value) ? "orders" : messageTypes.includes(value) ? "messages" : storeTypes.includes(value) ? "stores" : promotionTypes.includes(value) ? "promotions" : "account";
}
function isQuietHours() {
  if (notificationPreferences.dnd !== true) return false;
  const parse = value => {
    const [h,m] = String(value || "").split(":").map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  };
  const start = parse(notificationPreferences.dndStart || "22:00");
  const end = parse(notificationPreferences.dndEnd || "07:00");
  if (start === null || end === null) return false;
  let current = new Date();
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: notificationPreferences.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(current).split(":").map(Number);
    current = new Date(0);
    current.setUTCHours(parts[0], parts[1], 0, 0);
  } catch { return false; }
  const minutes = current.getUTCHours() * 60 + current.getUTCMinutes();
  return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}
function showPriorityAlert(notification) {
  if (!notification || document.visibilityState !== "visible") return;
  const type = String(notification.type || "").toLowerCase();
  const group = notificationGroup(type);
  const security = type.startsWith("security") || ["account_locked","account_password_changed","account_password_reset"].includes(type);
  if (notificationPreferences[group] === false && !security) return;
  const priority = String(notification.data?.priority || "").toLowerCase();
  const important = security || ["critical","high"].includes(priority) || group === "orders" || type.startsWith("driver_delivery_");
  if (!important || (isQuietHours() && !security)) return;
  let banner = document.getElementById("zune-priority-alert");
  if (!banner) {
    banner = document.createElement("button");
    banner.id = "zune-priority-alert";
    banner.type = "button";
    banner.className = "zune-priority-alert";
    banner.innerHTML = '<span class="zune-priority-alert-mark">Z</span><span class="zune-priority-alert-copy"><strong></strong><small></small></span><span class="zune-priority-alert-close" aria-hidden="true">×</span>';
    document.body.appendChild(banner);
  }
  const title = notification.title_sw || notification.title_en || "ZUNE";
  const body = notification.body_sw || notification.body_en || "Una taarifa mpya muhimu.";
  banner.querySelector("strong").textContent = title;
  banner.querySelector("small").textContent = body;
  banner.onclick = () => {
    try {
      const target = new URL(notification.action_url || "./notifications.html", window.location.origin);
      window.location.href = target.origin === window.location.origin ? target.href : "./notifications.html";
    } catch { window.location.href = "./notifications.html"; }
  };
  banner.classList.add("show");
  window.clearTimeout(banner._hideTimer);
  banner._hideTimer = window.setTimeout(() => banner.classList.remove("show"), 6500);
}
function subscribeRealtime() {
  if (!currentUser) return;

  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }

  realtimeChannel = supabase
    .channel(`zune-bell-${currentUser.id}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${currentUser.id}`
      },
      (payload) => {
        if (payload.eventType === "INSERT") showPriorityAlert(payload.new);
        loadUnreadCount();
      }
    )
    .subscribe();
}

/* =====================================
   SIGN IN / SIGN OUT
===================================== */

async function setUser(user) {
  if (currentUser?.id === user?.id) return;

  if (realtimeChannel) {
    await supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }

  currentUser = user || null;
  unreadCount = 0;
  notificationPreferences = { orders: true, messages: true, stores: true, promotions: true, account: true };
  notificationPreferencesLoaded = false;
  bellMount = null;

  if (!currentUser) return;

  findHomeActions();

  await loadUnreadCount();

  subscribeRealtime();
}

/* =====================================
   WATCH HOME HEADER
===================================== */

function watchHomeHeader() {
  if (observer) observer.disconnect();

  observer = new MutationObserver(records => {
    if (!currentUser) return;

    // Ignore mutations produced by this notification bell itself. Otherwise
    // updating its badge can wake the observer and cause repeated DOM work.
    if (bellMount && records.length && records.every(record =>
      record.target === bellMount || bellMount.contains(record.target)
    )) return;

    findHomeActions();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

/* =====================================
   INITIALIZE
===================================== */

function initialize() {
  // Start only after the main application has rendered its first screen.
  // Supabase emits INITIAL_SESSION with the locally persisted session, so
  // this module does not need a second getUser() request during startup.
  watchHomeHeader();

  if (!authListener) {
    authListener = supabase.auth.onAuthStateChange((_event, session) => {
      void setUser(session?.user || null).catch(error => {
        console.warn("ZUNE notification session update:", error);
      });
    });
  }
}

/* =====================================
   CLEANUP
===================================== */

window.addEventListener("pagehide", () => {
  if (observer) observer.disconnect();

  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
});

/* =====================================
   START
===================================== */

initialize();
