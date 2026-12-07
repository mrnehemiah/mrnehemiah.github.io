// ZUNE Adaptive Navigation State — account-scoped, read-only navigation summary.
import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const nav = document.querySelector(".z-main-marketplace-nav");
if (nav) {
  const destinations = ["cart", "tracking", "wallet", "notifications", "account"];
  const copy = {
    cart: ["Cart items", "Bidhaa kwenye kikapu"],
    tracking: ["Orders in progress", "Oda zinazoendelea"],
    wallet: ["Wallet items needing attention", "Taarifa za Wallet zinazohitaji uangalizi"],
    notifications: ["Unread notifications", "Taarifa ambazo hazijasomwa"],
    account: ["Account actions", "Hatua za akaunti"]
  };

  destinations.forEach(key => {
    const link = key === "cart"
      ? document.querySelector("[data-universal-cart],.z-home-cart-link")
      : key === "notifications"
        ? document.querySelector("[data-open-notifications],.z-home-notification-link,a[href='./notifications.html']")
        : nav.querySelector(key === "account" ? '[href="./account.html"]' : key === "tracking" ? '[href="./orders.html#tracking"]' : key === "wallet" ? '[href="./wallet.html"]' : null);
    if (!link || link.querySelector('[data-nav-badge="' + key + '"]')) return;
    const badge = document.createElement("span");
    badge.className = "z-nav-state-badge";
    badge.dataset.navBadge = key;
    badge.hidden = true;
    badge.setAttribute("aria-live", "polite");
    badge.setAttribute("aria-label", copy[key][1]);
    link.appendChild(badge);
  });

  const setBadge = (key, count, severity = "info", stale = false) => {
    const node = document.querySelector('[data-nav-badge="' + key + '"]');
    if (!node) return;
    const value = Math.max(0, Math.floor(Number(count) || 0));
    node.textContent = value > 99 ? "99+" : String(value);
    node.hidden = value === 0;
    node.dataset.severity = severity;
    node.classList.toggle("is-stale", !!stale);
    node.title = copy[key][0] + ": " + value + (stale ? " (saved snapshot)" : "");
  };

  const cacheKey = userId => "zune_navigation_badges:" + userId;
  const terminal = new Set(["completed", "cancelled", "canceled", "refunded", "delivered"]);
  const walletTypes = new Set(["wallet", "wallet_update", "wallet_transaction"]);
  const accountTypes = new Set([
    "security", "login", "device_login", "new_device_login", "password_change",
    "account_security", "account", "seller_application", "seller_approved",
    "seller_rejected", "store", "store_update", "store_verification",
    "store_verification_pending", "store_verification_approved",
    "store_verification_rejected"
  ]);
  const pendingPaymentStatuses = ["pending", "processing", "submitted", "initiated", "under_review"];

  let userId = null;
  let channel = null;
  let refreshRunning = false;
  let refreshAgain = false;
  let authGeneration = 0;

  function applySnapshot(snapshot, stale = false) {
    setBadge("cart", snapshot.cart, "info", stale);
    setBadge("tracking", snapshot.tracking, snapshot.tracking ? "warning" : "info", stale);
    setBadge("wallet", snapshot.wallet, snapshot.wallet ? "warning" : "info", stale);
    setBadge("notifications", snapshot.notifications, "info", stale);
    setBadge("account", snapshot.account, snapshot.account ? "danger" : "info", stale);
    window.dispatchEvent(new CustomEvent("zune:navigation-state", { detail: { ...snapshot, stale } }));
  }

  function clearBadges() {
    destinations.forEach(key => setBadge(key, 0));
  }

  function readCached() {
    if (!userId) return false;
    try {
      const parsed = JSON.parse(localStorage.getItem(cacheKey(userId)) || "null");
      if (!parsed || !parsed.savedAt || Date.now() - parsed.savedAt > 24 * 60 * 60 * 1000) return false;
      applySnapshot(parsed.counts, true);
      return true;
    } catch (_) { return false; }
  }

  async function refresh() {
    const requestUserId = userId;
    const requestGeneration = authGeneration;
    if (!requestUserId || !navigator.onLine) return;
    if (refreshRunning) { refreshAgain = true; return; }
    refreshRunning = true;
    try {
      const [cartResult, orderResult, notificationResult, paymentResult] = await Promise.all([
        supabase.from("cart_items").select("quantity").eq("user_id", requestUserId),
        supabase.from("orders").select("status").eq("buyer_id", requestUserId),
        supabase.from("notifications").select("type,is_read").eq("user_id", requestUserId).eq("is_read", false),
        supabase.from("payment_transactions").select("id,status").eq("user_id", requestUserId).in("status", pendingPaymentStatuses)
      ]);

      // A response started for a previous login must never paint the next user's navigation.
      if (requestGeneration !== authGeneration || requestUserId !== userId) return;
      const errors = [cartResult.error, orderResult.error, notificationResult.error, paymentResult.error].filter(Boolean);
      if (errors.length) throw errors[0];

      const cart = (cartResult.data || []).reduce((sum, row) => sum + Math.max(0, Number(row.quantity) || 0), 0);
      const tracking = (orderResult.data || []).filter(row => !terminal.has(String(row.status || "").toLowerCase())).length;
      const unread = notificationResult.data || [];
      const notifications = unread.length;
      const walletAlerts = unread.filter(row => walletTypes.has(String(row.type || "").toLowerCase())).length;
      const pendingPayments = (paymentResult.data || []).length;
      // Prefer server-confirmed pending payment transactions; fall back to wallet alerts
      // when there is no pending transaction, avoiding a likely double count of one event.
      const wallet = pendingPayments || walletAlerts;
      const account = unread.filter(row => accountTypes.has(String(row.type || "").toLowerCase())).length;
      const snapshot = { cart, tracking, wallet, notifications, account };
      applySnapshot(snapshot, false);
      try { localStorage.setItem(cacheKey(requestUserId), JSON.stringify({ counts: snapshot, savedAt: Date.now() })); } catch (_) {}
    } catch (error) {
      if (requestGeneration === authGeneration && requestUserId === userId) {
        console.warn("ZUNE navigation state refresh:", error?.message || error);
        readCached();
      }
    } finally {
      refreshRunning = false;
      if (refreshAgain) { refreshAgain = false; refresh(); }
    }
  }

  async function start() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (userId && userId !== user?.id) return;
      userId = user?.id || null;
      if (!userId) return;
      readCached();
      await refresh();
      if (userId !== user.id) return;
      if (channel) supabase.removeChannel(channel);
      channel = supabase.channel("zune-navigation-state-" + userId)
        .on("postgres_changes", { event: "*", schema: "public", table: "cart_items", filter: "user_id=eq." + userId }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: "buyer_id=eq." + userId }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: "user_id=eq." + userId }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "payment_transactions", filter: "user_id=eq." + userId }, refresh)
        .subscribe();
    } catch (error) {
      console.warn("ZUNE navigation state startup:", error?.message || error);
    }
  }

  window.addEventListener("online", refresh);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  supabase.auth.onAuthStateChange((event, session) => {
    const nextId = session?.user?.id || null;
    if (nextId === userId) return;
    authGeneration += 1;
    refreshAgain = false;
    if (channel) supabase.removeChannel(channel);
    channel = null;
    userId = nextId;
    clearBadges();
    if (userId) { readCached(); refresh(); }
  });
  start();
}
