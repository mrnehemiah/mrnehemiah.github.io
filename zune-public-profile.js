import { supabase } from "./supabase.js";

const params = new URLSearchParams(location.search);
const zuneId = String(params.get("zune_id") || "").trim();
const nameNode = document.getElementById("public-name");
const idNode = document.getElementById("public-id");
const verifiedNode = document.getElementById("public-verified");

async function loadPublicProfile() {
  try {
    if (!zuneId) throw new Error("QR Code haina ZUNE ID sahihi.");

    const { data, error } = await supabase.rpc("zune_get_public_profile_by_zune_id", {
      p_zune_id: zuneId
    });

    if (error) throw error;
    const profile = Array.isArray(data) ? data[0] : data;
    if (!profile) throw new Error("Wasifu huu umefichwa na mmiliki au akaunti haipo hai.");

    nameNode.textContent = profile.full_name || "Mtumiaji wa ZUNE";
    idNode.textContent = profile.zune_id;
    verifiedNode.hidden = profile.is_verified !== true;
  } catch (error) {
    console.error("ZUNE public profile:", error);
    nameNode.textContent = "Wasifu haupatikani";
    idNode.textContent = "";
    verifiedNode.hidden = true;
  }
}

loadPublicProfile();