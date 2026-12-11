import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const root = document.getElementById("store-root");
const params = new URLSearchParams(window.location.search);
const storeCode = (params.get("store") || "").trim();
const ownerId = (params.get("owner") || "").trim();
const language = localStorage.getItem("zune_language") === "en" ? "en" : "sw";
const t = (sw, en) => language === "sw" ? sw : en;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeWebUrl = value => { try { const u = new URL(String(value || "")); return ["https:","http:"].includes(u.protocol) ? u.href : ""; } catch { return ""; } };
const money = value => new Intl.NumberFormat(language === "sw" ? "sw-TZ" : "en-TZ").format(Number(value || 0)) + " TSh";

function renderError(title, detail) {
  root.innerHTML = '<section class="store-panel store-state"><strong>'+escapeHtml(title)+'</strong><p>'+escapeHtml(detail)+'</p><a class="store-back" href="./index.html">← '+escapeHtml(t("Rudi Marketplace","Back to Marketplace"))+'</a></section>';
}

function productImage(product) {
  let candidates = [];
  if (Array.isArray(product.image_urls)) candidates = product.image_urls;
  else if (typeof product.image_urls === "string") {
    try { const parsed = JSON.parse(product.image_urls); candidates = Array.isArray(parsed) ? parsed : [product.image_urls]; }
    catch { candidates = [product.image_urls]; }
  }
  const first = candidates.map(x => typeof x === "string" ? x : x?.url || x?.publicUrl || x?.public_url || x?.src || "").find(Boolean) || product.image_url || "";
  const url = safeWebUrl(first);
  return url ? '<img src="'+escapeHtml(url)+'" alt="'+escapeHtml(product.title || t("Bidhaa","Product"))+'" loading="lazy">' : '<div class="store-product-no-image" aria-hidden="true">▧</div>';
}

function contactItem(icon, label, href) {
  return '<a class="store-contact-item" href="'+escapeHtml(href)+'" target="'+(href.startsWith("http") ? "_blank" : "_self")+'" rel="noopener noreferrer"><span class="store-contact-icon">'+icon+'</span><span>'+escapeHtml(label)+'</span></a>';
}

async function loadStore() {
  if (!storeCode && !ownerId) {
    renderError(t("Duka halijatajwa","No store was specified"), t("Kiungo hiki hakina Store ID. Rudi Marketplace uchague duka.","This link has no Store ID. Return to Marketplace and choose a store."));
    return;
  }
  try {
    let storeQuery = supabase.from("stores").select("id,store_code,owner_id,store_name,description,category,verification_status,is_active,logo_url,cover_image_url,phone,email,website,region,district,address,storefront_template");
    storeQuery = storeCode ? storeQuery.eq("store_code", storeCode) : storeQuery.eq("owner_id", ownerId);
    const { data: store, error } = await storeQuery.eq("is_active", true).maybeSingle();
    if (error) throw error;
    if (!store) {
      renderError(t("Duka halipatikani","Store not found"), t("Duka hili halipo, limefungwa au halijawekwa hadharani.","This store does not exist, is inactive, or is not publicly available."));
      return;
    }
    document.title = (store.store_name || t("Duka","Store")) + " | ZUNE Marketplace";
    const owner = store.owner_id;
    const [productsResult, profileResult, followStatsResult, authResult] = await Promise.all([
      supabase.from("products").select("*").eq("vendor_id", owner).order("created_at", { ascending: false }).limit(48),
      supabase.from("profiles").select("id,is_verified").eq("id", owner).maybeSingle(),
      supabase.rpc("zune_store_follow_stats", { p_store_id: store.id }),
      supabase.auth.getUser()
    ]);
    if (productsResult.error) console.warn("Store products unavailable:", productsResult.error.message);
    const products = productsResult.data || [];
    const followStats = followStatsResult.data?.[0] || { followers_count: 0, is_following: false };
    const currentUser = authResult.data?.user || null;
    const verified = String(store.verification_status || "").toLowerCase() === "verified";
    const logoUrl = safeWebUrl(store.logo_url);
    const coverUrl = safeWebUrl(store.cover_image_url);
    const initials = String(store.store_name || "Z").trim().split(/\s+/).slice(0,2).map(x => x[0]).join("").toUpperCase();
    const location = [store.district,store.region].filter(Boolean).join(", ");
    const contacts = [];
    if (store.phone) contacts.push(contactItem("☎", t("Piga simu","Call store"), "tel:"+String(store.phone).replace(/[^+\d]/g,"")));
    if (store.email) contacts.push(contactItem("✉", t("Tuma barua pepe","Email store"), "mailto:"+store.email));
    const website = safeWebUrl(store.website);
    if (website) contacts.push(contactItem("↗", t("Tovuti ya duka","Store website"), website));
    root.innerHTML = `
      <section class="store-hero">
        ${coverUrl ? '<img class="store-cover" src="'+escapeHtml(coverUrl)+'" alt="" onerror="this.remove()">' : ''}
        <div class="store-hero-inner">
          <div class="store-logo">${logoUrl ? '<img src="'+escapeHtml(logoUrl)+'" alt="'+escapeHtml(store.store_name)+'">' : escapeHtml(initials)}</div>
          <div class="store-identity">
            <span class="store-kicker">ZUNE VERIFIED COMMERCE</span>
            <h1 class="store-name">${escapeHtml(store.store_name || t("Duka la ZUNE","ZUNE Store"))}</h1>
            <div class="store-meta">${verified ? '<span class="store-verified">✓ '+t("Duka limethibitishwa","Verified store")+'</span>' : '<span>'+t("Duka halijathibitishwa","Not verified")+'</span>'}${location ? '<span>⌖ '+escapeHtml(location)+'</span>' : ''}</div>
            ${store.store_code ? '<div class="store-code">STORE ID · '+escapeHtml(store.store_code)+'</div>' : ''}
            <div class="store-actions">${store.phone ? '<a class="store-action primary" href="tel:'+escapeHtml(String(store.phone).replace(/[^+\d]/g,""))+'">☎ '+t("Wasiliana","Contact")+'</a>' : ''}<a class="store-action" href="./index.html">⌂ '+t("Marketplace","Marketplace")+'</a></div>
          </div>
        </div>
      </section>
      <section class="store-overview">
        <article class="store-panel"><span class="store-panel-label">${t("KUHUSU DUKA","ABOUT THE STORE")}</span><h2>${t("Karibu kwenye duka letu","Welcome to our store")}</h2><p class="store-description">${escapeHtml(store.description || t("Duka hili bado halijaongeza maelezo yake.","This store has not added a description yet."))}</p></article>
        <aside class="store-panel"><span class="store-panel-label">${t("MAWASILIANO","CONTACT")}</span><h2>${t("Wasiliana na duka","Get in touch")}</h2><div class="store-contact-list">${contacts.length ? contacts.join("") : '<p class="store-description">'+t("Hakuna mawasiliano yaliyowekwa.","No contact details provided.")+'</p>'}</div></aside>
      </section>
      <section class="store-products-head"><div><span class="store-panel-label">${t("CHAGUO LA DUKA","STORE COLLECTION")}</span><h2>${t("Bidhaa za duka","Store products")}</h2></div><span class="store-product-count">${products.length} ${t("bidhaa","products")}</span></section>
      ${products.length ? '<section class="store-product-grid">'+products.map(p=>'<article class="store-product"><a class="store-product-link" href="./index.html?product_id='+encodeURIComponent(String(p.id))+'" aria-label="'+escapeHtml(t("Tazama bidhaa: ","View product: ")+(p.title||"Product"))+'"><div class="store-product-media">'+productImage(p)+'</div><div class="store-product-info"><h3 class="store-product-title">'+escapeHtml(p.title || t("Bidhaa","Product"))+'</h3><div class="store-product-price">'+money(p.price || p.original_price || 0)+'</div><span class="store-product-cta">'+t("Tazama bidhaa","View product")+' →</span></div></a></article>').join("")+'</section>' : '<section class="store-panel store-state"><strong>'+t("Bado hakuna bidhaa","No products yet")+'</strong>'+t("Duka hili bado halijaweka bidhaa zinazopatikana.","This store has not listed any products yet.")+'</section>'}
    `;
    const actions = root.querySelector(".store-actions");
    if (actions) {
      const follow = document.createElement("button");
      follow.type = "button"; follow.className = "store-action store-follow-button";
      follow.setAttribute("aria-pressed", String(!!followStats.is_following));
      follow.textContent = followStats.is_following ? t("Unafuatilia", "Following") : t("Fuata duka", "Follow store");
      const count = document.createElement("span"); count.className = "store-follow-count"; count.dataset.followCount = "true";
      count.textContent = Number(followStats.followers_count || 0) + " " + t("Wafuasi", "Followers");
      actions.prepend(follow);
      root.querySelector(".store-meta")?.append(count);
      follow.addEventListener("click", async () => {
        if (!currentUser) { alert(t("Ingia kwanza ili kufuatilia duka.", "Sign in to follow this store.")); return; }
        follow.disabled = true;
        try {
          const result = follow.getAttribute("aria-pressed") === "true"
            ? await supabase.from("zune_store_follows").delete().eq("store_id", store.id).eq("follower_id", currentUser.id)
            : await supabase.from("zune_store_follows").insert({ store_id: store.id, follower_id: currentUser.id });
          if (result.error) throw result.error;
          const refreshed = await supabase.rpc("zune_store_follow_stats", { p_store_id: store.id });
          if (refreshed.error) throw refreshed.error;
          const stats = refreshed.data?.[0] || { followers_count: 0, is_following: false };
          follow.setAttribute("aria-pressed", String(!!stats.is_following));
          follow.textContent = stats.is_following ? t("Unafuatilia", "Following") : t("Fuata duka", "Follow store");
          count.textContent = Number(stats.followers_count || 0) + " " + t("Wafuasi", "Followers");
        } catch (error) { console.error("Store follow:", error); alert(t("Imeshindikana kufuatilia duka. Jaribu tena.", "Could not update store follow. Please try again.")); }
        finally { follow.disabled = false; }
      });
    }
    if (profileResult.error) console.info("Store public profile verification is optional.");
  } catch (error) {
    console.error("ZUNE Store Profile:", error);
    renderError(t("Imeshindikana kufungua duka","Unable to open store"), t("Tafadhali angalia intaneti kisha ujaribu tena.","Check your connection and try again."));
  }
}
loadStore();
