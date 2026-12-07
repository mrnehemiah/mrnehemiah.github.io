
import { supabase, unregisterZunePushToken } from "./supabase.js?v=jsdelivr-sdk-20261128";

/* =================================
   ZUNE AUTHENTICATION
================================= */

// Enforce the marketplace password policy before calling Supabase Auth.
// Supabase Auth remains the server-side authority for password validation.
function assertStrongPassword(value) {
  const password = String(value || "");
  const valid = password.length >= 8 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password) &&
    !/\s/.test(password);

  if (!valid) {
    throw new Error("Password must be at least 8 characters and include uppercase and lowercase letters, a number, and a symbol, with no spaces.");
  }
}


// Refuse application access when an account has been suspended or soft-deleted.
// This check complements Supabase Auth bans and database RLS; it is not the
// only authorization boundary.
async function assertActiveCustomer(user) {
  if (!user?.id) return user;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("account_status, removed_at, removal_type, role")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw error;
  if (
    String(profile?.role || "").toLowerCase() !== "admin" &&
    String(user?.app_metadata?.role || "").toLowerCase() !== "admin" &&
    profile?.account_status === "suspended" &&
    profile.removal_type === "temporary" &&
    !profile.removed_at
  ) {
    // Keep the authenticated session only so the app can show the reactivation
    // gate. The Marketplace itself must not render until the lifecycle RPC succeeds.
    return user;
  }
  if (!profile || (profile.account_status && profile.account_status !== "active") || profile.removed_at) {
    await supabase.auth.signOut({ scope: "local" });
    throw new Error("Akaunti hii imesimamishwa au imeondolewa kwa muda. Wasiliana na ZUNE Support au Admin.");
  }
  return user;
}

// SIGN UP

export async function registerCustomer(customer) {
  assertStrongPassword(customer?.password);
  const {
    firstName,
    middleName,
    lastName,
    phone,
    email,
    password
  } = customer;

  const fullName = [
    firstName,
    middleName,
    lastName
  ].join(" ").trim();

  const redirectURL = new URL(
    "./",
    window.location.href
  ).href;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,

    options: {
      emailRedirectTo: redirectURL,

      data: {
        first_name: firstName,
        middle_name: middleName,
        last_name: lastName,
        full_name: fullName,
        phone: phone,
        account_type: "buyer"
      }
    }
  });

  if (error) {
    throw error;
  }

  return data;
}


// LOGIN

export async function loginCustomer(email, password) {
  const { data, error } =
    await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });

  if (error) {
    throw error;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("account_status, removed_at, removal_type, role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    await supabase.auth.signOut({ scope: "local" });
    throw profileError;
  }

  // Permit sign-in only to reach the dedicated reactivation screen.
  if (profile && String(profile.role || "").toLowerCase() !== "admin" &&
      String(data.user?.app_metadata?.role || "").toLowerCase() !== "admin" &&
      profile.account_status === "suspended" && profile.removal_type === "temporary" &&
      !profile.removed_at) {
    return { ...data, accountNeedsReactivation: true };
  }

  await assertActiveCustomer(data.user);
  return data;
}


// FORGOT PASSWORD

export async function recoverPassword(email) {
  const redirectURL = new URL(
    "./",
    window.location.href
  ).href;

  const { data, error } =
    await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: redirectURL
      }
    );

  if (error) {
    throw error;
  }

  return data;
}


// GET CURRENT SESSION

export async function getCustomerSession() {
  const { data, error } =
    await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  if (data.session) {
    await assertActiveCustomer(data.session.user);
  }
  return data.session;
}


// GET CURRENT CUSTOMER

export async function getCurrentCustomer() {
  const { data, error } =
    await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  await assertActiveCustomer(data.user);
  return data.user;
}


// LOGOUT

export async function logoutCustomer() {
  try { await unregisterZunePushToken(); }
  catch (error) { console.warn("ZUNE push token cleanup:", error); }
  const { error } =
    await supabase.auth.signOut({ scope: "local" });

  if (error) {
    throw error;
  }
}


// AUTHENTICATION LISTENER

export function listenToAuthChanges(callback) {
  return supabase.auth.onAuthStateChange(
    (event, session) => {
      callback(event, session);
    }
  );
}
