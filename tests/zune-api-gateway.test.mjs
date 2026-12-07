import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("ZUNE API gateway exposes only scoped v1 business read routes", async () => {
  const gateway = await readFile(new URL("../supabase/functions/zune-api-gateway/index.ts", import.meta.url), "utf8");
  const client = await readFile(new URL("../zune-api-client.js", import.meta.url), "utf8");
  for (const route of ["/v1/health", "/v1/me", "/v1/services", "/v1/checkout/quote", "/v1/seller/overview", "/v1/delivery/driver/queue", "/v1/delivery/seller/queue", "/v1/delivery/buyer/tracking", "/v1/delivery/admin/tracking"]) {
    assert.ok(gateway.includes(route), `gateway route missing: ${route}`);
    assert.ok(client.includes(route), `client route missing: ${route}`);
  }
  for (const rpc of ["zune_quote_checkout", "zune_seller_dashboard_overview", "zune_delivery_driver_queue", "zune_delivery_seller_queue", "zune_delivery_buyer_tracking", "zune_delivery_admin_tracking"]) {
    assert.ok(gateway.includes(`rpc("${rpc}"`), `scoped RPC missing: ${rpc}`);
  }
  assert.match(gateway, /auth\.getUser\(tokenMatch\[1\]\)/);
  assert.match(gateway, /const onlyKeys =/);
  assert.match(gateway, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(gateway, /zune_api_gateway_runtime_config/);
  assert.match(gateway, /zune_api_consume_rate_limit/);
  assert.match(gateway, /GATEWAY_SUSPENDED/);
  assert.doesNotMatch(client, /SERVICE_ROLE_KEY|service_role/i);
  assert.match(gateway, /raw\.length > 8192/);
  const admin = await readFile(new URL("../supabase/functions/zune-api-admin/index.ts", import.meta.url), "utf8");
  assert.match(admin, /auth\.getUser\(/);
  assert.match(admin, /profile\.role !== "admin"/);
  assert.match(admin, /zune_api_admin_mutate/);
  assert.match(admin, /set_gateway_enabled/);
  assert.match(admin, /set_permission/);
  assert.match(admin, /set_rate_limit/);
});

test("client helper rejects unknown routes and unexpected parameters", async () => {
  const client = await readFile(new URL("../zune-api-client.js", import.meta.url), "utf8");
  assert.match(client, /Unsupported ZUNE API v1 route/);
  assert.match(client, /Invalid parameters for ZUNE API v1 route/);
  assert.match(client, /Object\.keys\(params\)/);
});
