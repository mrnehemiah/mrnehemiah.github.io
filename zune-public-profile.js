import { supabase } from "./supabase.js";

const params = new URLSearchParams(location.search);
const zuneId = String(params.get("zune_id") || "").trim();
const nameNode = document.getElementById("public-name");
const idNode = document.getElementById("public-id");
const verifiedNode = document.getElementById("public-verified");

async function loadPublicProfile() {
  try {
    if (!zuneId) throw new Error("QR Code haina ZUNE ID sahihi.");

    const { data, error } = await supabase
      .from("profiles")
      .select("zune_id,full_name,is_verified")
      .eq("zune_id", zuneId)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Wasifu huu haupatikani au akaunti haipo hai.");

    nameNode.textContent = data.full_name || "Mtumiaji wa ZUNE";
    idNode.textContent = data.zune_id;
    verifiedNode.hidden = data.is_verified !== true;
  } catch (error) {
    console.error("ZUNE public profile:", error);
    nameNode.textContent = "Wasifu haupatikani";
    idNode.textContent = "";
    verifiedNode.hidden = true;
  }
}

loadPublicProfile();