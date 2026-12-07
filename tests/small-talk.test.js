import test from "node:test";
import assert from "node:assert/strict";

import { createSmallTalkResponder } from "../small-talk.js";

test("Kiswahili casual greetings accept common multi-word variations", () => {
  const reply = createSmallTalkResponder(() => "sw");
  assert.match(reply("Mambo vipi?"), /Poa kabisa|Salama kabisa|Niko fresh/);
  assert.match(reply("Poa tu"), /Poa kabisa|Salama kabisa|Niko fresh/);
});

test("Kiswahili thanks and afternoon greetings are recognized naturally", () => {
  const reply = createSmallTalkResponder(() => "sw");
  assert.match(reply("Asante sana"), /Karibu sana|Usijali kabisa/);
  assert.match(reply("Habari za mchana"), /Habari za mchana/);
});

test("English casual greetings, thanks and goodbyes accept common variations", () => {
  const reply = createSmallTalkResponder(() => "en");
  assert.match(reply("What's up?"), /Doing great|All good/);
  assert.match(reply("Thanks a lot"), /very welcome|Anytime/);
  assert.match(reply("See you later"), /Goodbye|Take care/);
});

test("small-talk matching does not capture Marketplace search requests", () => {
  const reply = createSmallTalkResponder(() => "sw");
  assert.equal(reply("Natafuta simu"), null);
  assert.equal(reply("Nataka kufuatilia oda yangu"), null);
});
