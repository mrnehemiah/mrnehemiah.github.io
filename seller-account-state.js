import { supabase } from "./supabase.js?v=jsdelivr-sdk-20261128";

const root = document.getElementById("account-root");
const sellerStateStyles = document.createElement("link");
sellerStateStyles.rel = "stylesheet";
sellerStateStyles.href = "./seller-account-state.css?v=20261212-1";
document.head.append(sellerStateStyles);
const lang = localStorage.getItem("zune_language") === "en" ? "en" : "sw";
const t = (sw, en) => lang === "sw" ? sw : en;
let sellerState = { key: "new", title: t("Become a Seller","Become a Seller"), subtitle: t("Omba kufungua duka lako ZUNE","Apply to open your ZUNE store"), href: "./seller-application.html" };

function resolveState(profile, application, store) {
  const status = String(application?.status || "").toLowerCase();
  const active = profile?.role === "vendor" &&
    String(profile.account_status || "active").toLowerCase() === "active" &&
    !profile.removed_at && store?.is_active === true;
  if (active) return {
    key: "active", title: "Seller Dashboard",
    subtitle: t("Duka lako limeidhinishwa na kuwezeshwa. Fungua ZUNE ACTS kusimamia biashara yako.","Your store is approved and active. Open ZUNE ACTS to manage your business."),
    href: "https://mrnehemiah.github.io/zuneacts/"
  };
  if (["pending","submitted","under_review"].includes(status)) return {
    key: "pending", title: t("Application Under Review","Application Under Review"),
    subtitle: t("Ombi lako linakaguliwa na ZUNE Admin.","Your application is being reviewed by ZUNE Admin."),
    href: "./seller-application.html"
  };
  if (["more_info_required","needs_information"].includes(status)) return {
    key: "action", title: t("Complete Your Application","Complete Your Application"),
    subtitle: t("Admin anahitaji taarifa zaidi. Gusa ili ukamilishe.","Admin needs more information. Tap to complete your application."),
    href: "./seller-application.html"
  };
  if (status === "rejected") return {
    key: "rejected", title: t("Apply Again","Apply Again"),
    subtitle: t("Kagua maelekezo ya Admin kisha tuma ombi jipya.","Review Admin's feedback and submit a new application."),
    href: "./seller-application.html"
  };
  if (status === "approved") return {
    key: "approved", title: t("Approved · Activation Pending","Approved · Activation Pending"),
    subtitle: t("Ombi limekubaliwa; duka linasubiri kuwezeshwa.","Your application is approved; store activation is pending."),
    href: "./seller-application.html"
  };
  return sellerState;
}

function applySellerState() {
  if (!root) return;
  const link = root.querySelector('a.account-menu-row[href="./seller-application.html"], a.account-menu-row[data-seller-state]');
  if (!link) return;
  link.href = sellerState.href;
  link.dataset.sellerState = sellerState.key;
  const title = link.querySelector(".account-menu-copy strong");
  const subtitle = link.querySelector(".account-menu-copy small");
  if (title) title.textContent = sellerState.title;
  if (subtitle) subtitle.textContent = sellerState.subtitle;
  link.setAttribute("aria-label", sellerState.title + ". " + sellerState.subtitle);
}

async function init() {
  if (!root) return;
  const observer = new MutationObserver(applySellerState);
  observer.observe(root, { childList: true, subtree: true });
  applySellerState();
  try {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return;
    const [profileResult, applicationResult, storeResult] = await Promise.all([
      supabase.from("profiles").select("role,account_status,removed_at").eq("id", user.id).maybeSingle(),
      supabase.from("seller_applications").select("id,status,admin_note,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("stores").select("id,is_active").eq("owner_id", user.id).maybeSingle()
    ]);
    if (profileResult.error) throw profileResult.error;
    sellerState = resolveState(profileResult.data || {}, applicationResult.error ? null : applicationResult.data, storeResult.error ? null : storeResult.data);
    if (applicationResult.error) console.warn("Seller application status unavailable:", applicationResult.error);
    if (storeResult.error) console.warn("Seller store status unavailable:", storeResult.error);
    applySellerState();
  } catch (error) {
    console.warn("Seller Account state:", error);
  }
}
init();
