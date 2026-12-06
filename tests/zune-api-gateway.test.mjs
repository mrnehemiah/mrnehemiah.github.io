import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("ZUNE API gateway exposes only scoped v1 business read routes", async () => {
  const gateway = await readFile(new URL("../supabase/functions/zune-api-gateway/index.ts", import.meta.url), "utf8");
  const client = await readFile(new URL("../zune-api-client.js", import.meta.url), "utf8");
  for (const route of ["/v1/health", "/v1/me", "/v1/services", "/v1/checkout/quote", "/v1/seller/overview", "/v1/delivery/driver/queue", "/v1/delivery/seller/queue", "/v1/delivery/buyer/tracking"]) {
    assert.ok(gateway.includes(route), `gateway route missing: ${route}`);
    assert.ok(client.includes(route), `client route missing: ${route}`);
  }
  for (const rpc of ["zune_quote_checkout", "zune_seller_dashboard_overview", "zune_delivery_driver_queue", "zune_delivery_seller_queue", "zune_delivery_buyer_tracking"]) {
    assert.ok(gateway.includes(`rpc("${rpc}"`), `scoped RPC missing: ${rpc}`);
  }
  assert.match(gateway, /auth\.getUser\(tokenMatch\[1\]\)/);
  assert.match(gateway, /const onlyKeys =/);
  assert.doesNotMatch(gateway, /SERVICE_ROLE_KEY|service_role/i);
  assert.match(gateway, /raw\.length > 8192/);
});

test("client helper rejects unknown routes and unexpected parameters", async () => {
  const client = await readFile(new URL("../zune-api-client.js", import.meta.url), "utf8");
  assert.match(client, /Unsupported ZUNE API v1 route/);
  assert.match(client, /Invalid parameters for ZUNE API v1 route/);
  assert.match(client, /Object\.keys\(params\)/);
});
