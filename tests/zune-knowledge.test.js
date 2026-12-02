import test from "node:test";
import assert from "node:assert/strict";

import { answerZuneKnowledge, getZuneKnowledgeTopics } from "../zune-knowledge.js";
import { expandSwahiliTokens, getSwahiliSearchTokens, normalizeSwahiliQuery } from "../swahili-language.js";

test("the knowledge catalogue includes the core Marketplace workflows", () => {
  const topics = new Set(getZuneKnowledgeTopics("sw").map(item => item.topic));
  for (const topic of [
    "marketplace", "products", "categories", "brands", "orders", "payments",
    "delivery", "wallet", "withdrawals", "returns", "support-tickets", "reels"
  ]) {
    assert.ok(topics.has(topic), `missing knowledge topic: ${topic}`);
  }
});

test("Kiswahili normalization and common verb forms remain searchable", () => {
  assert.equal(normalizeSwahiliQuery("HABARI za asubuhi!"), "habari za asubuhi");
  assert.ok(expandSwahiliTokens("nimenunua").includes("nunua"));
  assert.deepEqual(getSwahiliSearchTokens("nimenunua simu"), ["nunua", "simu"]);
});

test("refund and cancellation questions outrank generic order wording", () => {
  assert.equal(answerZuneKnowledge("Nataka kurejesha oda", "sw")?.topic, "returns");
  assert.equal(answerZuneKnowledge("Cancel my order", "en")?.topic, "returns");
});

test("checkout questions outrank generic order wording", () => {
  assert.equal(answerZuneKnowledge("Nataka kulipia oda", "sw")?.topic, "checkout");
  assert.equal(answerZuneKnowledge("How do I pay for my order?", "en")?.topic, "checkout");
});

test("a new 'show me' request is not mistaken for a follow-up because it contains 'how'", () => {
  assert.equal(answerZuneKnowledge("Show me products", "en", "wallet")?.topic, "products");
  assert.equal(answerZuneKnowledge("How does it work?", "en", "wallet")?.topic, "wallet");
});

test("known Marketplace topics route in both languages and unknown text stays unmatched", () => {
  assert.equal(answerZuneKnowledge("ZUNE Reels ni nini?", "sw")?.topic, "reels");
  assert.equal(answerZuneKnowledge("How do I track my order?", "en")?.topic, "orders");
  assert.equal(answerZuneKnowledge("Oda yangu iko wapi?", "sw")?.topic, "orders");
  assert.equal(answerZuneKnowledge("zxqv blorpt", "sw"), null);
});

test("English product, brand and Marketplace terms are not mistaken for Swahili prefixes", () => {
  const terms = ["apple", "android", "mobile", "market", "wallet", "warranty", "nintendo", "account", "under"];
  assert.deepEqual(getSwahiliSearchTokens(terms.join(" ")), terms);
  assert.ok(!expandSwahiliTokens("Apple").includes("pple"));
});

test("common Kiswahili subject and tense prefixes still normalize known verb roots", () => {
  assert.deepEqual(
    getSwahiliSearchTokens("anapenda umependa mnapenda watapenda nimenunua"),
    ["penda", "penda", "penda", "penda", "nunua"]
  );
});

test("English brand and product tokens stay intact during synonym expansion", () => {
  const terms = ["Apple", "Android", "mobile", "market", "wallet", "warranty", "Nintendo", "account", "under", "Google", "iPhone"];
  const expanded = expandSwahiliTokens(terms.join(" ")).map(token => token.toLowerCase());
  for (const term of terms) {
    assert.ok(expanded.includes(term.toLowerCase()), `missing original English term: ${term}`);
  }
  for (const fragment of ["pple", "ndroid", "obile", "llet", "arranty", "intendo", "ccount", "nder"]) {
    assert.ok(!expanded.includes(fragment), `unexpected clipped English fragment: ${fragment}`);
  }
});
