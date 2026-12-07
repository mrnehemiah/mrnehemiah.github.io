import test from "node:test";
import assert from "node:assert/strict";

import { answerZuneKnowledge, getZuneKnowledgeTopics } from "../zune-knowledge.js";
import { expandSwahiliTokens, getSwahiliSearchTokens, normalizeSwahiliQuery } from "../swahili-language.js";

test("the knowledge catalogue includes the core Marketplace workflows", () => {
  const topics = new Set(getZuneKnowledgeTopics("sw").map(item => item.topic));
  for (const topic of [
    "marketplace", "products", "categories", "brands", "orders", "payments",
    "delivery", "wallet", "wallet-topup", "wallet-transfer", "wallet-security", "wallet-withdrawal-status",
    "password-recovery", "withdrawals", "returns", "support-tickets", "reels"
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


test("password recovery questions route separately in Kiswahili and English", () => {
  assert.equal(answerZuneKnowledge("Nimesahau nenosiri langu", "sw")?.topic, "password-recovery");
  assert.equal(answerZuneKnowledge("How do I reset my password?", "en")?.topic, "password-recovery");
});

test("Wallet funding and transfer guidance disclose unfinished integrations", () => {
  const funding = answerZuneKnowledge("How do I add money to my ZUNE Wallet?", "en");
  assert.equal(funding?.topic, "wallet-topup");
  assert.match(funding.answer, /provider|webhook/i);

  const transfer = answerZuneKnowledge("How can I transfer money from my wallet to another wallet?", "en");
  assert.equal(transfer?.topic, "wallet-transfer");
  assert.match(transfer.answer, /server API|recipient verification/i);
});

test("Wallet security and withdrawal guidance do not claim unverified capabilities", () => {
  const security = answerZuneKnowledge("Are wallet PIN and biometrics active?", "en");
  assert.equal(security?.topic, "wallet-security");
  assert.match(security.answer, /server-side setup/i);

  const withdrawal = answerZuneKnowledge("Where can I see my withdrawal request status?", "en");
  assert.equal(withdrawal?.topic, "wallet-withdrawal-status");
  assert.match(withdrawal.answer, /Admin approval/i);
  assert.match(withdrawal.answer, /backend extension/i);
});

test("Google sign-in is not described as available without current repository evidence", () => {
  assert.equal(answerZuneKnowledge("How do I sign in with Google?", "en"), null);
});

test("unsupported Google authentication questions do not inherit generic checkout matches", () => {
  for (const question of [
    "How do I sign in with Google?",
    "Can I use Google to log in?",
    "Is Google OAuth available?"
  ]) {
    assert.equal(answerZuneKnowledge(question, "en"), null, question);
  }
  assert.equal(answerZuneKnowledge("How do I pay for my order?", "en")?.topic, "checkout");
});
