import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";
import { loadAccountPreferences, saveAccountPreferenceSection } from "./account-preferences.js?v=20261212-preferences-v2";

const root = document.getElementById("account-root");
const lang = localStorage.getItem("zune_language") === "en" ? "en" : "sw";
const t = (sw, en) => lang === "sw" ? sw : en;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let user = null;
let profile = {};
let avatarUrl = "";
let profileExpanded = false;
let activeCouponFilter = "all";
let sellerApplication = null;
let sellerStore = null;

function sellerOpportunityRow() {
  const status = String(sellerApplication?.status || "").toLowerCase();
  const activeSeller = profile.role === "vendor" &&
    String(profile.account_status || "active").toLowerCase() === "active" &&
    !profile.removed_at && sellerStore?.is_active === true;

  if (activeSeller) {
    return menuRow("package", "Seller Dashboard",
      t("Duka lako limeidhinishwa. Fungua ZUNE ACTS kusimamia biashara yako.","Your store is approved. Open ZUNE ACTS to manage your business."),
      "https://mrnehemiah.github.io/zuneacts/", 'data-seller-state="active"');
  }
  if (["pending","submitted","under_review"].includes(status)) {
    return menuRow("package", t("Application Under Review","Application Under Review"),
      t("Ombi lako linakaguliwa na ZUNE Admin.","Your application is being reviewed by ZUNE Admin."),
      "./seller-application.html", 'data-seller-state="pending"');
  }
  if (["more_info_required","needs_information"].includes(status)) {
    return menuRow("edit", t("Complete Your Application","Complete Your Application"),
      t("Admin anahitaji taarifa za ziada. Gusa ili ukamilishe.","Admin needs more information. Tap to complete your application."),
      "./seller-application.html", 'data-seller-state="action"');
  }
  if (status === "rejected") {
    return menuRow("package", t("Apply Again","Apply Again"),
      t("Ombi la awali halikukubaliwa. Kagua maelekezo kisha tuma tena.","Your previous application was not approved. Review the guidance and apply again."),
      "./seller-application.html", 'data-seller-state="rejected"');
  }
  if (status === "approved") {
    return menuRow("package", t("Approved · Activation Pending","Approved · Activation Pending"),
      t("Ombi limekubaliwa; akaunti ya duka inasubiri kuwezeshwa.","Your application is approved; store activation is still pending."),
      "./seller-application.html", 'data-seller-state="approved"');
  }
  return menuRow("package", t("Become a Seller","Become a Seller"),
    t("Omba kufungua duka lako ZUNE","Apply to open your ZUNE store"),
    "./seller-application.html", 'data-seller-state="new"');
}
let preferenceSaveQueue = Promise.resolve();
const FONT_OPTIONS = [
  ["inter","Inter"],["dm-sans","DM Sans"],["poppins","Poppins"],["roboto","Roboto"],
  ["montserrat","Montserrat"],["nunito","Nunito"],["nunito-sans","Nunito Sans"],["open-sans","Open Sans"],
  ["lato","Lato"],["ubuntu","Ubuntu"],["rubik","Rubik"],["raleway","Raleway"],
  ["outfit","Outfit"],["plus-jakarta-sans","Plus Jakarta Sans"],["manrope","Manrope"],
  ["work-sans","Work Sans"],["source-sans-3","Source Sans 3"],["fira-sans","Fira Sans"],
  ["barlow","Barlow"],["mulish","Mulish"],["karla","Karla"],["quicksand","Quicksand"],
  ["lexend","Lexend"],["archivo","Archivo"],["oswald","Oswald"],["merriweather","Merriweather"],
  ["playfair-display","Playfair Display"],["lora","Lora"],["libre-baskerville","Libre Baskerville"],
  ["noto-sans","Noto Sans"],["arial","Arial"],["system","System Default"]
];
const readAppearance = () => ({
  fontFamily: localStorage.getItem("zune_font_family") || "inter",
  fontSize: localStorage.getItem("zune_font_size") || "medium",
  fontWeight: localStorage.getItem("zune_font_weight") || "normal",
  letterSpacing: localStorage.getItem("zune_letter_spacing") || "normal"
});
function applyPreferences() {
  applyTheme();
  window.dispatchEvent(new CustomEvent("zune:preferences-changed"));
}
function persistAppearance(patch) {
  preferenceSaveQueue = preferenceSaveQueue.then(async () => {
    if (user?.id) await saveAccountPreferenceSection(supabase, user.id, "appearance", patch);
  }).catch(error => {
    console.warn("ZUNE preferences save:", error?.message || error);
    notify(t("Mipangilio imehifadhiwa kwenye kifaa; usawazishaji wa akaunti haukufaulu.","Settings are saved on this device; account sync could not complete."));
  });
  return preferenceSaveQueue;
}
function languageControls() {
  const selected = localStorage.getItem("zune_language") === "en" ? "en" : "sw";
  return '<div class="account-language-controls" role="group" aria-label="Language">' +
    [["sw","🇹🇿 Kiswahili"],["en","English"]].map(([value,label]) =>
      '<button type="button" data-language-choice="' + value + '" class="' + (selected === value ? "selected" : "") + '" aria-pressed="' + (selected === value) + '">' + label + '</button>'
    ).join("") + '</div>';
}
function fontControls() {
  const prefs = readAppearance();
  const sizes = [["small",t("Ndogo","Small")],["medium",t("Wastani","Medium")],["large",t("Kubwa","Large")],["xlarge",t("Kubwa zaidi","Extra Large")],["maximum",t("Kiwango cha juu","Maximum")]];
  const weights = [["normal",t("Kawaida","Regular")],["medium",t("Wastani","Medium")],["bold",t("Nzito","Bold")]];
  const spacing = [["tight",t("Finyo","Tight")],["normal",t("Kawaida","Normal")],["wide",t("Pana","Wide")]];
  return '<div class="account-font-panel" id="account-font-panel">' +
    '<div class="account-font-heading"><div><strong>' + t("Chagua aina ya font","Choose a font family") + '</strong><small>' + t("Font itatumika kwenye kurasa zote za Marketplace.","The selected font applies across Marketplace pages.") + '</small></div><span class="account-font-aa">Aa</span></div>' +
    '<div class="account-font-grid">' + FONT_OPTIONS.map(([id,label]) =>
      '<button type="button" class="account-font-option ' + (prefs.fontFamily === id ? "selected" : "") + '" data-font-family="' + id + '" aria-pressed="' + (prefs.fontFamily === id) + '" style="--font-sample:' + (id === "system" ? "system-ui" : id.replace(/-/g," ")) + '"><span class="account-font-sample" style="font-family:' + (id === "system" ? "system-ui" : "'" + label + "',sans-serif") + '">Aa</span><span>' + label + '</span><i></i></button>'
    ).join("") + '</div>' +
    '<div class="account-font-subsection"><strong>' + t("Ukubwa wa maandishi","Text size") + '</strong><div class="account-choice-row">' + sizes.map(([id,label]) =>
      '<button type="button" data-font-size="' + id + '" class="' + (prefs.fontSize === id ? "selected" : "") + '" aria-pressed="' + (prefs.fontSize === id) + '">' + label + '</button>'
    ).join("") + '</div></div>' +
    '<div class="account-font-subsection"><strong>' + t("Uzito wa maandishi","Font weight") + '</strong><div class="account-choice-row">' + weights.map(([id,label]) =>
      '<button type="button" data-font-weight="' + id + '" class="' + (prefs.fontWeight === id ? "selected" : "") + '" aria-pressed="' + (prefs.fontWeight === id) + '">' + label + '</button>'
    ).join("") + '</div></div>' +
    '<div class="account-font-subsection"><strong>' + t("Nafasi kati ya herufi","Letter spacing") + '</strong><div class="account-choice-row">' + spacing.map(([id,label]) =>
      '<button type="button" data-letter-spacing="' + id + '" class="' + (prefs.letterSpacing === id ? "selected" : "") + '" aria-pressed="' + (prefs.letterSpacing === id) + '">' + label + '</button>'
    ).join("") + '</div></div>' +
    '<div class="account-font-preview"><small>' + t("MUONEKANO WA MFANO","LIVE PREVIEW") + '</small><strong>' + t("Karibu ZUNE Marketplace","Welcome to ZUNE Marketplace") + '</strong><span>' + t("Nunua na uuze kwa urahisi. Chagua unachopenda.","Buy and sell with ease. Choose what you love.") + '</span></div>' +
    '<button type="button" class="account-font-reset" id="account-font-reset">' + t("Rudisha mipangilio ya awali","Reset typography") + '</button>' +
    '<p class="account-font-status" id="account-font-status" role="status">' + t("Mabadiliko yanatumika kwenye Marketplace nzima.","Changes apply across the Marketplace.") + '</p>' +
  '</div>';
}

const paths = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  package: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/>',
  wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/>',
  heart: '<path d="M20.8 8.8c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  support: '<path d="M4 13v-2a8 8 0 0 1 16 0v2"/><path d="M4 13H3v4h4v-4H4Zm16 0h1v4h-4v-4h3ZM17 20h-5"/>',
  edit: '<path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/>',
  gift: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M2 8h20V5H2v3Zm10 0H8a2 2 0 1 1 2-2c0 2 2 2 2 2Zm0 0h4a2 2 0 1 0-2-2c0 2-2 2-2 2Z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19 13 2 1-2 4-2-1a7 7 0 0 1-2 1l-.5 2h-5L9 18a7 7 0 0 1-2-1l-2 1-2-4 2-1a7 7 0 0 1 0-2l-2-1 2-4 2 1a7 7 0 0 1 2-1l.5-2h5L15 6a7 7 0 0 1 2 1l2-1 2 4-2 1a7 7 0 0 1 0 2Z"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.8c-1.2 1.1-1.9 1.4-1.9 3M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  tag: '<path d="M20 13 13 20 3 10V3h7l10 10Z"/><circle cx="7.5" cy="7.5" r="1"/>',
  type: '<path d="M4 7V4h16v3M12 4v16M8 20h8"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/>',
  percent: '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>'
};
const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || paths.info) + '</svg>';

function verifiedBadge() {
  if (profile.is_verified !== true) return "";
  return '<span class="account-verified" title="Verified account" aria-label="Verified account"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8 14.5 4l3.3-.1 1.2 3.1 2.7 1.9-.9 3.2.9 3.2-2.7 1.9-1.2 3.1-3.3-.1-2.5 2.2-2.5-2.2-3.3.1-1.2-3.1-2.7-1.9.9-3.2-.9-3.2 2.7-1.9 1.2-3.1 3.3.1L12 1.8Z" fill="currentColor"/><path d="m8 12 2.5 2.5L16.5 9" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
}
function initials(name) {
  return String(name || "ZUNE").trim().split(/\s+/).slice(0, 2).map(x => x[0] || "").join("").toUpperCase();
}
function applyTheme() {
  const mode = localStorage.getItem("zune_theme") || "system";
  const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.accountTheme = dark ? "dark" : "light";
  root?.querySelectorAll("[data-theme-choice]").forEach(button => {
    const selected = button.dataset.themeChoice === mode;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}
function themeControls() {
  const mode = localStorage.getItem("zune_theme") || "system";
  return '<div class="account-theme-controls" role="group" aria-label="Theme preference">' +
    [["system",t("Otomatiki","Automatic")],["light","Light"],["dark","Dark"]].map(([value,label]) =>
      '<button type="button" data-theme-choice="' + value + '" class="' + (mode === value ? "selected" : "") + '" aria-pressed="' + (mode === value) + '">' + label + '</button>'
    ).join("") + '</div>';
}
function menuRow(iconName, title, subtitle, href, extra = "") {
  return '<a class="account-menu-row" href="' + href + '" ' + extra + '><span class="account-menu-icon">' + icon(iconName) + '</span><span class="account-menu-copy"><strong>' + title + '</strong>' + (subtitle ? '<small>' + subtitle + '</small>' : '') + '</span><span class="account-menu-arrow">' + icon("chevron") + '</span></a>';
}
function renderAccount() {
  const name = profile.full_name || user.email?.split("@")[0] || t("Mtumiaji wa ZUNE","ZUNE member");
  const username = user.email ? user.email.split("@")[0] : "—";
  root.innerHTML = `
    <header class="account-heading"><h1>My Account</h1></header>
    <section class="account-profile-card">
      <button class="account-profile-summary" type="button" id="profile-expand" aria-expanded="${profileExpanded}">
        <span class="account-avatar">${avatarUrl ? '<img src="' + esc(avatarUrl) + '" alt="Profile photo">' : '<span>' + esc(initials(name)) + '</span>'}</span>
        <span class="account-profile-main">
          <strong class="account-profile-name">${esc(name)} ${verifiedBadge()}</strong>
          <span class="account-profile-id">ZUNE ID · ${esc(profile.zune_id || "—")}</span>
          <span class="account-expand-hint">${profileExpanded ? t("Ficha taarifa","Hide details") : t("Angalia taarifa zaidi","View profile details")}</span>
        </span>
        <span class="account-expand-chevron ${profileExpanded ? "open" : ""}">${icon("chevron")}</span>
      </button>
      <div class="account-profile-details" ${profileExpanded ? "" : "hidden"}>
        <div><span>Username</span><strong>@${esc(username)}</strong></div>
        <div><span>${t("Hali ya akaunti","Account status")}</span><strong>${profile.account_status === "active" || !profile.account_status ? t("Hai","Active") : esc(profile.account_status)}</strong></div>
        <a class="account-edit-profile" href="./profile.html">${icon("edit")} ${t("Hariri Profile","Edit Profile")}</a>
      </div>
    </section>

    <section class="account-quick-section" aria-labelledby="quick-actions-heading">
      <div class="account-section-heading"><h2 id="quick-actions-heading">Quick Actions</h2></div>
      <div class="account-quick-scroll">
        <a class="account-quick-action" href="./orders.html"><span>${icon("package")}</span><strong>My Orders</strong></a>
        <a class="account-quick-action" href="./wallet.html"><span>${icon("wallet")}</span><strong>Wallet</strong></a>
        <a class="account-quick-action" href="./index.html?tab=saved"><span>${icon("heart")}</span><strong>Wishlist</strong></a>
        <a class="account-quick-action" href="./addresses.html"><span>${icon("pin")}</span><strong>Address Book</strong></a>
        <a class="account-quick-action" href="./account.html?section=reviews"><span>${icon("star")}</span><strong>My Reviews</strong></a>
        <a class="account-quick-action" href="./support.html"><span>${icon("support")}</span><strong>Support</strong></a>
      </div>
    </section>

    <section class="account-menu" aria-label="Account menu">
      <div class="account-menu-group">
        <h2>ZUNE Opportunities</h2>
        ${sellerOpportunityRow()}
        ${menuRow("shield",profile.is_verified === true ? "Verified" : t("Omba Verified Badge","Request Verified Badge"),profile.is_verified === true ? t("Akaunti yako imethibitishwa","Your account is verified") : t("Omba beji ya uthibitisho wa akaunti","Apply for account verification"),"./verification.html")}
        ${menuRow("pin",t("Jiunge na ZUNE Delivery","Join ZUNE Delivery"),t("Maombi ya kuwa dereva wa ZUNE","Apply to become a ZUNE driver"),"https://mrnehemiah.github.io/Zune-delivery-/")}
      </div>
      <div class="account-menu-group">
        <h2>My Activity</h2>
        ${menuRow("heart",t("Following Stores","Following Stores"),t("Maduka unayofuatilia","Stores you follow"),"./following-stores.html")}
        ${menuRow("support",t("My Support Requests","My Support Requests"),t("Fuatilia malalamiko na majibu ya ZUNE","Track your support tickets and replies"),"./support-requests.html")}
        ${menuRow("globe",t("All Account Services","All Account Services"),t("Oda, marejesho, QR Code, ujumbe na huduma nyingine","Orders, returns, QR code, messages and more"),"./account-services.html")}
      </div>
      <div class="account-menu-group">
        <h2>My Account</h2>
        ${menuRow("user",t("Personal Information","Personal Information"),t("Taarifa zako binafsi","Your personal details"),"./profile.html")}
        ${menuRow("edit",t("Edit Profile","Edit Profile"),t("Badilisha taarifa za wasifu","Update your profile"),"./profile.html")}
        ${menuRow("pin",t("Address Book","Address Book"),t("Anwani zako za usafirishaji","Your delivery addresses"),"./addresses.html")}
      </div>
      <div class="account-menu-group account-benefits-menu">
        <h2>My Benefits</h2>
        <button class="account-menu-row account-menu-button" type="button" data-open-benefits="overview">
          <span class="account-menu-icon">${icon("gift")}</span><span class="account-menu-copy"><strong>My Benefits</strong><small>${t("Zawadi, punguzo na faida zako za ZUNE","Your ZUNE rewards, savings and exclusive perks")}</small></span><span class="account-menu-arrow">${icon("chevron")}</span>
        </button>
        <div class="account-benefit-links">
          ${[["coupons","tag",t("My Coupons","My Coupons"),t("Coupons na ofa zako","Your coupons and offers")],["rewards","star","ZUNE Rewards",t("Pointi na zawadi zako","Your points and rewards")],["cashback","wallet","Cashback",t("Fedha zilizorejeshwa","Money returned to you")],["offers","percent",t("Exclusive Offers","Exclusive Offers"),t("Ofa maalumu za ZUNE","Special ZUNE offers")],["referrals","users",t("Referral Rewards","Referral Rewards"),t("Alika marafiki upate zawadi","Invite friends and earn rewards")],["savings","chart",t("Savings History","Savings History"),t("Historia ya akiba yako","Your savings history")]].map(([key,ico,title,sub])=>'<button type="button" data-open-benefits="'+key+'"><span>'+icon(ico)+'</span><span><strong>'+title+'</strong><small>'+sub+'</small></span><i>'+icon("chevron")+'</i></button>').join("")}
        </div>
      </div>
      <div class="account-menu-group">
        <h2>Preferences</h2>
        <div class="account-theme-row"><span class="account-menu-icon">${icon("globe")}</span><span class="account-menu-copy"><strong>${t("Language","Language")}</strong><small>${t("Kiswahili / English","Kiswahili / English")}</small></span></div>
        ${languageControls()}
        <div class="account-theme-row"><span class="account-menu-icon">${icon("settings")}</span><span class="account-menu-copy"><strong>Appearance / Theme</strong><small>${t("Automatic au chagua mwenyewe","Automatic or choose manually")}</small></span></div>
        ${themeControls()}
        <button type="button" class="account-font-entry" id="account-font-toggle" aria-expanded="false"><span class="account-menu-icon">${icon("type")}</span><span class="account-menu-copy"><strong>Font & Text Size</strong><small>${t("Badilisha font na ukubwa wa maandishi kwenye ZUNE nzima","Change fonts and text size across all of ZUNE")}</small></span><span class="account-menu-arrow">${icon("chevron")}</span></button>
        <div id="account-font-panel-wrap" hidden>${fontControls()}</div>
      </div>
      <div class="account-menu-group">
        <h2>Security</h2>
        ${menuRow("shield",t("Login & Security","Login & Security"),t("Nenosiri na usalama wa akaunti","Password and account security"),"./privacy-security.html")}
        ${menuRow("settings",t("Privacy Settings","Privacy Settings"),t("Dhibiti faragha ya akaunti","Manage account privacy"),"./privacy-security.html")}
      </div>
      <div class="account-menu-group">
        <h2>Help & Information</h2>
        ${menuRow("support","Help Center",t("Pata msaada kutoka ZUNE","Get help from ZUNE"),"./support.html")}
        ${menuRow("info","About ZUNE",t("Kuhusu ZUNE Marketplace","About ZUNE Marketplace"),"./account-services.html")}
        ${menuRow("info","Terms & Conditions",t("Masharti ya matumizi","Terms of use"),"./terms.html")}
      </div>
      <button class="account-logout" id="account-logout" type="button">${icon("logout")} ${t("Toka kwenye akaunti","Log Out")}</button>
    </section>
    <section class="account-coupon-view" id="account-coupon-view" hidden></section>
  `;
  root.querySelector("#profile-expand").addEventListener("click", () => {
    profileExpanded = !profileExpanded;
    const details = root.querySelector(".account-profile-details");
    details.hidden = !profileExpanded;
    root.querySelector("#profile-expand").setAttribute("aria-expanded", String(profileExpanded));
    root.querySelector(".account-expand-hint").textContent = profileExpanded ? t("Ficha taarifa","Hide details") : t("Angalia taarifa zaidi","View profile details");
    root.querySelector(".account-expand-chevron").classList.toggle("open", profileExpanded);
  });
  root.querySelector("#account-font-toggle")?.addEventListener("click", () => {
    const panel = root.querySelector("#account-font-panel-wrap");
    const open = panel.hidden;
    panel.hidden = !open;
    root.querySelector("#account-font-toggle").setAttribute("aria-expanded", String(open));
    root.querySelector("#account-font-toggle").classList.toggle("expanded", open);
  });
  root.querySelectorAll("[data-theme-choice]").forEach(button => button.addEventListener("click", () => {
    localStorage.setItem("zune_theme", button.dataset.themeChoice);
    applyPreferences();
    persistAppearance({ theme: button.dataset.themeChoice });
  }));
  root.querySelectorAll("[data-language-choice]").forEach(button => button.addEventListener("click", async () => {
    const next = button.dataset.languageChoice;
    if (!["sw","en"].includes(next) || next === (localStorage.getItem("zune_language") || "sw")) return;
    localStorage.setItem("zune_language", next);
    await persistAppearance({ language: next });
    location.reload();
  }));
  const updateTypography = (key, value, storageKey, selector) => {
    localStorage.setItem(storageKey, value);
    applyPreferences();
    root.querySelectorAll(selector).forEach(button => {
      const selected = button.dataset[key] === value;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    const status = root.querySelector("#account-font-status");
    if (status) status.textContent = t("Mabadiliko yametumika kwenye Marketplace nzima.","Your changes are active across the Marketplace.");
    persistAppearance({ [key]: value });
  };
  root.querySelectorAll("[data-font-family]").forEach(button => button.addEventListener("click", () =>
    updateTypography("fontFamily", button.dataset.fontFamily, "zune_font_family", "[data-font-family]")));
  root.querySelectorAll("[data-font-size]").forEach(button => button.addEventListener("click", () =>
    updateTypography("fontSize", button.dataset.fontSize, "zune_font_size", "[data-font-size]")));
  root.querySelectorAll("[data-font-weight]").forEach(button => button.addEventListener("click", () =>
    updateTypography("fontWeight", button.dataset.fontWeight, "zune_font_weight", "[data-font-weight]")));
  root.querySelectorAll("[data-letter-spacing]").forEach(button => button.addEventListener("click", () =>
    updateTypography("letterSpacing", button.dataset.letterSpacing, "zune_letter_spacing", "[data-letter-spacing]")));
  root.querySelector("#account-font-reset")?.addEventListener("click", () => {
    const defaults = { fontFamily:"inter", fontSize:"medium", fontWeight:"normal", letterSpacing:"normal" };
    localStorage.setItem("zune_font_family", defaults.fontFamily);
    localStorage.setItem("zune_font_size", defaults.fontSize);
    localStorage.setItem("zune_font_weight", defaults.fontWeight);
    localStorage.setItem("zune_letter_spacing", defaults.letterSpacing);
    applyPreferences();
    root.querySelectorAll("[data-font-family],[data-font-size],[data-font-weight],[data-letter-spacing]").forEach(button => {
      const key = button.hasAttribute("data-font-family") ? "fontFamily" : button.hasAttribute("data-font-size") ? "fontSize" : button.hasAttribute("data-font-weight") ? "fontWeight" : "letterSpacing";
      const value = button.dataset.fontFamily || button.dataset.fontSize || button.dataset.fontWeight || button.dataset.letterSpacing;
      const selected = value === defaults[key];
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    persistAppearance(defaults);
    const status = root.querySelector("#account-font-status");
    if (status) status.textContent = t("Mipangilio ya awali imerejeshwa.","Default typography has been restored.");
  });
  root.querySelectorAll("[data-open-benefits]").forEach(button => button.addEventListener("click", () => showBenefits(button.dataset.openBenefits)));
  root.querySelectorAll("[data-open-coupons]").forEach(button => button.addEventListener("click", () => showBenefits("coupons", button.dataset.openCoupons)));
  root.querySelector("#account-logout").addEventListener("click", logout);
  applyTheme();
}

function showReviews() {
  root.innerHTML = '<header class="account-heading"><h1>' + t("My Reviews","My Reviews") + '</h1></header>' +
    '<section class="account-coupon-view"><div class="account-coupon-head"><button type="button" id="reviews-back">← ' + t("Rudi kwenye Account","Back to Account") + '</button>' + icon("star") + '</div>' +
    '<h2>' + t("Maoni ya bidhaa","Product reviews") + '</h2><p>' +
    t("Maoni yako yanahusishwa na bidhaa ulizonunua. Fungua oda iliyokamilika ili kuchagua bidhaa na kuandika tathmini yako.", "Your reviews are linked to products you purchased. Open a completed order to select a product and submit your review.") +
    '</p><a class="account-edit-profile" href="./orders.html">' + t("Fungua oda zangu","Open My Orders") + ' →</a></section>';
  root.querySelector("#reviews-back").addEventListener("click", () => { history.replaceState(null,"", "./account.html"); renderAccount(); });
}

function showCoupons(filter) {
  activeCouponFilter = filter;
  const labels = {all:t("Coupons zangu","My Coupons"),available:t("Ofa zilizopo","Available Offers"),used:t("Coupons zilizotumika","Used Coupons"),expired:t("Coupons zilizoisha muda","Expired Coupons")};
  const panel = root.querySelector("#account-coupon-view");
  panel.hidden = false;
  panel.innerHTML = '<div class="account-coupon-head"><button type="button" id="coupons-back">← ' + t("Rudi kwenye Account","Back to Account") + '</button><span>' + icon("gift") + '</span></div><h2>' + labels[filter] + '</h2><p>' + t("Coupons zinazopatikana kwenye akaunti yako zitaonekana hapa. Ofa zinaweza kuwa na masharti na tarehe ya mwisho ya matumizi.","Coupons available to your account will appear here. Offers may include terms and an expiry date.") + '</p><div class="account-empty-coupons"><span>' + icon("tag") + '</span><strong>' + t("Hakuna coupons za kuonyesha kwa sasa","No coupons to display yet") + '</strong><small>' + t("Coupons mpya zikihusishwa na akaunti yako zitaonekana hapa.","New coupons assigned to your account will appear here.") + '</small></div>';
  panel.querySelector("#coupons-back").addEventListener("click", () => { panel.hidden = true; });
  panel.scrollIntoView({behavior:"smooth",block:"start"});
}
async function showBenefits(section="overview", couponFilter="all") {
  activeCouponFilter = couponFilter;
  const panel = root.querySelector("#account-coupon-view");
  panel.hidden = false;
  panel.innerHTML = '<div class="account-benefits-loading">Inapakia My Benefits…</div>';
  panel.scrollIntoView({behavior:"smooth",block:"start"});
  const labels = {overview:"My Benefits",coupons:"My Coupons",rewards:"ZUNE Rewards",cashback:"Cashback",offers:"Exclusive Offers",referrals:"Referral Rewards",savings:"Savings History"};
  const tabs = [["overview","Overview"],["coupons","My Coupons"],["rewards","ZUNE Rewards"],["cashback","Cashback"],["offers","Offers"],["referrals","Referrals"],["savings","Savings"]];
  const tabHtml = tabs.map(([key,label])=>'<button type="button" data-benefit-tab="'+key+'" class="'+(section===key?'active':'')+'">'+label+'</button>').join("");
  const money = value => "TZS " + Number(value||0).toLocaleString("en-TZ",{maximumFractionDigits:0});
  const date = value => value ? new Date(value).toLocaleDateString(lang==="en"?"en-TZ":"sw-TZ",{day:"numeric",month:"short",year:"numeric"}) : "—";
  const empty = (title,desc) => '<div class="account-benefit-empty"><span>'+icon("gift")+'</span><strong>'+title+'</strong><small>'+desc+'</small></div>';
  try {
    const [accountResult, ledgerResult, couponResult, redemptionResult, referralResult, codeResult] = await Promise.all([
      supabase.from("zune_reward_accounts").select("points_balance,lifetime_points").eq("user_id",user.id).maybeSingle(),
      supabase.from("zune_reward_ledger").select("points,source_type,description,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(30),
      supabase.from("coupons").select("id,code,description,discount_type,discount_value,min_order_amount,max_discount_amount,starts_at,expires_at,status,coupon_scope").eq("status","active").order("expires_at",{ascending:true}).limit(100),
      supabase.from("coupon_redemptions").select("id,coupon_id,discount_amount,created_at,refunded_at,coupons(code,discount_type,discount_value,expires_at)").eq("buyer_id",user.id).order("created_at",{ascending:false}).limit(100),
      supabase.from("zune_referrals").select("id,status,created_at,rewarded_at").eq("referrer_id",user.id).order("created_at",{ascending:false}).limit(100),
      supabase.rpc("zune_create_referral_code")
    ]);
    for (const result of [ledgerResult,couponResult,redemptionResult,referralResult,codeResult]) if(result.error) throw result.error;
    const account=accountResult.data||{points_balance:0,lifetime_points:0};
    const ledger=ledgerResult.data||[], coupons=couponResult.data||[], redemptions=redemptionResult.data||[], referrals=referralResult.data||[];
    const now=Date.now();
    const available=coupons.filter(c=>c.coupon_scope==="platform" && new Date(c.starts_at).getTime()<=now && (!c.expires_at||new Date(c.expires_at).getTime()>now));
    const expired=redemptions.filter(r=>r.coupons?.expires_at && new Date(r.coupons.expires_at).getTime()<=now);
    const used=redemptions.filter(r=>!r.refunded_at);
    const totalSavings=used.reduce((sum,r)=>sum+Number(r.discount_amount||0),0);
    const discount=c=>c.discount_type==="percentage"?Number(c.discount_value)+"% OFF":money(c.discount_value)+" OFF";
    const couponCards=list=>list.map(c=>'<article class="account-benefit-coupon"><div><b>'+esc(c.code||"ZUNE OFFER")+'</b><span>'+esc(c.discount_type==="percentage"?Number(c.discount_value)+"% OFF":money(c.discount_value)+" OFF")+'</span></div><p>'+esc(c.description||"ZUNE Marketplace offer")+'</p><small>Minimum order: '+money(c.min_order_amount)+' · Expires: '+date(c.expires_at)+'</small><button type="button" data-copy-coupon="'+esc(c.code||"")+'">Copy coupon code</button></article>').join("");
    const ledgerRows=ledger.map(x=>'<div class="account-benefit-ledger"><span class="account-ledger-icon">'+icon(x.points>0?"plus":"minus")+'</span><span><b>'+esc(x.description)+'</b><small>'+esc(x.source_type.replaceAll("_"," "))+' · '+date(x.created_at)+'</small></span><strong class="'+(x.points>0?"positive":"negative")+'">'+(x.points>0?"+":"")+Number(x.points).toLocaleString()+' pts</strong></div>').join("");
    let content="";
    if(section==="overview") content='<div class="account-benefit-balance"><small>ZUNE REWARDS BALANCE</small><strong>'+Number(account.points_balance||0).toLocaleString()+' <em>Points</em></strong><span>Lifetime earned: '+Number(account.lifetime_points||0).toLocaleString()+' points</span></div><div class="account-benefit-stats"><div><b>'+available.length+'</b><small>Available offers</small></div><div><b>'+used.length+'</b><small>Coupons used</small></div><div><b>'+referrals.filter(x=>x.status==="rewarded").length+'</b><small>Successful referrals</small></div></div><div class="account-benefit-note"><b>Total coupon savings</b><p>'+money(totalSavings)+' saved through completed coupon redemptions.</p></div><div class="account-benefit-grid">'+tabs.slice(1).map(([key,label])=>'<button type="button" data-benefit-tab="'+key+'"><strong>'+label+'</strong><small>View your '+label.toLowerCase()+'</small>'+icon("chevron")+'</button>').join("")+'</div>';
    if(section==="coupons") content='<div class="account-coupon-filters">'+[["all","My Coupons"],["available","Available Offers"],["used","Used Coupons"],["expired","Expired Coupons"]].map(([key,label])=>'<button type="button" data-coupon-filter="'+key+'" class="'+(couponFilter===key?'active':'')+'">'+label+'</button>').join("")+'</div>'+(couponFilter==="used"?(used.length?couponCards(used.map(r=>({...r.coupons,code:r.coupons?.code||"Used coupon",description:"Saved "+money(r.discount_amount),expires_at:r.coupons?.expires_at}))):empty("No used coupons yet","Coupons you use at checkout will appear here.")):couponFilter==="expired"?(expired.length?couponCards(expired.map(r=>({...r.coupons,description:"Expired coupon"}))):empty("No expired coupons","Expired coupons linked to your account will appear here.")):(available.length?couponCards(available):empty("No available coupons","New ZUNE offers will appear here when available.")));
    if(section==="rewards") content='<div class="account-benefit-balance"><small>ZUNE REWARDS BALANCE</small><strong>'+Number(account.points_balance||0).toLocaleString()+' <em>Points</em></strong><span>Lifetime earned: '+Number(account.lifetime_points||0).toLocaleString()+' points</span></div><div class="account-benefit-note"><b>How you earn points</b><p>Points are credited after an eligible order is marked Completed. Cancelled orders do not earn points.</p><p>Redeeming points for coupons will appear here once the reward conversion rate and checkout redemption are enabled by ZUNE Admin.</p></div><h3>Points History</h3>'+(ledgerRows||empty("No points activity yet","Your earned and used points will appear here."));
    if(section==="cashback") content=empty("Cashback is not active yet","Cashback balances and transactions will appear here once ZUNE enables the cashback programme.");
    if(section==="offers") content=available.length?couponCards(available):empty("No exclusive offers yet","Special offers from ZUNE will appear here.");
    if(section==="referrals") content='<div class="account-referral-card"><small>YOUR REFERRAL CODE</small><strong>'+esc(codeResult.data||"")+'</strong><button type="button" id="copy-referral-code">Copy code</button><p>Invite a friend. Referral rewards are credited after their first eligible completed order, subject to ZUNE programme rules.</p></div><div class="account-benefit-note"><b>Have a friend\'s code?</b><form id="apply-referral-form"><input name="referral_code" maxlength="40" required placeholder="Enter referral code"><button type="submit">Apply code</button></form><small>Code can only be applied before your first completed order and only once per account.</small></div><div class="account-benefit-stats"><div><b>'+referrals.length+'</b><small>Invited friends</small></div><div><b>'+referrals.filter(x=>x.status==="rewarded").length+'</b><small>Rewarded</small></div><div><b>'+referrals.filter(x=>x.status==="pending").length+'</b><small>Pending</small></div></div>';
    if(section==="savings") content='<div class="account-benefit-balance"><small>TOTAL COUPON SAVINGS</small><strong>'+money(totalSavings)+'</strong><span>Confirmed coupon discounts, excluding refunded redemptions.</span></div><h3>Savings History</h3>'+(used.length?used.map(r=>'<div class="account-benefit-ledger"><span class="account-ledger-icon">'+icon("tag")+'</span><span><b>'+esc(r.coupons?.code||"Coupon redemption")+'</b><small>'+date(r.created_at)+' · '+esc(r.coupons?.discount_type==="percentage"?Number(r.coupons?.discount_value||0)+"% coupon":"ZUNE coupon")+'</small></span><strong class="positive">-'+money(r.discount_amount)+'</strong></div>').join(""):empty("No savings recorded yet","Coupon discounts will appear here after your orders are completed."));
    panel.innerHTML='<div class="account-coupon-head"><button type="button" id="benefits-back">← '+t("Rudi kwenye Account","Back to Account")+'</button><span>'+icon("gift")+'</span></div><h2>'+labels[section]+'</h2><div class="account-benefit-tabs">'+tabHtml+'</div><div class="account-benefit-content">'+content+'</div>';
    panel.querySelector("#benefits-back").addEventListener("click",()=>{panel.hidden=true;});
    panel.querySelectorAll("[data-benefit-tab]").forEach(b=>b.addEventListener("click",()=>showBenefits(b.dataset.benefitTab,"all")));
    panel.querySelectorAll("[data-coupon-filter]").forEach(b=>b.addEventListener("click",()=>showBenefits("coupons",b.dataset.couponFilter)));
    panel.querySelectorAll("[data-copy-coupon]").forEach(b=>b.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(b.dataset.copyCoupon);notify("Coupon code copied.");}catch{notify("Unable to copy coupon code.");}}));
    panel.querySelector("#copy-referral-code")?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(codeResult.data);notify("Referral code copied.");}catch{notify("Unable to copy referral code.");}});
    panel.querySelector("#apply-referral-form")?.addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector("button"),code=String(new FormData(form).get("referral_code")||"").trim().toUpperCase();if(!code)return;button.disabled=true;button.textContent="Applying…";try{const {error}=await supabase.rpc("zune_apply_referral_code",{p_code:code});if(error)throw error;notify("Referral code applied successfully.");await showBenefits("referrals");}catch(error){notify(error.message||"Could not apply referral code.");button.disabled=false;button.textContent="Apply code";}});
  } catch(error) {
    panel.innerHTML='<div class="account-coupon-head"><button type="button" id="benefits-back">← '+t("Rudi kwenye Account","Back to Account")+'</button></div><h2>'+labels[section]+'</h2><div class="account-error"><p>'+esc(error.message||"Could not load benefits.")+'</p><button type="button" id="benefits-retry">Try again</button></div>';
    panel.querySelector("#benefits-back").addEventListener("click",()=>{panel.hidden=true;});
    panel.querySelector("#benefits-retry").addEventListener("click",()=>showBenefits(section,couponFilter));
  }
}
async function logout() {
  const button = root.querySelector("#account-logout");
  button.disabled = true;
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    location.href = "./index.html";
  } catch (error) {
    button.disabled = false;
    notify(error.message || t("Imeshindikana kutoka kwenye akaunti.","Could not log out."));
  }
}
function notify(message) {
  const node = document.createElement("div");
  node.className = "account-toast";
  node.textContent = message;
  root.append(node);
  setTimeout(() => node.remove(), 3200);
}
async function init() {
  applyTheme();
  const { data: { user: current }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!current) {
    root.innerHTML = '<section class="account-guest"><h2>' + t("Karibu ZUNE","Welcome to ZUNE") + '</h2><p>' + t("Ingia ili kuona akaunti yako.","Sign in to view your account.") + '</p><a class="account-login-button" href="./index.html">' + t("Ingia","Sign in") + '</a></section>';
    root.setAttribute("aria-busy","false");
    return;
  }
  user = current;
  const [profileResult, applicationResult, storeResult] = await Promise.all([
    supabase.from("profiles")
      .select("full_name,is_verified,zune_id,avatar_path,account_status,role,removed_at")
      .eq("id", user.id).maybeSingle(),
    supabase.from("seller_applications")
      .select("id,store_name,status,admin_note,created_at,seller_type")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("stores")
      .select("id,is_active")
      .eq("owner_id", user.id).maybeSingle()
  ]);
  if (profileResult.error) throw profileResult.error;
  profile = profileResult.data || {};
  sellerApplication = applicationResult.error ? null : applicationResult.data;
  sellerStore = storeResult.error ? null : storeResult.data;
  if (applicationResult.error) console.warn("Seller application status unavailable:", applicationResult.error);
  if (storeResult.error) console.warn("Seller store status unavailable:", storeResult.error);
  try {
    const saved = await loadAccountPreferences(supabase, user.id);
    const appearance = saved.appearance && typeof saved.appearance === "object" ? saved.appearance : {};
    if (["sw","en"].includes(appearance.language)) localStorage.setItem("zune_language", appearance.language);
    if (["system","light","dark"].includes(appearance.theme)) localStorage.setItem("zune_theme", appearance.theme);
    if (FONT_OPTIONS.some(([id]) => id === appearance.fontFamily)) localStorage.setItem("zune_font_family", appearance.fontFamily);
    if (["small","medium","large","xlarge","maximum"].includes(appearance.fontSize)) localStorage.setItem("zune_font_size", appearance.fontSize);
    if (["normal","medium","bold"].includes(appearance.fontWeight)) localStorage.setItem("zune_font_weight", appearance.fontWeight);
    if (["tight","normal","wide"].includes(appearance.letterSpacing)) localStorage.setItem("zune_letter_spacing", appearance.letterSpacing);
    applyPreferences();
  } catch (preferenceError) {
    console.warn("ZUNE account preferences load:", preferenceError?.message || preferenceError);
  }
  if (profile.avatar_path) {
    const { data: blob, error: avatarError } = await supabase.storage.from("zune-avatars").download(profile.avatar_path);
    if (!avatarError && blob) avatarUrl = URL.createObjectURL(blob);
  }
  renderAccount();
  if (new URLSearchParams(location.search).get("section") === "reviews") showReviews();
  root.setAttribute("aria-busy","false");
}
const themeMedia = window.matchMedia("(prefers-color-scheme: dark)");
themeMedia.addEventListener?.("change", () => {
  if ((localStorage.getItem("zune_theme") || "system") === "system") applyTheme();
});
init().catch(error => {
  console.error("ZUNE Account Page:", error);
  root.innerHTML = '<section class="account-error"><h2>' + t("Imeshindikana kupakia akaunti","Could not load account") + '</h2><p>' + t("Tafadhali jaribu tena.","Please try again.") + '</p><button type="button" onclick="location.reload()">' + t("Jaribu tena","Retry") + '</button></section>';
  root.setAttribute("aria-busy","false");
});
