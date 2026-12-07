import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";
import { loadAccountPreferences, saveAccountPreferenceSection } from "./account-preferences.js?v=account-preferences-v1-20261129";

const root = document.getElementById("z-following-list");
const countNode = document.getElementById("z-follow-count");
const searchNode = document.getElementById("z-follow-search");
const messageNode = document.getElementById("z-following-message");
const dialog = document.getElementById("z-store-preferences");
const language = localStorage.getItem("zune_language") === "en" ? "en" : "sw";
const sw = language === "sw";
const t = (swText, enText) => sw ? swText : enText;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const safeUrl = value => { try { const url = new URL(String(value || "")); return ["https:","http:"].includes(url.protocol) ? url.href : ""; } catch { return ""; } };
const categories = [
  ["new_products",t("Bidhaa mpya","New products")],
  ["price_drops",t("Punguzo na mabadiliko ya bei","Discounts and price changes")],
  ["offers",t("Ofa, promosheni na kuponi","Offers, promotions and coupons")],
  ["restocks",t("Bidhaa zilizopatikana tena","Back-in-stock products")],
  ["reels_live",t("Reels na Live Shopping","Reels and Live Shopping")],
  ["announcements",t("Matangazo ya duka","Store announcements")],
  ["service_updates",t("Mabadiliko ya huduma na delivery","Service and delivery updates")],
  ["store_profile",t("Mabadiliko ya taarifa za duka","Store profile updates")]
];
let currentUser = null;
let stores = [];
let preferences = {};
let activeFilter = "all";
let editingStoreId = null;

function showMessage(message, error = false) {
  messageNode.textContent = message;
  messageNode.hidden = !message;
  messageNode.dataset.state = error ? "error" : "success";
}
function storePrefs(storeId) {
  const saved = preferences[storeId];
  const base = Object.fromEntries(categories.map(([key]) => [key,true]));
  return { enabled: saved?.enabled !== false, categories: { ...base, ...(saved?.categories || {}) } };
}
function verified(store) { return String(store.verification_status || "").toLowerCase() === "verified"; }
function storeUrl(store) { return "./store.html?" + (store.store_code ? "store=" + encodeURIComponent(store.store_code) : "owner=" + encodeURIComponent(store.owner_id)); }
function renderCard(store) {
  const isVerified = verified(store);
  const prefs = storePrefs(store.id);
  const logo = safeUrl(store.logo_url);
  const name = store.store_name || t("Duka la ZUNE","ZUNE Store");
  const initials = name.trim().split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase();
  const location = [store.district,store.region].filter(Boolean).join(", ");
  const count = Number.isFinite(store.followers_count) ? new Intl.NumberFormat(sw ? "sw-TZ" : "en-US").format(store.followers_count) : "—";
  return '<article class="z-follow-card" data-store-card="'+escapeHtml(store.id)+'">'+
    '<a class="z-follow-card-logo" href="'+storeUrl(store)+'" aria-label="'+escapeHtml(name)+'">'+(logo?'<img src="'+escapeHtml(logo)+'" alt="'+escapeHtml(name)+'" loading="lazy" referrerpolicy="no-referrer">':escapeHtml(initials))+'</a>'+
    '<div class="z-follow-card-main"><div class="z-follow-card-title"><a href="'+storeUrl(store)+'">'+escapeHtml(name)+'</a>'+(isVerified?'<span class="z-follow-verified" title="Verified">✓</span>':'<span class="z-follow-unverified">'+t("Haijathibitishwa","Unverified")+'</span>')+'</div>'+
    '<div class="z-follow-card-meta"><span>'+escapeHtml(count)+' '+t("followers","followers")+'</span>'+(location?'<span>⌖ '+escapeHtml(location)+'</span>':'')+'</div>'+
    (store.description?'<p class="z-follow-card-desc">'+escapeHtml(store.description)+'</p>':'')+
    '</div><div class="z-follow-card-actions">'+
    '<button type="button" class="z-follow-manage" data-store-preferences="'+escapeHtml(store.id)+'">⚙ '+t("Arifa","Alerts")+'</button>'+
    '<button type="button" class="z-follow-state '+(prefs.enabled?"":"paused")+'" data-store-pause="'+escapeHtml(store.id)+'">'+(prefs.enabled?"● "+t("Arifa zimewashwa","Alerts on"):"Ⅱ "+t("Zimesitishwa","Paused"))+'</button>'+
    '<button type="button" class="z-follow-unfollow" data-store-unfollow="'+escapeHtml(store.id)+'">'+t("Acha kufuatilia","Unfollow")+'</button>'+
    '</div></article>';
}
function render() {
  const term = String(searchNode.value || "").trim().toLocaleLowerCase();
  const visible = stores.filter(store => {
    const matchesTerm = !term || [store.store_name,store.description,store.region,store.district,store.store_code].some(value => String(value || "").toLocaleLowerCase().includes(term));
    const matchesFilter = activeFilter === "all" || (activeFilter === "verified" ? verified(store) : !verified(store));
    return matchesTerm && matchesFilter;
  });
  countNode.textContent = String(stores.length);
  root.setAttribute("aria-busy","false");
  if (!stores.length) {
    root.innerHTML = '<div class="z-following-empty"><div class="z-following-empty-mark">♡</div><h2>'+t("Bado hufuatilii duka lolote","You are not following any stores yet")+'</h2><p>'+t("Tembelea sehemu ya Maduka, chagua duka unalolipenda kisha bonyeza Follow.","Explore Stores, open a store you like, then tap Follow.")+'</p><a href="./index.html?tab=stores">'+t("Gundua maduka","Explore stores")+' →</a></div>';
    return;
  }
  if (!visible.length) {
    root.innerHTML = '<div class="z-following-empty"><h2>'+t("Hakuna duka lililopatikana","No stores found")+'</h2><p>'+t("Badili utafutaji au kichujio kisha ujaribu tena.","Change your search or filter and try again.")+'</p></div>';
    return;
  }
  root.innerHTML = visible.map(renderCard).join("");
}
async function loadStores() {
  root.setAttribute("aria-busy","true");
  root.innerHTML = '<div class="z-following-loading"><span class="z-following-spinner"></span><p>'+t("Inapakia maduka yako...","Loading your stores...")+'</p></div>';
  const { data: followRows, error: followError } = await supabase.from("zune_store_follows").select("id,store_id,created_at").eq("follower_id",currentUser.id).order("created_at",{ascending:false});
  if (followError) throw followError;
  const ids = [...new Set((followRows || []).map(row => row.store_id).filter(Boolean))];
  if (!ids.length) { stores = []; render(); return; }
  const { data: storeRows, error: storesError } = await supabase.from("stores").select("id,store_code,owner_id,store_name,description,verification_status,logo_url,region,district,is_active").in("id",ids).eq("is_active",true);
  if (storesError) throw storesError;
  const byId = new Map((storeRows || []).map(store => [store.id,store]));
  const ordered = ids.map(id => byId.get(id)).filter(Boolean);
  const stats = await Promise.all(ordered.map(async store => {
    const { data, error } = await supabase.rpc("zune_store_follow_stats",{p_store_id:store.id});
    if (error) { console.warn("Following Stores count unavailable:",error.message); return { ...store, followers_count:null }; }
    const first = Array.isArray(data) ? data[0] : data;
    return { ...store, followers_count: first?.followers_count == null ? null : Number(first.followers_count) };
  }));
  stores = stats;
  render();
}
async function saveStorePrefs(storeId, next) {
  preferences = { ...preferences, [storeId]: next };
  await saveAccountPreferenceSection(supabase,currentUser.id,"store_updates",preferences);
}
function openPreferences(storeId) {
  const store = stores.find(item => item.id === storeId);
  if (!store) return;
  editingStoreId = storeId;
  const prefs = storePrefs(storeId);
  document.getElementById("z-store-pref-title").textContent = t("Arifa za "+(store.store_name || "duka"),"Alerts for "+(store.store_name || "store"));
  document.getElementById("z-store-pref-intro").textContent = t("Washa au zima aina za taarifa unazotaka kupokea kutoka dukani.","Choose which store updates you want to receive.");
  const options = document.getElementById("z-store-pref-options");
  options.innerHTML = '<label class="z-pref-option"><span>'+t("Arifa zote za duka","All store alerts")+'</span><input type="checkbox" data-pref-master '+(prefs.enabled?"checked":"")+'></label>'+
    categories.map(([key,label]) => '<label class="z-pref-option"><span>'+escapeHtml(label)+'</span><input type="checkbox" data-pref-category="'+key+'" '+(prefs.categories[key]?"checked":"")+' '+(!prefs.enabled?"disabled":"")+'></label>').join("");
  dialog.showModal();
}
async function togglePause(storeId) {
  const current = storePrefs(storeId);
  try {
    await saveStorePrefs(storeId,{ ...current, enabled:!current.enabled });
    render();
    showMessage(current.enabled ? t("Arifa za duka zimesitishwa.","Store alerts paused.") : t("Arifa za duka zimewashwa tena.","Store alerts resumed."));
  } catch (error) { console.error(error); showMessage(t("Imeshindikana kuhifadhi mipangilio ya arifa.","Could not save alert settings."),true); }
}
async function unfollow(storeId,button) {
  const store = stores.find(item => item.id === storeId);
  if (!store) return;
  const confirmed = window.ZUNE_DIALOG?.confirm
    ? await window.ZUNE_DIALOG.confirm(t("Una uhakika unataka kuacha kufuatilia duka hili?","Unfollow this store?"),{title:t("Acha kufuatilia","Unfollow"),confirmText:t("Acha kufuatilia","Unfollow"),cancelText:t("Ghairi","Cancel")})
    : window.confirm(t("Una uhakika unataka kuacha kufuatilia duka hili?","Unfollow this store?"));
  if (!confirmed) return;
  button.disabled = true;
  try {
    const { error } = await supabase.from("zune_store_follows").delete().eq("follower_id",currentUser.id).eq("store_id",storeId);
    if (error) throw error;
    stores = stores.filter(item => item.id !== storeId);
    render();
    showMessage(t("Umeacha kufuatilia duka.","You unfollowed the store."));
  } catch (error) {
    console.error("ZUNE unfollow:",error);
    button.disabled = false;
    showMessage(t("Imeshindikana kuacha kufuatilia. Jaribu tena.","Could not unfollow this store. Try again."),true);
  }
}
root.addEventListener("click",event => {
  const pref = event.target.closest("[data-store-preferences]");
  const pause = event.target.closest("[data-store-pause]");
  const unfollowButton = event.target.closest("[data-store-unfollow]");
  if (pref) openPreferences(pref.dataset.storePreferences);
  if (pause) togglePause(pause.dataset.storePause);
  if (unfollowButton) unfollow(unfollowButton.dataset.storeUnfollow,unfollowButton);
});
searchNode.addEventListener("input",render);
document.querySelectorAll("[data-follow-filter]").forEach(button => button.addEventListener("click",() => {
  activeFilter = button.dataset.followFilter;
  document.querySelectorAll("[data-follow-filter]").forEach(item => item.classList.toggle("active",item===button));
  render();
}));
document.querySelector("[data-pref-close]").addEventListener("click",() => dialog.close());
document.getElementById("z-store-pref-options").addEventListener("change",event => {
  const master = event.target.closest("[data-pref-master]");
  if (master) dialog.querySelectorAll("[data-pref-category]").forEach(input => { input.disabled = !master.checked; });
});
document.getElementById("z-store-pref-save").addEventListener("click",async () => {
  if (!editingStoreId) return;
  const master = dialog.querySelector("[data-pref-master]");
  const next = { enabled:!!master?.checked, categories:{} };
  dialog.querySelectorAll("[data-pref-category]").forEach(input => { next.categories[input.dataset.prefCategory] = input.checked; });
  const button = document.getElementById("z-store-pref-save");
  button.disabled = true;
  try {
    await saveStorePrefs(editingStoreId,next);
    dialog.close();
    render();
    showMessage(t("Mapendeleo ya arifa yamehifadhiwa.","Store alert preferences saved."));
  } catch (error) {
    console.error("ZUNE store preferences:",error);
    showMessage(t("Imeshindikana kuhifadhi mapendeleo. Jaribu tena.","Could not save preferences. Try again."),true);
  } finally { button.disabled = false; }
});
async function init() {
  const { data:{user}, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) {
    root.innerHTML = '<div class="z-following-empty"><div class="z-following-empty-mark">Ⓩ</div><h2>'+t("Ingia kwenye akaunti yako","Sign in to your account")+'</h2><p>'+t("Ingia ili kuona na kusimamia maduka unayofuatilia.","Sign in to view and manage your followed stores.")+'</p><a href="./index.html">'+t("Ingia","Sign in")+'</a></div>';
    countNode.textContent = "0";
    return;
  }
  currentUser = user;
  try { preferences = await loadAccountPreferences(supabase,user.id); preferences = preferences.store_updates && typeof preferences.store_updates === "object" ? preferences.store_updates : {}; }
  catch (error) { console.warn("ZUNE store notification preferences unavailable:",error); preferences = {}; showMessage(t("Mapendeleo hayajapakiwa; arifa za kawaida zinatumika.","Preferences unavailable; default alert settings are active."),true); }
  await loadStores();
}
init().catch(error => {
  console.error("ZUNE Following Stores:",error);
  root.setAttribute("aria-busy","false");
  root.innerHTML = '<div class="z-following-error"><h2>'+t("Imeshindikana kupakia maduka","Could not load stores")+'</h2><p>'+t("Angalia intaneti na ruhusa za akaunti yako kisha ujaribu tena.","Check your connection and account access, then try again.")+'</p><button type="button" id="z-follow-retry">'+t("Jaribu tena","Try again")+'</button></div>';
  document.getElementById("z-follow-retry")?.addEventListener("click",() => init().catch(console.error));
});