import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.0";

const API_VERSION = "v1";
const ALLOWED_ROUTES = new Set(["/v1/health", "/v1/me", "/v1/services"]);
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

  let input: { route?: unknown };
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
  if (!ALLOWED_ROUTES.has(route)) {
    return respond({ ok: false, apiVersion: API_VERSION, requestId, error: { code: "ROUTE_NOT_FOUND", message: "This ZUNE API v1 route is not available." } }, 404);
  }

  let data: unknown;
  if (route === "/v1/health") {
    data = { service: "zune-api-gateway", status: "ok", version: API_VERSION, timestamp: new Date().toISOString() };
  } else if (route === "/v1/me") {
    const user = authData.user;
    const appMetadata = user.app_metadata || {};
    data = {
      id: user.id,
      email: user.email || null,
      role: typeof appMetadata.role === "string" ? appMetadata.role : null,
      authenticated: true,
    };
  } else {
    data = { services: serviceCatalog, note: "This is the service ownership registry; business-operation endpoints are being integrated in later phases." };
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
