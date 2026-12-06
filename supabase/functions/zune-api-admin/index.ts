import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://mrnehemiah.github.io"]);
const baseHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
  "Cache-Control": "no-store",
};
function headers(origin: string | null) {
  return { ...baseHeaders, ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}), "Content-Type": "application/json; charset=utf-8" };
}
function reply(body: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(body), { status, headers: headers(origin) });
}
function getKey(groupedName: string, legacyName: string) {
  const legacy = Deno.env.get(legacyName);
  if (legacy) return legacy;
  const grouped = Deno.env.get(groupedName);
  if (grouped) {
    try { const keys = JSON.parse(grouped); if (keys.default) return keys.default; } catch { /* no usable key */ }
  }
  return "";
}
const routes = new Set([
  "/v1/health", "/v1/me", "/v1/services", "/v1/checkout/quote",
  "/v1/seller/overview", "/v1/delivery/driver/queue",
  "/v1/delivery/seller/queue", "/v1/delivery/buyer/tracking",
]);
const roles = new Set(["admin", "buyer", "vendor", "driver"]);

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(origin) });
  if (origin && !allowedOrigins.has(origin)) return reply({ error: "Origin not allowed." }, 403, origin);
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405, origin);
  const auth = req.headers.get("authorization") ?? "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) return reply({ error: "Authentication required." }, 401, origin);

  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const publishable = getKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
    const secret = getKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !publishable || !secret) return reply({ error: "Server configuration is incomplete." }, 500, origin);

    const authClient = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    const adminClient = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error: authError } = await authClient.auth.getUser(match[1]);
    if (authError || !user?.id) return reply({ error: "Invalid or expired session." }, 401, origin);

    const { data: profile, error: profileError } = await adminClient.from("profiles")
      .select("role,account_status,removed_at").eq("id", user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.role !== "admin" || profile.account_status !== "active" || profile.removed_at) {
      return reply({ error: "Admin Mkuu access required." }, 403, origin);
    }

    const raw = await req.text();
    if (raw.length > 16384) return reply({ error: "Request body exceeds 16 KB." }, 413, origin);
    let body: Record<string, unknown>;
    try { body = JSON.parse(raw); } catch { return reply({ error: "Invalid JSON body." }, 400, origin); }
    const action = typeof body.action === "string" ? body.action : "";
    const requestId = crypto.randomUUID();
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (action === "get_config") {
      const { data, error } = await adminClient.rpc("zune_api_admin_snapshot");
      if (error) throw error;
      return reply({ success: true, ...(data ?? {}) }, 200, origin);
    }

    if (reason.length < 5 || reason.length > 500) return reply({ error: "Sababu lazima iwe na herufi 5 hadi 500." }, 400, origin);

    let rpcArgs: Record<string, unknown>;
    if (action === "set_gateway_enabled") {
      if (typeof body.enabled !== "boolean") return reply({ error: "enabled lazima iwe true au false." }, 400, origin);
      rpcArgs = { p_action: action, p_enabled: body.enabled };
    } else if (action === "set_permission") {
      const route = String(body.route ?? "");
      const role = String(body.role ?? "");
      if (!routes.has(route) || !roles.has(role) || typeof body.enabled !== "boolean") {
        return reply({ error: "Route, role au permission si sahihi." }, 400, origin);
      }
      rpcArgs = { p_action: action, p_route: route, p_role: role, p_enabled: body.enabled };
    } else if (action === "set_rate_limit") {
      const route = String(body.route ?? "");
      const role = String(body.role ?? "");
      const max = Number(body.max_requests);
      const windowSeconds = Number(body.window_seconds);
      if (!routes.has(route) || !roles.has(role) || !Number.isInteger(max) || max < 1 || max > 10000 ||
          !Number.isInteger(windowSeconds) || windowSeconds < 1 || windowSeconds > 86400) {
        return reply({ error: "Rate limit values si sahihi." }, 400, origin);
      }
      rpcArgs = { p_action: action, p_route: route, p_role: role, p_max_requests: max, p_window_seconds: windowSeconds };
    } else {
      return reply({ error: "Unsupported API management action." }, 400, origin);
    }

    const { data, error } = await adminClient.rpc("zune_api_admin_mutate", {
      p_actor_id: user.id,
      p_action: action,
      p_route: rpcArgs.p_route ?? null,
      p_role: rpcArgs.p_role ?? null,
      p_enabled: rpcArgs.p_enabled ?? null,
      p_max_requests: rpcArgs.p_max_requests ?? null,
      p_window_seconds: rpcArgs.p_window_seconds ?? null,
      p_reason: reason,
      p_request_id: requestId,
      p_origin: origin ?? null,
    });
    if (error) throw error;
    return reply({ success: true, request_id: requestId, result: data }, 200, origin);
  } catch (error) {
    console.error("zune-api-admin error", error);
    return reply({ error: "API Management action failed. Hakuna uthibitisho wa mabadiliko." }, 500, origin);
  }
});
