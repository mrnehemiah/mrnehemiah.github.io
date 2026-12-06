import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("cart page uses an existing ZUNE icon and valid head markup", async () => {
  const html = await readFile(new URL("../cart.html", import.meta.url), "utf8");
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\.\/icon\.svg">/);
  assert.doesNotMatch(html, /\\\\n<\/head>/);
  assert.match(html, /<\/head>\s*<body>/);
  assert.match(html, /name="viewport"[^>]*viewport-fit=cover/);
});

test("cart page keeps a visible loading state and clears busy state after mount", async () => {
  const html = await readFile(new URL("../cart.html", import.meta.url), "utf8");
  assert.match(html, /<main id="cart-app" aria-busy="true">/);
  assert.match(html, /await mountStandaloneCart\(app\)/);
  assert.match(html, /finally\s*\{\s*app\.setAttribute\("aria-busy", "false"\)/);
  assert.match(html, /Rudi sokoni/);
});


test("notification categories consistently include order and social event aliases", async () => {
  const notifications = await readFile(new URL("../notifications.js", import.meta.url), "utf8");
  const bell = await readFile(new URL("../notification-bell.js", import.meta.url), "utf8");
  for (const source of [notifications, bell]) {
    assert.match(source, /new_order/);
    assert.match(source, /order_update/);
    assert.match(source, /wallet_transaction/);
    assert.match(source, /reel_comment/);
    assert.match(source, /coupon/);
  }
});


test("notification preview supports useful order, store, payment and delivery context", async () => {
  const source = await readFile(new URL("../notifications.js", import.meta.url), "utf8");
  for (const field of ["store_name", "seller_name", "buyer_name", "recipient_name", "payment_method", "payment_status", "delivery_status", "delivery_method", "seller_note", "reason"]) {
    assert.ok(new RegExp("\\b" + field + "\\s*:").test(source), `missing preview field mapping: ${field}`);
  }
  assert.match(source, /store_verification_approved/);
  assert.match(source, /store_verification_rejected/);
  assert.match(source, /order_update/);
});
