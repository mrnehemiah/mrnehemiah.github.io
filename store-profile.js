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
let allProducts = [];
let activeCategory = "all";

function renderError(title, detail) {
  root.innerHTML = '<section class="store-content-panel store-state"><strong>'+escapeHtml(title)+'</strong><p>'+escapeHtml(detail)+'</p><a class="store-back" href="./index.html">← '+escapeHtml(t("Rudi Marketplace","Back to Marketplace"))+'</a></section>';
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

function categoryName(product) {
  const value = product.category_name || product.category || product.category_title || "";
  return typeof value === "string" ? value.trim() : (value?.name || value?.title || "").trim();
}

function productCard(product) {
  return '<article class="store-product"><div class="store-product-media">'+productImage(product)+'</div><div class="store-product-info"><h3 class="store-product-title">'+escapeHtml(product.title || t("Bidhaa","Product"))+'</h3><div class="store-product-price">'+money(product.price || product.original_price || 0)+'</div></div></article>';
}

function renderProducts(query = "") {
  const grid = root.querySelector("#store-product-grid");
  const count = root.querySelector("#store-product-count");
  if (!grid || !count) return;
  const normalized = query.trim().toLocaleLowerCase();
  const visible = allProducts.filter(product => {
    const matchesCategory = activeCategory === "all" || categoryName(product) === activeCategory;
    const matchesQuery = !normalized || [product.title, product.description, categoryName(product)].some(value => String(value || "").toLocaleLowerCase().includes(normalized));
    return matchesCategory && matchesQuery;
  });
  count.textContent = visible.length + " " + t("bidhaa","products");
  grid.innerHTML = visible.length ? visible.map(productCard).join("") : '<div class="store-content-panel store-empty" style="grid-column:1/-1"><strong>'+t("Hakuna bidhaa zilizopatikana","No products found")+'</strong>'+t("Jaribu neno jingine au chagua kundi tofauti.","Try another search or choose a different category.")+'</div>';
}

function showTab(tab) {
  const sections = [...root.querySelectorAll("[data-store-section]")];
  sections.forEach(section => section.hidden = section.dataset.storeSection !== tab);
  root.querySelectorAll("[data-store-tab]").forEach(button => {
    const selected = button.dataset.storeTab === tab;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", selected ? "true" : "false");
  });
  if (tab === "products") root.querySelector("#store-search")?.focus({preventScroll:true});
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
    const { data: products, error: productsError } = await supabase.from("products").select("*").eq("vendor_id", store.owner_id).order("created_at", {ascending:false}).limit(100);
    if (productsError) console.warn("Store products unavailable:", productsError.message);
    allProducts = products || [];
    const verified = String(store.verification_status || "").toLowerCase() === "verified";
    const logoUrl = safeWebUrl(store.logo_url);
    const coverUrl = safeWebUrl(store.cover_image_url);
    const initials = String(store.store_name || "Z").trim().split(/\s+/).slice(0,2).map(x => x[0]).join("").toUpperCase();
    const location = [store.district,store.region].filter(Boolean).join(", ");
    const contacts = [];
    if (store.phone) contacts.push(contactItem("☎", store.phone, "tel:"+String(store.phone).replace(/[^+\d]/g,"")));
    if (store.email) contacts.push(contactItem("✉", store.email, "mailto:"+store.email));
    const website = safeWebUrl(store.website);
    if (website) contacts.push(contactItem("↗", store.website, website));
    const categories = [...new Set(allProducts.map(categoryName).filter(Boolean))];
    root.innerHTML = `
      <section class="store-hero">
        ${coverUrl ? '<img class="store-cover" src="'+escapeHtml(coverUrl)+'" alt="" onerror="this.remove()">' : ''}
        <div class="store-hero-inner">
          <div class="store-logo">${logoUrl ? '<img src="'+escapeHtml(logoUrl)+'" alt="'+escapeHtml(store.store_name)+'">' : escapeHtml(initials)}</div>
          <div class="store-identity">
            <span class="store-kicker">ZUNE MARKETPLACE STORE</span>
            <h1 class="store-name">${escapeHtml(store.store_name || t("Duka la ZUNE","ZUNE Store"))}</h1>
            <div class="store-meta">${verified ? '<span class="store-verified">✓ '+t("Duka limethibitishwa","Verified store")+'</span>' : ''}${location ? '<span>⌖ '+escapeHtml(location)+'</span>' : ''}</div>
            ${store.store_code ? '<div class="store-code">STORE ID · '+escapeHtml(store.store_code)+'</div>' : ''}
            <div class="store-hero-actions">${store.phone ? '<a class="store-action primary" href="tel:'+escapeHtml(String(store.phone).replace(/[^+\d]/g,""))+'">☎ '+t("Wasiliana na duka","Contact store")+'</a>' : ''}<a class="store-action" href="./index.html">← '+t("Marketplace","Marketplace")+'</a></div>
          </div>
        </div>
      </section>
      <nav class="store-nav-wrap" aria-label="${t("Navigation ya duka","Store navigation")}">
        <div class="store-nav" role="tablist">
          <button type="button" class="active" data-store-tab="overview" role="tab" aria-selected="true">${t("Muhtasari","Discover")}</button>
          <button type="button" data-store-tab="products" role="tab" aria-selected="false">${t("Bidhaa","Products")}</button>
          <button type="button" data-store-tab="categories" role="tab" aria-selected="false">${t("Makundi","Categories")}</button>
          <button type="button" data-store-tab="about" role="tab" aria-selected="false">${t("Kuhusu duka","About")}</button>
        </div>
      </nav>
      <section data-store-section="overview" class="store-section">
        <div class="store-toolbar"><label class="store-search"><span>⌕</span><input id="store-search-overview" type="search" placeholder="${t("Tafuta bidhaa katika duka hili...","Search this store...")}"></label><button class="store-filter" type="button" data-jump-products>${t("Bidhaa zote","All products")} →</button></div>
        <div class="store-section-heading"><div><span class="store-eyebrow">${t("CHAGUO LA DUKA","STORE COLLECTION")}</span><h2>${t("Bidhaa maarufu","Featured products")}</h2></div><span class="store-count">${allProducts.length} ${t("bidhaa","products")}</span></div>
        <div class="store-product-grid" id="store-featured-grid">${allProducts.slice(0,8).map(productCard).join("") || '<div class="store-content-panel store-empty" style="grid-column:1/-1"><strong>'+t("Bado hakuna bidhaa","No products yet")+'</strong>'+t("Bidhaa za duka zitaonekana hapa.","Store products will appear here.")+'</div>'}</div>
      </section>
      <section data-store-section="products" class="store-section" hidden>
        <div class="store-section-heading"><div><span class="store-eyebrow">${t("UNUNUZI","SHOP")}</span><h2>${t("Bidhaa zote","All products")}</h2></div><span class="store-count" id="store-product-count"></span></div>
        <div class="store-toolbar"><label class="store-search"><span>⌕</span><input id="store-search" type="search" placeholder="${t("Tafuta bidhaa...","Search products...")}"></label></div>
        <div class="store-chips" id="store-category-chips"><button class="store-chip active" type="button" data-category="all">${t("Zote","All")}</button>${categories.map(category => '<button class="store-chip" type="button" data-category="'+escapeHtml(category)+'">'+escapeHtml(category)+'</button>').join("")}</div>
        <div class="store-product-grid" id="store-product-grid"></div>
      </section>
      <section data-store-section="categories" class="store-section" hidden>
        <div class="store-section-heading"><div><span class="store-eyebrow">${t("VINAVYOPATIKANA","EXPLORE")}</span><h2>${t("Makundi ya bidhaa","Shop by category")}</h2></div></div>
        <div class="store-chips" id="store-category-list">${categories.length ? categories.map(category => '<button class="store-chip" type="button" data-open-category="'+escapeHtml(category)+'">'+escapeHtml(category)+' →</button>').join("") : '<div class="store-content-panel store-empty"><strong>'+t("Hakuna makundi bado","No categories yet")+'</strong>'+t("Makundi yataonekana kadri bidhaa zinavyowekwa.","Categories appear as products are listed.")+'</div>'}</div>
      </section>
      <section data-store-section="about" class="store-section" hidden>
        <div class="store-overview-grid">
          <article class="store-content-panel"><span class="store-eyebrow">${t("UTAMBULISHO","STORE PROFILE")}</span><h2>${t("Kuhusu duka","About this store")}</h2><p class="store-description">${escapeHtml(store.description || t("Duka hili bado halijaongeza maelezo yake.","This store has not added a description yet."))}</p>${store.category ? '<p class="store-description" style="margin-top:12px"><b>'+t("Aina ya biashara: ","Business type: ")+'</b>'+escapeHtml(store.category)+'</p>' : ''}</article>
          <aside class="store-content-panel"><span class="store-eyebrow">${t("MAWASILIANO","CONTACT")}</span><h2>${t("Wasiliana na duka","Get in touch")}</h2><div class="store-contact-list">${contacts.length ? contacts.join("") : '<p class="store-description">'+t("Hakuna mawasiliano yaliyowekwa.","No contact details provided.")+'</p>'}${location ? contactItem("⌖", [store.address,store.district,store.region].filter(Boolean).join(", "), "#") : ''}${store.store_code ? '<div class="store-contact-item"><span class="store-contact-icon">ID</span><span>'+escapeHtml(store.store_code)+'</span></div>' : ''}</div></aside>
        </div>
      </section>
    `;
    root.querySelectorAll("[data-store-tab]").forEach(button => button.addEventListener("click", () => showTab(button.dataset.storeTab)));
    root.querySelector("[data-jump-products]")?.addEventListener("click", () => showTab("products"));
    root.querySelector("#store-search-overview")?.addEventListener("input", event => {
      showTab("products");
      const target = root.querySelector("#store-search");
      if (target) { target.value = event.target.value; renderProducts(target.value); }
    });
    root.querySelector("#store-search")?.addEventListener("input", event => renderProducts(event.target.value));
    root.querySelectorAll("[data-category]").forEach(button => button.addEventListener("click", () => {
      activeCategory = button.dataset.category;
      root.querySelectorAll("[data-category]").forEach(chip => chip.classList.toggle("active", chip === button));
      renderProducts(root.querySelector("#store-search")?.value || "");
    }));
    root.querySelectorAll("[data-open-category]").forEach(button => button.addEventListener("click", () => {
      activeCategory = button.dataset.openCategory;
      showTab("products");
      root.querySelectorAll("[data-category]").forEach(chip => chip.classList.toggle("active", chip.dataset.category === activeCategory));
      renderProducts("");
    }));
    renderProducts();
  } catch (error) {
    console.error("ZUNE Store Profile:", error);
    renderError(t("Imeshindikana kufungua duka","Unable to open store"), t("Tafadhali angalia intaneti kisha ujaribu tena.","Check your connection and try again."));
  }
}
loadStore();
