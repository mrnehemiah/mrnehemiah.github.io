import "./seller-account-state.js?v=20261212-1";
// Shared account preferences stored per user in public.privacy_preferences.
// RLS on the table limits reads and writes to auth.uid() = user_id.
export async function loadAccountPreferences(supabase, userId) {
  if (!userId) throw new Error("A signed-in user is required.");
  const { data, error } = await supabase
    .from("privacy_preferences")
    .select("preferences")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data?.preferences && typeof data.preferences === "object" && !Array.isArray(data.preferences)
    ? data.preferences
    : {};
}

export async function saveAccountPreferenceSection(supabase, userId, section, patch) {
  if (!userId) throw new Error("A signed-in user is required.");
  if (!section || !patch || typeof patch !== "object" || Array.isArray(patch)) {
    throw new Error("Invalid preference update.");
  }
  const current = await loadAccountPreferences(supabase, userId);
  const currentSection = current[section] && typeof current[section] === "object" && !Array.isArray(current[section])
    ? current[section]
    : {};
  const preferences = {
    ...current,
    [section]: { ...currentSection, ...patch }
  };
  const { error } = await supabase
    .from("privacy_preferences")
    .upsert({
      user_id: userId,
      preferences,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
  if (error) throw error;
  return preferences;
}
