import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.0";

const API_VERSION = "v1";
const ALLOWED_ROUTES = new Set(["/v1/health", "/v1/me", "/v1/services", "/v1/checkout/quote", "/v1/seller/overview", "/v1/delivery/driver/queue", "/v1/delivery/seller/queue", "/v1/delivery/buyer/tracking"]);
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

type ApiEnvelope = {
  ok: boolean;
  apiVersion: string;
  requestId: string;
  data?: unknown;
  error?: { code: string; message: string };
};

function respond(body: ApiEnvelope, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

const serviceCatalog = [
  { id: "marketplace", repository: "mrnehemiah/mrnehemiah.github.io", responsibilities: ["catalog-discovery", "store-discovery", "customer-orders", "customer-notifications"] },
  { id: "admin", repository: "mrnehemiah/admin", responsibilities: ["administration", "moderation", "system-controls", "audit-review"] },
  { id: "seller", repository: "mrnehemiah/zuneacts", responsibilities: ["seller-products", "seller-inventory", "seller-orders", "seller-analytics"] },
  { id: "delivery", repository: "mrnehemiah/Zune-delivery-", responsibilities: ["driver-workflow", "delivery-assignments", "tracking", "proof-of-delivery"] },
  { id: "account", repository: "mrnehemiah/zune-account-", responsibilities: ["authentication", "account-profile", "privacy-settings", "session-lifecycle"] },
];

Deno.serve(async (req: Request) => {
  const requestId = crypto.randomUUID();
  const startedAt = Date.now();

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") {
    return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "METHOD_NOT_ALLOWED", message: "Use POST for ZUNE API requests." } }, 405);
  }

  const contentLength = Number(req.headers.get("content-length") || "0");
  if (contentLength > 8192) {
    return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "PAYLOAD_TOO_LARGE", message: "Request body exceeds the 8 KB limit." } }, 413);
  }

  const authorization = req.headers.get("authorization") || "";
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";

  if (!tokenMatch || !supabaseUrl || !publishableKey) {
    return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "AUTH_REQUIRED", message: "A valid signed-in ZUNE session is required." } }, 401);
  }

  const client = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: authData, error: authError } = await client.auth.getUser(tokenMatch[1]);
  if (authError || !authData.user) {
    return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_SESSION", message: "Your session is invalid or has expired. Sign in again." } }, 401);
  }

  let input: { route?: unknown; params?: unknown };
  try {
    const raw = await req.text();
    if (raw.length > 8192) {
      return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "PAYLOAD_TOO_LARGE", message: "Request body exceeds the 8 KB limit." } }, 413);
    }
    input = JSON.parse(raw);
  } catch {
    return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } }, 400);
  }

  const route = typeof input.route === "string" ? input.route : "";
  const params = input.params === undefined ? {} : input.params;
  if (params === null || typeof params !== "object" || Array.isArray(params)) {
    return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_PARAMS", message: "Request parameters must be a JSON object." } }, 400);
  }
  const keys = Object.keys(params as Record<string, unknown>);
  const onlyKeys = (allowed: string[]) => keys.every((key) => allowed.includes(key));
  if (!ALLOWED_ROUTES.has(route)) {
    return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "ROUTE_NOT_FOUND", message: "This ZUNE API v1 route is not available." } }, 404);
  }

  let data: unknown;
  if (route === "/v1/health") {
    if (!onlyKeys([])) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_PARAMS", message: "This route does not accept parameters." } }, 400);
    data = { service: "zune-api-gateway", status: "ok", version: API_VERSION, timestamp: new Date().toISOString() };
  } else if (route === "/v1/me") {
    if (!onlyKeys([])) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_PARAMS", message: "This route does not accept parameters." } }, 400);
    const user = authData.user;
    const appMetadata = user.app_metadata || {};
    data = {
      id: user.id,
      email: user.email || null,
      role: typeof appMetadata.role === "string" ? appMetadata.role : null,
      authenticated: true,
    };
  } else if (route === "/v1/services") {
    if (!onlyKeys([])) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_PARAMS", message: "This route does not accept parameters." } }, 400);
    data = { services: serviceCatalog };
  } else if (route === "/v1/checkout/quote") {
    const p = params as Record<string, unknown>;
    if (!onlyKeys(["items", "address", "coupon_code"]) || !Array.isArray(p.items) || p.items.length < 1 || p.items.length > 50 || !p.address || typeof p.address !== "object" || Array.isArray(p.address) || (p.coupon_code !== undefined && typeof p.coupon_code !== "string")) {
      return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_PARAMS", message: "Checkout quote parameters are invalid." } }, 400);
    }
    const { data: result, error } = await client.rpc("zune_quote_checkout", { p_items: p.items, p_address: p.address, p_coupon_code: p.coupon_code ?? null });
    if (error) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "CHECKOUT_QUOTE_FAILED", message: "Unable to calculate the checkout quote. Check your basket, address and permissions." } }, 400);
    data = result;
  } else if (route === "/v1/seller/overview") {
    if (!onlyKeys([])) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_PARAMS", message: "This route does not accept parameters." } }, 400);
    const { data: result, error } = await client.rpc("zune_seller_dashboard_overview");
    if (error) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "SELLER_ACCESS_DENIED", message: "Seller overview is unavailable for this account." } }, 403);
    data = result;
  } else if (route === "/v1/delivery/driver/queue") {
    if (!onlyKeys([])) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_PARAMS", message: "This route does not accept parameters." } }, 400);
    const { data: result, error } = await client.rpc("zune_delivery_driver_queue");
    if (error) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "DRIVER_ACCESS_DENIED", message: "Driver queue is unavailable for this account." } }, 403);
    data = result;
  } else if (route === "/v1/delivery/seller/queue") {
    if (!onlyKeys([])) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_PARAMS", message: "This route does not accept parameters." } }, 400);
    const { data: result, error } = await client.rpc("zune_delivery_seller_queue");
    if (error) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "SELLER_ACCESS_DENIED", message: "Seller delivery queue is unavailable for this account." } }, 403);
    data = result;
  } else if (route === "/v1/delivery/buyer/tracking") {
    const p = params as Record<string, unknown>;
    if (!onlyKeys(["delivery_id"]) || typeof p.delivery_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.delivery_id)) {
      return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "INVALID_PARAMS", message: "A valid delivery_id is required." } }, 400);
    }
    const { data: result, error } = await client.rpc("zune_delivery_buyer_tracking", { p_delivery_id: p.delivery_id });
    if (error) return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "TRACKING_ACCESS_DENIED", message: "Tracking is unavailable for this order or account." } }, 403);
    data = result;
  } else {
    return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "ROUTE_NOT_FOUND", message: "This ZUNE API v1 route is not available." } }, 404);
  }

  console.info(JSON.stringify({
    event: "zune_api_request",
    request_id: requestId,
    route,
    status: 200,
    duration_ms: Date.now() - startedAt,
  }));

  return respond({ ok: true, apiVersion: API_VERSION, requestId, data });
});
