
import { supabase } from "./supabase.js?v=phase6-push-token-ownership-20261128";
import { loadAccountPreferences, saveAccountPreferenceSection } from "./account-preferences.js?v=account-preferences-v1-20261129";
import { setupZunePushNotifications } from "./push-notifications.js?v=phase6-push-token-ownership-20261128";

/* =========================================
   ZUNE MARKETPLACE NOTIFICATIONS
========================================= */

const list = document.getElementById("notifications-list");
const unreadCount = document.getElementById("notification-unread-count");
const messageBox = document.getElementById("notifications-message");
const markAllButton = document.getElementById("mark-all-notifications-read");
const settingsButton = document.getElementById("notification-settings-button");
const preview = document.getElementById("notification-preview");
const previewDialog = preview && preview.querySelector(".z-preview-dialog");
const previewTitle = document.getElementById("z-preview-title");
const previewBody = document.getElementById("z-preview-body");
const previewTime = document.getElementById("z-preview-time");
const previewIcon = document.getElementById("z-preview-icon");
const previewType = document.getElementById("z-preview-type");
const previewUnread = document.getElementById("z-preview-unread");
const previewDetails = document.getElementById("z-preview-details");
const previewActions = document.getElementById("z-preview-actions");


let currentUser = null;
let notifications = [];
let currentFilter = "all";
let currentCategory = "all";
let realtimeChannel = null;
let currentLanguage = "sw";
let notificationPreferences = { orders: true, messages: true, stores: true, promotions: true, account: true, push: true, sound: true, vibration: true, dnd: false, privatePreview: true, grouping: true, soundProfile: "zune", retention: "7" };

const translations = {
  sw: {
    loading: "Inapakia taarifa zako...",
    login: "Ingia kwenye akaunti yako kuona notifications.",
    loadError: "Imeshindikana kupakia notifications.",
    empty: "Hakuna taarifa kwa sasa",
    emptyDescription: "Taarifa zako mpya zitaonekana hapa.",
    markAll: "Soma zote",
    markedAll: "Notifications zote zimesomwa.",
    markError: "Imeshindikana kusoma notifications.",
    delete: "Futa",
    deleteError: "Imeshindikana kufuta notification.",
    settings: "Mipangilio ya arifa",
    preferencesSaved: "Mapendeleo ya arifa yamehifadhiwa kwenye akaunti yako.",
    preferencesSaveError: "Imeshindikana kuhifadhi mapendeleo. Jaribu tena.",
    preferencesLoadError: "Mapendeleo hayajapakiwa; mipangilio ya kawaida inatumika.",
    ago: "iliyopita",
    justNow: "Sasa hivi",
    minute: "dakika",
    hour: "saa",
    day: "siku",
    all: "Zote",
    unread: "Hazijasomwa",
    read: "Zilizosomwa",
    newActivity: "Shughuli Mpya",
    noNewActivity: "Hakuna shughuli mpya kwa sasa."
  },

  en: {
    loading: "Loading your notifications...",
    login: "Please sign in to view your notifications.",
    loadError: "Failed to load notifications.",
    empty: "No notifications yet",
    emptyDescription: "Your new notifications will appear here.",
    markAll: "Mark all read",
    markedAll: "All notifications marked as read.",
    markError: "Could not mark notifications as read.",
    delete: "Delete",
    deleteError: "Could not delete notification.",
    settings: "Notification settings",
    preferencesSaved: "Notification preferences saved to your account.",
    preferencesSaveError: "Could not save preferences. Please try again.",
    preferencesLoadError: "Preferences could not be loaded; defaults are active.",
    ago: "ago",
    justNow: "Just now",
    minute: "minute",
    hour: "hour",
    day: "day",
    all: "All",
    unread: "Unread",
    read: "Read",
    newActivity: "New Activity",
    noNewActivity: "There is no new activity right now."
  }
};

function t(key) {
  return translations[currentLanguage]?.[key] || translations.sw[key] || key;
}

/* =========================================
   LANGUAGE
========================================= */

function detectLanguage() {
  const savedLanguage =
    localStorage.getItem("zune-language") ||
    localStorage.getItem("zuneLanguage") ||
    localStorage.getItem("language");

  currentLanguage = savedLanguage === "en" ? "en" : "sw";
}

function updateLanguageLabels() {
  document.documentElement.lang = currentLanguage;

  const subtitle = document.querySelector(
    ".z-notifications-heading p"
  );

  if (subtitle) {
    subtitle.textContent =
      currentLanguage === "sw"
        ? "Arifa na taarifa za akaunti yako"
        : "Alerts and updates about your account";
  }

  const tabs = document.querySelectorAll(".z-notification-tab");

  tabs.forEach((tab) => {
    const filter = tab.dataset.filter;

    tab.textContent = t(filter);
  });

  markAllButton.textContent = t("markAll");
  const newActivityLabel = document.querySelector("[data-new-activity-label]");
  if (newActivityLabel) newActivityLabel.textContent = t("newActivity");
}

/* =========================================
   MESSAGE
========================================= */

function showMessage(message) {
  if (!messageBox) return;

  messageBox.textContent = message;
  messageBox.hidden = false;
}

function hideMessage() {
  if (!messageBox) return;

  messageBox.hidden = true;
  messageBox.textContent = "";
}

/* =========================================
   NOTIFICATION TIME
========================================= */

function formatTime(dateValue) {
  const date = new Date(dateValue);
  const now = new Date();

  const difference = Math.max(0, now - date);

  const minutes = Math.floor(difference / 60000);
  const hours = Math.floor(difference / 3600000);
  const days = Math.floor(difference / 86400000);

  if (minutes < 1) {
    return t("justNow");
  }

  if (minutes < 60) {
    return `${minutes} ${t("minute")} ${t("ago")}`;
  }

  if (hours < 24) {
    return `${hours} ${t("hour")} ${t("ago")}`;
  }

  if (days < 7) {
    return `${days} ${t("day")} ${t("ago")}`;
  }

  return new Intl.DateTimeFormat(
    currentLanguage === "sw" ? "sw-TZ" : "en-US",
    {
      day: "numeric",
      month: "short",
      year: "numeric"
    }
  ).format(date);
}

/* =========================================
   NOTIFICATION ICONS
========================================= */

function getNotificationIcon(type) {
  const map = {
    order:"shopping-cart",order_received:"shopping-cart",new_order:"shopping-cart",order_update:"package",seller_new_order:"shopping-cart",payment:"credit-card",
    refund:"rotate-ccw",wallet:"wallet",wallet_update:"wallet",wallet_transaction:"wallet",commission:"coins",
    message:"message-circle",review:"star",comment:"message-circle",like:"heart",follow:"users",
    reel:"clapperboard",reels:"clapperboard",reel_comment:"message-circle",reel_like:"heart",reel_follow:"users",promotion:"tag",coupon:"tag",offer:"tag",
    seller_application:"store",seller_approved:"badge-check",seller_rejected:"file-warning",
    store:"store",store_update:"store",store_verification:"store",security:"shield-check",
    login:"shield-check",device_login:"shield-check",new_device_login:"shield-check",
    password_change:"key",account:"user",announcement:"megaphone",general:"bell"
  };
  return map[String(type || "general").toLowerCase()] || "bell";
}
function notificationIconMarkup(type) {
  const paths = {
    "shopping-cart":'<circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M2 3h2l2.5 12h12L21 7H5"/>',
    package:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M3 8v9l9 5 9-5V8m-9 5v9"/>',
    "credit-card":'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    "rotate-ccw":'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    wallet:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 9h18m-5 5h2"/>',
    coins:'<circle cx="8" cy="8" r="5"/><path d="M8 5v6m-2-4h4m3 4a5 5 0 1 0 5-5"/>',
    "message-circle":'<path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.3A8 8 0 1 1 21 11.5Z"/>',
    star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    heart:'<path d="M20.8 8.8c0 5.5-8.8 11-8.8 11s-8.8-5.5-8.8-11A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.8 2.8Z"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7a4 4 0 0 1 0 8"/>',
    clapperboard:'<path d="M3 7h18v14H3zM3 7l2-4h16l-2 4M8 3l3 4m3-4 3 4"/>',
    tag:'<path d="m20 13-7 7L3 10V3h7l10 10Z"/><circle cx="7.5" cy="7.5" r="1"/>',
    store:'<path d="M3 10h18l-2-6H5l-2 6Z"/><path d="M5 10v10h14V10M9 20v-6h6v6"/>',
    "badge-check":'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    "file-warning":'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6m-8 4v4m0 3h.01"/>',
    "shield-check":'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    key:'<circle cx="8" cy="15" r="5"/><path d="m12 11 8-8m-3 3 3 3"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    megaphone:'<path d="m3 11 18-5v12L3 13v-2Z"/><path d="M7 14l2 6h4"/>',
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>'
  };
  const key = getNotificationIcon(type);
  return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (paths[key] || paths.bell) + '</svg>';
}

/* =========================================
   LOAD NOTIFICATIONS
========================================= */

async function cleanupExpiredReadNotifications() {
  if (!currentUser) return;
  const raw = String(notificationPreferences.retention ?? "7");
  if (raw === "off") return;
  const days = Number(raw);
  if (!Number.isFinite(days) || days < 1 || days > 365) return;
  const cutoff = new Date(Date.now() - days * 86400000).toISOString();
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("user_id", currentUser.id)
    .eq("is_read", true)
    .not("read_at", "is", null)
    .lt("read_at", cutoff);
  if (error) console.warn("ZUNE notification cleanup skipped:", error);
}

async function loadNotifications() {
  if (!currentUser) return;

  await cleanupExpiredReadNotifications();
  hideMessage();

  list.setAttribute("aria-busy", "true");

  list.innerHTML = `
    <div class="z-notifications-loading">
      <div class="z-notification-spinner"></div>
      <p>${t("loading")}</p>
    </div>
  `;

  const { data, error } = await supabase
    .from("notifications")
    .select(`
      id,
      type,
      title_sw,
      title_en,
      body_sw,
      body_en,
      action_url,
      data,
      is_read,
      created_at,
      read_at
    `)
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false })
    .limit(500);

  list.setAttribute("aria-busy", "false");

  if (error) {
    console.error("ZUNE notifications error:", error);

    list.innerHTML = "";

    showMessage(t("loadError"));

    return;
  }

  notifications = data || [];

  renderNotifications();
}

function notificationCategory(notification) {
  const type = String(notification.type || "").toLowerCase();
  if (/^(order|new_order|payment|refund|commission|wallet_transaction|wallet|driver_delivery_|delivery_order)/.test(type)) return "orders";
  if (/^(message|chat|review|comment|like|follow|reel)/.test(type)) return "messages";
  if (/^(seller_application|seller_approved|seller_rejected|store|store_|status_)/.test(type)) return "stores";
  if (/^(promotion|promotions|coupon|offer|campaign|sponsored)/.test(type)) return "promotions";
  return "account";
}
function notificationGroup(notification) {
  return notificationCategory(notification);
}
function notificationPreferenceEnabled(notification) {
  const type = String(notification.type || "").toLowerCase();
  if (type.startsWith("security") || ["account_locked","account_email_changed","account_password_changed","account_password_reset"].includes(type)) return true;
  return notificationPreferences[notificationGroup(notification)] !== false;
}
async function loadNotificationPreferences() {
  const saved = await loadAccountPreferences(supabase, currentUser.id);
  let section = saved.notifications && typeof saved.notifications === "object" ? saved.notifications : null;
  if (!section) {
    const legacyRaw = localStorage.getItem("zune_notification_preferences:" + currentUser.id) || localStorage.getItem("zune_notification_preferences");
    if (legacyRaw) {
      try {
        const legacy = JSON.parse(legacyRaw);
        if (legacy && typeof legacy === "object" && !Array.isArray(legacy)) {
          section = legacy;
          await saveAccountPreferenceSection(supabase, currentUser.id, "notifications", legacy);
        }
      } catch (migrationError) {
        console.warn("ZUNE legacy notification preferences migration:", migrationError);
      }
    }
  }
  notificationPreferences = { orders: true, messages: true, stores: true, promotions: true, account: true, push: true, sound: true, vibration: true, dnd: false, privatePreview: true, grouping: true, soundProfile: "zune", retention: "7", ...(section || {}) };
  localStorage.setItem("zune_notification_retention:" + currentUser.id, String(notificationPreferences.retention || "7"));
  document.querySelectorAll("[data-notification-pref]").forEach(input => {
    input.checked = notificationPreferences[input.dataset.notificationPref] !== false;
  });
  document.querySelectorAll("[data-notification-setting]").forEach(input => {
    input.checked = notificationPreferences[input.dataset.notificationSetting] !== false;
  });
  const soundSelect = document.getElementById("z-notification-sound");
  const retentionSelect = document.getElementById("z-notification-retention");
  if (soundSelect) soundSelect.value = notificationPreferences.soundProfile || "zune";
  if (retentionSelect) retentionSelect.value = String(notificationPreferences.retention || "7");
  const privacySelect = document.getElementById("z-notification-privacy");
  const dndStart = document.getElementById("z-notification-dnd-start");
  const dndEnd = document.getElementById("z-notification-dnd-end");
  if (privacySelect) privacySelect.value = notificationPreferences.privacy || "private";
  if (dndStart) dndStart.value = notificationPreferences.dndStart || "22:00";
  if (dndEnd) dndEnd.value = notificationPreferences.dndEnd || "07:00";
  document.querySelectorAll("[data-notification-sound-category]").forEach(select => {
    select.value = notificationPreferences.soundProfiles?.[select.dataset.notificationSoundCategory] || notificationPreferences.soundProfile || "zune";
  });
}
async function saveNotificationPreferences() {
  const button = document.getElementById("notification-preferences-save");
  const status = document.getElementById("notification-preferences-status");
  const next = Object.fromEntries([...document.querySelectorAll("[data-notification-pref]")].map(input => [input.dataset.notificationPref, input.checked]));
  document.querySelectorAll("[data-notification-setting]").forEach(input => { next[input.dataset.notificationSetting] = input.checked; });
  next.soundProfile = document.getElementById("z-notification-sound")?.value || "zune";
  next.retention = document.getElementById("z-notification-retention")?.value || "7";
  next.privacy = document.getElementById("z-notification-privacy")?.value || "private";
  next.dndStart = document.getElementById("z-notification-dnd-start")?.value || "22:00";
  next.dndEnd = document.getElementById("z-notification-dnd-end")?.value || "07:00";
  next.soundProfiles = Object.fromEntries([...document.querySelectorAll("[data-notification-sound-category]")].map(select => [select.dataset.notificationSoundCategory, select.value]));
  if (button) button.disabled = true;
  if (status) status.textContent = currentLanguage === "sw" ? "Inahifadhi..." : "Saving...";
  try {
    next.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    await saveAccountPreferenceSection(supabase, currentUser.id, "notifications", next);
    const allPreferences = await loadAccountPreferences(supabase, currentUser.id);
    const accountNotifications = allPreferences.account_notifications && typeof allPreferences.account_notifications === "object" ? allPreferences.account_notifications : {};
    const channels = accountNotifications.channels && typeof accountNotifications.channels === "object" ? accountNotifications.channels : {};
    const topics = accountNotifications.topics && typeof accountNotifications.topics === "object" ? accountNotifications.topics : {};
    await saveAccountPreferenceSection(supabase, currentUser.id, "account_notifications", {
      ...accountNotifications,
      channels: { ...channels, push: next.push !== false, in_app: true },
      topics: {
        ...topics,
        orders: next.orders !== false,
        wallet: next.orders !== false,
        messages: next.messages !== false,
        stores: next.stores !== false,
        marketing: next.promotions !== false,
        product_updates: next.stores !== false
      },
      quiet_hours: { enabled: next.dnd === true, start: next.dndStart, end: next.dndEnd, timezone: next.timezone },
      preview_mode: next.privacy || "private"
    });
    notificationPreferences = { ...notificationPreferences, ...next };
    localStorage.setItem("zune_notification_retention:" + currentUser.id, String(next.retention));
    renderNotifications();
    if (status) status.textContent = t("preferencesSaved");
  } catch (error) {
    console.error("ZUNE notification preferences:", error);
    if (status) status.textContent = t("preferencesSaveError");
    showMessage(t("preferencesSaveError"));
  } finally {
    if (button) button.disabled = false;
  }
}
function setupNotificationPreferences() {
  const panel = document.getElementById("notification-settings-panel");
  const close = document.getElementById("notification-settings-close");
  const save = document.getElementById("notification-preferences-save");
  if (!panel || !settingsButton) return;
  settingsButton.setAttribute("aria-expanded", "false");
  settingsButton.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    settingsButton.setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  close?.addEventListener("click", () => {
    panel.hidden = true;
    settingsButton.setAttribute("aria-expanded", "false");
  });
  save?.addEventListener("click", saveNotificationPreferences);
}

/* =========================================
   UNREAD COUNTER
========================================= */

function updateUnreadCount() {
  const total = notifications.filter(
    (notification) => !notification.is_read && notificationPreferenceEnabled(notification)
  ).length;

  unreadCount.textContent = total > 99 ? "99+" : total;
  const newActivityCount = document.getElementById("new-activity-count");
  if (newActivityCount) {
    newActivityCount.textContent = total > 99 ? "99+" : String(total);
    newActivityCount.hidden = total === 0;
    const activityTab = newActivityCount.closest(".z-notification-category");
    if (activityTab) activityTab.setAttribute("aria-label", `${t("newActivity")}: ${total}`);
  }

  markAllButton.disabled = total === 0;

  markAllButton.style.opacity =
    total === 0 ? "0.5" : "1";
}

/* =========================================
   RENDER NOTIFICATIONS
========================================= */

function renderNotifications() {
  updateUnreadCount();

  const searchText = (document.getElementById("z-notification-search-input")?.value || "").trim().toLowerCase();
  const searchType = document.getElementById("z-notification-search-type")?.value || "all";
  const searchDate = document.getElementById("z-notification-search-date")?.value || "all";
  const searchRead = document.getElementById("z-notification-search-read")?.value || "all";
  let smartSearchText = searchText;
  let smartCategory = null;
  let smartDate = null;
  if (/\b(jana|yesterday)\b/i.test(searchText)) smartDate = "yesterday";
  else if (/\b(leo|today)\b/i.test(searchText)) smartDate = "today";
  else if (/\b(wiki hii|this week|siku 7|last 7 days)\b/i.test(searchText)) smartDate = "7";
  if (/\b(malipo|payment|payments|oda|order|orders)\b/i.test(searchText)) smartCategory = "orders";
  else if (/\b(ujumbe|message|messages|chat)\b/i.test(searchText)) smartCategory = "messages";
  else if (/\b(duka|maduka|store|stores|status)\b/i.test(searchText)) smartCategory = "stores";
  else if (/\b(ofa|offer|offers|coupon|promotions|promo)\b/i.test(searchText)) smartCategory = "promotions";
  else if (/\b(akaunti|account|security|usalama)\b/i.test(searchText)) smartCategory = "account";
  smartSearchText = smartSearchText.replace(/\b(malipo|payment|payments|oda|order|orders|ujumbe|message|messages|chat|duka|maduka|store|stores|status|ofa|offer|offers|coupon|promotions|promo|akaunti|account|security|usalama|jana|yesterday|leo|today|wiki|hii|this|week|siku|last|days|yangu|ya|my)\b/gi, " ").replace(/\s+/g, " ").trim();
  const filtered = notifications.filter((notification) => {
    if (!notificationPreferenceEnabled(notification)) return false;
    const category = notificationCategory(notification);
    const effectiveCategory = searchType !== "all" ? searchType : smartCategory;
    if (effectiveCategory && category !== effectiveCategory) return false;
    if (searchRead === "unread" && notification.is_read) return false;
    if (searchRead === "read" && !notification.is_read) return false;
    const effectiveDate = searchDate !== "all" ? searchDate : smartDate;
    if (effectiveDate) {
      const created = new Date(notification.created_at);
      const age = Date.now() - created.getTime();
      if (effectiveDate === "today" && created.toDateString() !== new Date().toDateString()) return false;
      if (effectiveDate === "yesterday" && created.toDateString() !== new Date(Date.now()-86400000).toDateString()) return false;
      if (effectiveDate !== "today" && effectiveDate !== "yesterday" && age > Number(effectiveDate) * 86400000) return false;
    }
    if (smartSearchText) {
      const dataText = notification.data && typeof notification.data === "object" ? JSON.stringify(notification.data) : "";
      const haystack = [notification.title_sw, notification.title_en, notification.body_sw, notification.body_en, notification.type, notification.action_url, dataText].join(" ").toLowerCase();
      if (!haystack.includes(smartSearchText)) return false;
    }
    if (currentCategory === "new" && notification.is_read) return false;
    if (currentCategory !== "all" && currentCategory !== "new" && notificationCategory(notification) !== currentCategory) return false;
    if (currentFilter === "unread" || currentCategory === "new") {
      return !notification.is_read;
    }

    if (currentFilter === "read") {
      return notification.is_read;
    }

    return true;
  });

  filtered.sort((a,b) => {
    const rank = notification => {
      const explicit = String(notification.data?.priority || "").toLowerCase();
      if (explicit === "critical") return 0;
      if (explicit === "high") return 1;
      if (explicit === "low") return 3;
      const type = String(notification.type || "").toLowerCase();
      if (type.startsWith("security") || type.startsWith("order") || type.startsWith("payment") || type.startsWith("driver_delivery_") || ["refund","wallet"].includes(type)) return 1;
      return notificationCategory(notification) === "promotions" ? 3 : 2;
    };
    return rank(a) - rank(b) || new Date(b.created_at) - new Date(a.created_at);
  });

  if (filtered.length === 0) {
    list.innerHTML = `
      <div class="z-notifications-empty">
        <div class="z-notifications-empty-icon">🔔</div>
        <h3>${t("empty")}</h3>
        <p>${currentCategory === "new" ? t("noNewActivity") : t("emptyDescription")}</p>
      </div>
    `;

    return;
  }

  list.innerHTML = "";

  filtered.forEach((notification) => {
    const item = document.createElement("article");

    item.className =
      "z-notification-item" +
      (notification.is_read ? "" : " unread");

    item.dataset.id = notification.id;
    item.dataset.category = notificationCategory(notification);

    const title =
      currentLanguage === "en"
        ? notification.title_en
        : notification.title_sw;

    const body =
      currentLanguage === "en"
        ? notification.body_en
        : notification.body_sw;

    const icon = getNotificationIcon(notification.type);

    const content = document.createElement("div");
    content.className = "z-notification-content";

    const heading = document.createElement("h3");
    heading.className = "z-notification-title";
    heading.textContent = title || "ZUNE";

    const description = document.createElement("p");
    description.className = "z-notification-body";
    description.textContent = body || "";

    const time = document.createElement("span");
    time.className = "z-notification-time";
    time.textContent = formatTime(notification.created_at);

    const iconElement = document.createElement("div");
    iconElement.className = "z-notification-icon";
    iconElement.dataset.type = String(notification.type || "general").toLowerCase().replace(/[^a-z0-9_-]/g, "");
    iconElement.innerHTML = notificationIconMarkup(notification.type);

    content.append(heading, description, time);

    item.append(iconElement, content);

    if (!notification.is_read) {
      const dot = document.createElement("span");

      dot.className = "z-notification-unread-dot";
      dot.setAttribute("aria-label", "Unread");

      item.appendChild(dot);
    }

    item.tabIndex = 0;
    item.setAttribute("role", "button");
    item.setAttribute("aria-label", (title || "ZUNE") + (notification.is_read ? "" : ", unread"));
    item.addEventListener("click", (event) => {
      if (event.target.closest(".z-notification-more") || item.dataset.skipClick === "1") return;
      openNotification(notification);
    });
    let gesture = null;
    item.addEventListener("pointerdown", event => {
      if (event.target.closest("button")) return;
      gesture = { x: event.clientX, y: event.clientY, at: Date.now() };
    });
    item.addEventListener("pointerup", event => {
      if (!gesture) return;
      const deltaX = event.clientX - gesture.x;
      const elapsed = Date.now() - gesture.at;
      gesture = null;
      if (elapsed >= 600 && Math.abs(deltaX) < 45) {
        item.dataset.skipClick = "1";
        openNotification(notification);
        window.setTimeout(() => { delete item.dataset.skipClick; }, 0);
      } else if (deltaX <= -70) {
        item.dataset.skipClick = "1";
        deleteNotification(notification.id);
        window.setTimeout(() => { delete item.dataset.skipClick; }, 0);
      } else if (deltaX >= 70) {
        item.dataset.skipClick = "1";
        markAsRead(notification);
        window.setTimeout(() => { delete item.dataset.skipClick; }, 0);
      }
    });
    item.addEventListener("pointercancel", () => { gesture = null; });
    item.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openNotification(notification); }
    });
    const more = document.createElement("button");
    more.type = "button"; more.className = "z-notification-more"; more.textContent = "⋯";
    more.setAttribute("aria-label", currentLanguage === "sw" ? "Vitendo zaidi" : "More actions");
    more.addEventListener("click", event => {
      event.stopPropagation();
      const menu = document.createElement("div"); menu.className = "z-notification-action-menu";
      const actions = [
        { label: notification.is_read ? (currentLanguage === "sw" ? "Weka haijasomwa" : "Mark unread") : (currentLanguage === "sw" ? "Weka imesomwa" : "Mark as read"), run: async () => { if (!notification.is_read) await markAsRead(notification); else { const {error}=await supabase.from("notifications").update({is_read:false,read_at:null}).eq("id",notification.id).eq("user_id",currentUser.id); if(!error){notification.is_read=false;notification.read_at=null;renderNotifications();} } } },
        { label: currentLanguage === "sw" ? "Fungua maelezo" : "Open details", run: () => openNotification(notification) },
        { label: currentLanguage === "sw" ? "Futa notification" : "Delete notification", run: () => deleteNotification(notification.id) }
      ];
      actions.forEach(action => { const button=document.createElement("button");button.type="button";button.textContent=action.label;button.addEventListener("click",async e=>{e.stopPropagation();menu.remove();await action.run();});menu.appendChild(button); });
      item.appendChild(menu);
      const closeMenu = e => { if (!menu.contains(e.target) && e.target !== more) { menu.remove(); document.removeEventListener("click",closeMenu,true); } };
      setTimeout(()=>document.addEventListener("click",closeMenu,true),0);
    });
    item.appendChild(more);
    list.appendChild(item);
  });
  applyHybridGrouping();
}
function applyHybridGrouping() {
  if (notificationPreferences.grouping === false) return;
  const labels = { messages: currentLanguage === "sw" ? "Ujumbe" : "Messages", stores: currentLanguage === "sw" ? "Maduka" : "Stores", promotions: currentLanguage === "sw" ? "Ofa na matangazo" : "Offers & promotions" };
  ["messages","stores","promotions"].forEach(category => {
    const cards = [...list.querySelectorAll('.z-notification-item[data-category="' + category + '"]')];
    if (cards.length < 2) return;
    const group = document.createElement("details");
    group.className = "z-notification-group";
    const summary = document.createElement("summary");
    const unread = cards.filter(card => card.classList.contains("unread")).length;
    summary.textContent = labels[category] + " · " + cards.length + (unread ? " · " + unread + (currentLanguage === "sw" ? " mpya" : " unread") : "");
    group.appendChild(summary);
    list.insertBefore(group, cards[0]);
    cards.forEach(card => group.appendChild(card));
  });
}

/* =========================================
   MARK ONE AS READ
========================================= */

async function markAsRead(notification) {
  if (notification.is_read) return true;

  const { error } = await supabase
    .from("notifications")
    .update({
      is_read: true,
      read_at: new Date().toISOString()
    })
    .eq("id", notification.id)
    .eq("user_id", currentUser.id)
    .eq("is_read", false);

  if (error) {
    console.error(error);
    showMessage(t("markError"));

    return false;
  }

  notification.is_read = true;
  notification.read_at = new Date().toISOString();

  renderNotifications();

  return true;
}


function safeInternalUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl, window.location.href);
    if (url.protocol !== "https:" && url.origin !== window.location.origin) return null;
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch (error) { return null; }
}
function closeNotificationPreview() {
  if (!preview) return;
  preview.hidden = true;
  preview.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}
function addPreviewDetail(label, value) {
  if (value === undefined || value === null || value === "") return;
  const row = document.createElement("div"); row.className = "z-preview-detail";
  const name = document.createElement("span"); name.textContent = label;
  const val = document.createElement("strong"); val.textContent = String(value);
  row.append(name, val); previewDetails.appendChild(row);
}
function actionLabel(notification, action, index) {
  const data = notification.data && typeof notification.data === "object" ? notification.data : {};
  if (action && action.label) return String(action.label);
  if (data.action_label) return String(data.action_label);
  const sw = currentLanguage !== "en";
  const labels = {
    order: sw ? "Fungua oda" : "View order", order_received: sw ? "Fungua oda" : "View order", payment: sw ? "Angalia malipo" : "View payment",
    refund: sw ? "Angalia marejesho" : "View refund", wallet: sw ? "Fungua wallet" : "Open wallet",
    commission: sw ? "Angalia kamisheni" : "View commission",
    seller_application: sw ? "Angalia ombi" : "View application",
    seller_approved: sw ? "Fungua dashboard" : "Open dashboard",
    seller_rejected: sw ? "Kagua ombi" : "Review application",
    product: sw ? "Angalia bidhaa" : "View product",
    product_published: sw ? "Angalia bidhaa" : "View product",
    product_moderation: sw ? "Kagua bidhaa" : "Review product",
    message: sw ? "Fungua ujumbe" : "Open message",
    review: sw ? "Angalia tathmini" : "View review",
    complaint: sw ? "Angalia malalamiko" : "View complaint",
    promotion: sw ? "Tazama ofa" : "View offer",
    announcement: sw ? "Soma taarifa" : "Read announcement",
    account: sw ? "Fungua akaunti" : "Open account",
    security: sw ? "Kagua usalama" : "Review security",
    store: sw ? "Fungua Store" : "Open store",
    store_verification: sw ? "Angalia uthibitishaji wa Store" : "Review store verification",
    store_verification_pending: sw ? "Angalia ombi la Store" : "Review store application",
    store_verification_approved: sw ? "Fungua Store" : "Open store",
    store_verification_rejected: sw ? "Kagua sababu za kukataliwa" : "Review rejection details",
    order_received: sw ? "Fungua oda" : "View order",
    order_update: sw ? "Angalia mabadiliko ya oda" : "View order update",
    new_order: sw ? "Angalia oda mpya" : "View new order"
  };
  return labels[String(notification.type || "").toLowerCase()] || (index ? (sw ? "Endelea" : "Continue") : (sw ? "Fungua maelezo" : "Open details"));
}
async function renderNotificationPreview(notification) {
  if (!preview) return;
  const title = currentLanguage === "en" ? notification.title_en : notification.title_sw;
  const body = currentLanguage === "en" ? notification.body_en : notification.body_sw;
  const data = notification.data && typeof notification.data === "object" ? notification.data : {};
  previewTitle.textContent = title || "ZUNE";
  previewBody.textContent = body || "";
  previewTime.textContent = new Date(notification.created_at).toLocaleString(currentLanguage === "sw" ? "sw-TZ" : "en-US", { dateStyle: "medium", timeStyle: "short" });
  previewIcon.dataset.type = String(notification.type || "general").toLowerCase().replace(/[^a-z0-9_-]/g, "");
  previewIcon.innerHTML = notificationIconMarkup(notification.type);
  previewType.textContent = String(notification.type || "general").replace(/[_-]+/g, " ").toUpperCase();
  previewUnread.hidden = !(notification.wasUnread ?? !notification.is_read);
  previewDetails.replaceChildren();
  let displayOrderId=data.public_order_id||data.order_number||data.order_id||null;
  if(!displayOrderId&&(data.order_uuid||data.checkout_id)){
    let orderLookup=supabase.from("orders").select("public_order_id,order_number").limit(1);
    orderLookup=data.order_uuid?orderLookup.eq("id",data.order_uuid):orderLookup.eq("checkout_id",data.checkout_id);
    const {data:matchedOrder,error:orderLookupError}=await orderLookup.maybeSingle();
    if(orderLookupError)console.warn("Notification Order ID lookup:",orderLookupError.message);
    displayOrderId=matchedOrder?.public_order_id||matchedOrder?.order_number||null;
  }
  const sw=currentLanguage!=="en";
  const labels={
    product_name:sw?"Bidhaa":"Product",product_title:sw?"Bidhaa":"Product",
    quantity:sw?"Idadi":"Quantity",total_amount:sw?"Jumla":"Total",
    currency:sw?"Sarafu":"Currency",status:sw?"Hali":"Status",
    store_name:sw?"Duka":"Store",seller_name:sw?"Muuzaji":"Seller",buyer_name:sw?"Mnunuzi":"Buyer",recipient_name:sw?"Mpokeaji":"Recipient",seller_note:sw?"Ujumbe wa muuzaji":"Seller note",delivery_method:sw?"Njia ya delivery":"Delivery method",
    payment_method:sw?"Njia ya malipo":"Payment method",payment_status:sw?"Hali ya malipo":"Payment status",
    delivery_status:sw?"Hali ya delivery":"Delivery status",tracking_number:sw?"Namba ya ufuatiliaji":"Tracking number",
    tracking_url:sw?"Kiungo cha ufuatiliaji":"Tracking link",delivery_address:sw?"Anwani ya delivery":"Delivery address",
    shipping_address:sw?"Anwani ya usafirishaji":"Shipping address",delivery_fee:sw?"Ada ya delivery":"Delivery fee",
    subtotal:sw?"Jumla ndogo":"Subtotal",discount:sw?"Punguzo":"Discount",
    reference:sw?"Rejea":"Reference",transaction_id:sw?"Namba ya muamala":"Transaction ID",
    reason:sw?"Sababu":"Reason",description:sw?"Maelezo":"Description",
    customer_name:sw?"Mteja":"Customer",driver_name:sw?"Dereva":"Driver",
    application_id:sw?"Namba ya ombi":"Application ID",store_status:sw?"Hali ya duka":"Store status",
    created_by:sw?"Imetolewa na":"Created by",due_date:sw?"Tarehe ya mwisho":"Due date"
  };
  addPreviewDetail("Order ID",displayOrderId||(!data.order_id&&!data.checkout_id?data.reference:null));
  const skip=new Set(["order_id","order_uuid","checkout_id","public_order_id","order_number","actions","action_url","action_label","user_id","seller_id","driver_id","product_id","store_id","id"]);
  Object.entries(data).forEach(([key,value])=>{
    if(skip.has(key)||value===undefined||value===null||value==="")return;
    if(typeof value==="object")return;
    const label=labels[key]||key.replace(/_/g," ").replace(/\\b\\w/g,ch=>ch.toUpperCase());
    const shown=key==="total_amount"||key==="subtotal"||key==="delivery_fee"||key==="discount"
      ? (data.currency||"TSh")+" "+value : value;
    addPreviewDetail(label,shown);
  });
  previewDetails.hidden = !previewDetails.childElementCount;
  previewActions.replaceChildren();
  const existingActions = Array.isArray(data.actions) && data.actions.length ? data.actions : (notification.action_url ? [{ url: notification.action_url }] : []);
  const orderType = ["order","order_received","order_update","new_order","order_status","order_completed"].includes(String(notification.type||"").toLowerCase());
  let orderAction = null;
  if (orderType && (data.order_uuid || data.order_id || data.checkout_id)) {
    const orderUrl = new URL("./orders.html", window.location.href);
    if (data.order_uuid) orderUrl.searchParams.set("order_id", String(data.order_uuid));
    else if (data.checkout_id) orderUrl.searchParams.set("checkout_id", String(data.checkout_id));
    if (data.order_id) orderUrl.searchParams.set("public_order_id", String(data.order_id));
    else if (data.public_order_id) orderUrl.searchParams.set("public_order_id", String(data.public_order_id));
    else if (data.order_number) orderUrl.searchParams.set("order_number", String(data.order_number));
    orderAction = { url: orderUrl.href, label: currentLanguage === "en" ? "View order details" : "Fungua maelezo ya oda" };
  }
  const trackingAction = data.delivery_id ? {
    url: "https://mrnehemiah.github.io/Zune-delivery-/tracking.html?delivery_id=" + encodeURIComponent(String(data.delivery_id)),
    label: currentLanguage === "en" ? "Track live delivery" : "Fuatilia delivery moja kwa moja"
  } : null;
  const candidates = trackingAction
    ? [trackingAction, ...existingActions.filter(action => !String(action.url || action.action_url || "").includes("/tracking.html"))]
    : orderAction ? [orderAction] : existingActions;
  candidates.slice(0, 2).forEach((action, index) => {
    const target = safeInternalUrl(action.url || action.action_url);
    if (!target) return;
    const button = document.createElement("button");
    button.type = "button"; button.className = "z-preview-action" + (index ? " secondary" : "");
    button.textContent = actionLabel(notification, action, index);
    button.addEventListener("click", async () => {
      const marked = await markAsRead(notification);
      if (marked) window.location.assign(target);
    });
    previewActions.appendChild(button);
  });
  if (!previewActions.childElementCount) {
    const close = document.createElement("button");
    close.type = "button"; close.className = "z-preview-action secondary";
    close.textContent = currentLanguage === "sw" ? "Funga" : "Close";
    close.addEventListener("click", closeNotificationPreview);
    previewActions.appendChild(close);
  }
  preview.hidden = false; preview.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  if (previewDialog) previewDialog.focus();
}
function setupNotificationPreview() {
  if (!preview) return;
  preview.querySelectorAll("[data-preview-close]").forEach(button => button.addEventListener("click", closeNotificationPreview));
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !preview.hidden) closeNotificationPreview(); });
}

/* =========================================
   OPEN NOTIFICATION
========================================= */

async function openNotification(notification) {
  const previewState = { ...notification, wasUnread: !notification.is_read };
  const marked = await markAsRead(notification);
  if (!marked) return;
  await renderNotificationPreview(previewState);
}

/* =========================================
   MARK ALL AS READ
========================================= */

async function markAllAsRead() {
  if (!currentUser) return;

  const unread = notifications.filter(
    (notification) => !notification.is_read
  );

  if (unread.length === 0) return;

  markAllButton.disabled = true;

  const { error } = await supabase
    .from("notifications")
    .update({
      is_read: true,
      read_at: new Date().toISOString()
    })
    .eq("user_id", currentUser.id)
    .eq("is_read", false);

  markAllButton.disabled = false;

  if (error) {
    console.error(error);
    showMessage(t("markError"));

    return;
  }

  notifications = notifications.map((notification) => ({
    ...notification,
    is_read: true,
    read_at: notification.is_read
      ? notification.read_at
      : new Date().toISOString()
  }));

  renderNotifications();

  showMessage(t("markedAll"));
}

/* =========================================
   DELETE NOTIFICATION
========================================= */

async function deleteNotification(id) {
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", id)
    .eq("user_id", currentUser.id);

  if (error) {
    console.error(error);
    showMessage(t("deleteError"));

    return false;
  }

  notifications = notifications.filter(
    (notification) => notification.id !== id
  );

  renderNotifications();

  return true;
}

/* =========================================
   FILTER TABS
========================================= */

function setupSearchControls() {
  const search = document.getElementById("z-notification-search-input");
  const clear = document.getElementById("z-notification-search-clear");
  const filterToggle = document.getElementById("z-notification-filter-toggle");
  const advanced = document.getElementById("z-notification-advanced-filters");
  search?.addEventListener("input", renderNotifications);
  clear?.addEventListener("click", () => { if (search) search.value = ""; renderNotifications(); });
  filterToggle?.addEventListener("click", () => {
    if (!advanced) return;
    advanced.hidden = !advanced.hidden;
    filterToggle.setAttribute("aria-expanded", String(!advanced.hidden));
  });
  ["z-notification-search-type","z-notification-search-date","z-notification-search-read"].forEach(id => document.getElementById(id)?.addEventListener("change",renderNotifications));
}
function setupFilters() {
  document.querySelectorAll(".z-notification-category").forEach(tab => tab.addEventListener("click", () => { currentCategory=tab.dataset.category||"all"; if (currentCategory === "new") { currentFilter = "all"; document.querySelectorAll(".z-notification-tab").forEach(button => button.classList.toggle("active", button.dataset.filter === "all")); } document.querySelectorAll(".z-notification-category").forEach(button=>button.classList.toggle("active",button===tab)); renderNotifications(); }));
  document.querySelectorAll(".z-notification-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      currentFilter = tab.dataset.filter;

      document.querySelectorAll(".z-notification-tab").forEach((button) => {
        button.classList.toggle(
          "active",
          button === tab
        );
      });

      renderNotifications();
    });
  });
}

/* =========================================
   SETTINGS BUTTON
========================================= */

function setupSettings() { setupNotificationPreferences(); setupSoundPreview(); }
function setupSoundPreview() {
  const button = document.getElementById("z-notification-sound-preview");
  if (!button || button.dataset.bound) return;
  button.dataset.bound = "1";
  button.addEventListener("click", () => {
    const category = document.querySelector("[data-notification-sound-category]:focus")?.dataset.notificationSoundCategory;
    const profile = category
      ? (document.querySelector('[data-notification-sound-category="' + category + '"]')?.value || "zune")
      : (document.getElementById("z-notification-sound")?.value || "zune");
    if (profile === "silent") { showMessage(currentLanguage === "sw" ? "Sauti imewekwa Silent." : "Sound profile is Silent."); return; }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) { showMessage(currentLanguage === "sw" ? "Kifaa hiki hakiungi mkono preview ya sauti." : "Sound preview is not supported on this device."); return; }
    try {
      const audio = new AudioContextClass();
      const notes = profile === "classic" ? [740, 520] : profile === "soft" ? [520, 660] : [660, 880, 990];
      notes.forEach((frequency, index) => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = profile === "soft" ? "sine" : "triangle";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, audio.currentTime + index * 0.13);
        gain.gain.exponentialRampToValueAtTime(0.08, audio.currentTime + index * 0.13 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + index * 0.13 + 0.16);
        oscillator.connect(gain); gain.connect(audio.destination);
        oscillator.start(audio.currentTime + index * 0.13);
        oscillator.stop(audio.currentTime + index * 0.13 + 0.18);
      });
      window.setTimeout(() => audio.close().catch(() => {}), 900);
    } catch (error) { console.warn("ZUNE sound preview:", error); }
  });
}

/* =========================================
   REALTIME LISTENER
========================================= */

function isZuneDndActive(now = new Date()) {
  if (notificationPreferences.dnd !== true) return false;
  const start = String(notificationPreferences.dndStart || "22:00");
  const end = String(notificationPreferences.dndEnd || "07:00");
  const toMinutes = value => {
    const match = /^(\d{2}):(\d{2})$/.exec(value);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const startMinutes = toMinutes(start), endMinutes = toMinutes(end);
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) return true;
  const current = now.getHours() * 60 + now.getMinutes();
  return startMinutes < endMinutes
    ? current >= startMinutes && current < endMinutes
    : current >= startMinutes || current < endMinutes;
}
function playIncomingNotificationAlert(notification) {
  if (notificationPreferences.sound === false && notificationPreferences.vibration === false) return;
  const type = String(notification.type || "").toLowerCase();
  const critical = type.startsWith("security") || /^(payment|order|refund)/.test(type) || notification.data?.priority === "critical";
  if (isZuneDndActive() && !(critical && notificationPreferences.emergencyExceptions !== false)) return;
  if (notificationPreferences.sound !== false) {
    const category = notificationCategory(notification);
    const profile = notificationPreferences.soundProfiles?.[category] || notificationPreferences.soundProfile || "zune";
    if (profile !== "silent") {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        try {
          const audio = new AudioContextClass();
          const notes = profile === "classic" ? [740, 520] : profile === "soft" ? [520, 660] : [660, 880, 990];
          notes.forEach((frequency, index) => {
            const oscillator = audio.createOscillator(), gain = audio.createGain();
            oscillator.type = profile === "soft" ? "sine" : "triangle";
            oscillator.frequency.value = frequency;
            gain.gain.setValueAtTime(0.0001, audio.currentTime + index * 0.12);
            gain.gain.exponentialRampToValueAtTime(0.055, audio.currentTime + index * 0.12 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + index * 0.12 + 0.14);
            oscillator.connect(gain); gain.connect(audio.destination);
            oscillator.start(audio.currentTime + index * 0.12);
            oscillator.stop(audio.currentTime + index * 0.12 + 0.16);
          });
          window.setTimeout(() => audio.close().catch(() => {}), 800);
        } catch (error) { console.warn("ZUNE notification sound:", error); }
      }
    }
  }
  if (notificationPreferences.vibration !== false && navigator.vibrate) {
    try { navigator.vibrate(critical ? [90, 45, 90] : [55]); } catch (_) {}
  }
}
function setupRealtime() {
  if (!currentUser) return;

  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
  }

  realtimeChannel = supabase
    .channel(`zune-notifications-${currentUser.id}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${currentUser.id}`
      },
      (payload) => {
        const newNotification = payload.new;

        const exists = notifications.some(
          (notification) => notification.id === newNotification.id
        );

        if (!exists) {
          notifications.unshift(newNotification);
          if (notificationPreferenceEnabled(newNotification)) playIncomingNotificationAlert(newNotification);

          notifications = notifications.slice(0, 100);

          renderNotifications();
        }
      }
    )
    .subscribe((status) => {
      console.log("ZUNE notification realtime:", status);
    });
}

/* =========================================
   AUTHENTICATION
========================================= */

async function initializeNotifications() {
  detectLanguage();
  updateLanguageLabels();

  if (!list) return;

  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    list.setAttribute("aria-busy", "false");

    list.innerHTML = `
      <div class="z-notifications-empty">
        <div class="z-notifications-empty-icon">👤</div>
        <h3>${currentLanguage === "sw" ? "Ingia kwanza" : "Sign in first"}</h3>
        <p>${t("login")}</p>
      </div>
    `;

    return;
  }

  currentUser = data.user;

  setupZunePushNotifications(supabase, currentUser);
  try { await loadNotificationPreferences(); }
  catch (error) { console.warn("ZUNE notification preferences load:", error); showMessage(t("preferencesLoadError")); }
  setupFilters();
  setupSearchControls();
  setupSettings();
  setupNotificationPreview();

  markAllButton.addEventListener(
    "click",
    markAllAsRead
  );

  await loadNotifications();

  setupRealtime();
}

/* =========================================
   CLEANUP
========================================= */

window.addEventListener("pagehide", () => {
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
});

/* =========================================
   START
========================================= */

initializeNotifications();
