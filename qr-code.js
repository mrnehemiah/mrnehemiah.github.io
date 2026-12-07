import { supabase } from "./supabase.js";
import QRCode from "https://esm.sh/qrcode@1.5.4";

const canvas = document.getElementById("zqr-canvas");
const status = document.getElementById("zqr-status");

async function init() {
  try {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!user) {
      location.replace("./index.html");
      return;
    }

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("zune_id,full_name")
      .eq("id", user.id)
      .single();
    if (error) throw error;
    if (!profile?.zune_id) throw new Error("ZUNE ID haijapatikana kwenye akaunti yako.");

    const publicUrl = new URL("./zune-public-profile.html", location.href);
    publicUrl.searchParams.set("name", profile.full_name || user.user_metadata?.full_name || "Mtumiaji wa ZUNE");
    publicUrl.searchParams.set("zune_id", profile.zune_id);

    await QRCode.toCanvas(canvas, publicUrl.toString(), {
      width: 280,
      margin: 2,
      errorCorrectionLevel: "H",
      color: { dark: "#10291f", light: "#ffffff" }
    });
    status.hidden = true;
  } catch (error) {
    console.error("ZUNE QR:", error);
    status.textContent = error?.message || "Imeshindikana kupakia QR Code. Tafadhali jaribu tena.";
    status.classList.add("zqr-only-error");
  }
}

init();