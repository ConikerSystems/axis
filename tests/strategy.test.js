/* The strategy search — run: node tests/strategy.test.js (made-up boards, no game data) */
"use strict";
const assert = require("assert");
const { loadPosition, MAP, SIDES } = require("../tools/analyzer/position.js");
const { strategy, quick, charge, EMPTY } = require("../tools/analyzer/strategy.js");
const { report } = require("../tools/strategy.js");
const { odds } = require("../tools/odds.js");
let n = 0; const t = (name, f) => { f(); n++; console.log("  ✓ " + name); };
// every Allied land the board does not mention is full, so only the land under test can be taken
const full = (units, control, open) => { const u = { ...units }; for (const [id, s] of Object.entries(MAP.spaces)) if (!s.sea && s.owner && !s.impassable && !u[id] && !open.includes(id) && SIDES[control[id] || s.owner] === "allies") u[id] = { [control[id] || s.owner]: { infantry: 12 } }; return u; };
const go = (part, control = {}, opt = {}) => { const units = full(part, control, opt.open || []); return run(units, control, opt); };
const run = (units, control, opt) => strategy(loadPosition({ side: "axis", toMove: "germany", round: 5, control, units }).game, "axis", { rounds: 3, ...opt });
const taken = (r) => r.plan.flatMap(c => c.taken);
const pacific = { sz62: { japan: { transport: 2, carrier: 1, fighter: 2, destroyer: 1 } }, japan: { japan: { infantry: 12, artillery: 1 } }, western_australia: { uk: { infantry: 1 } } };
t("fast odds agree with the real battle rules", () => {
  for (const [a, d] of [[{ infantry: 3, artillery: 1, fighter: 2 }, { infantry: 2 }], [{ infantry: 4, tank: 2 }, { infantry: 4, artillery: 1 }], [{ infantry: 2 }, { infantry: 2 }]])
    assert.ok(Math.abs(quick(a, d).win - odds({ attack: [a], defense: [d], trials: 3000 })[0].win) < 0.1);
});
t("sails more than one turn to reach land", () => { const r = go(pacific); assert.ok(r.plan.some(c => c.src.ships && c.steps.some(s => s.kind === "sail") && c.taken.length), JSON.stringify(taken(r))); });
t("a plan never uses the same unit, ship or land twice", () => {
  const r = go(pacific); let led = EMPTY(); for (const c of r.plan) { led = charge(r.B, r.o, led, c); assert.ok(led); }
  assert.strictEqual(new Set(taken(r)).size, taken(r).length);
});
t("a weight on Russian land makes the search prefer it", () => {
  const u = { manchuria: { japan: { infantry: 1 } }, anhwei: { japan: {} } }, c = { szechwan: "japan", kwangtung: "japan", yunnan: "japan", anhwei: "japan", sinkiang: "japan" };
  assert.ok(taken(go(u, c, { weights: { soviet: 3 }, open: ["buryatia_s_s_r", "soviet_far_east", "yakut_s_s_r"] })).some(x => ["buryatia_s_s_r", "soviet_far_east", "yakut_s_s_r"].includes(x)));
});
t("reserved planes are not spent on an attack", () => {
  const u = { caucasus: { germany: { infantry: 2 }, japan: { fighter: 2 } }, szechwan: { japan: { infantry: 3 } }, kazakh_s_s_r: { soviet: { infantry: 2 } } }, c = { caucasus: "germany", szechwan: "japan" };
  const r = go(u, c, { reserve: [{ power: "japan", space: "caucasus", fighter: 2 }] }); assert.ok(!r.fly.some(f => f.sp === "caucasus" && f.p === "japan"));
});
t("a capital under threat keeps its men", () => {
  const r = go({ germany: { germany: { infantry: 6 } }, france: { uk: { infantry: 12, artillery: 4, tank: 4 } } }, { france: "uk" }); assert.ok(!r.plan.some(c => c.src.space === "germany" && !c.src.buy));
});
t("--keep holds a place, and the report prints", () => {
  const r = go(pacific, {}, { keep: ["sz62"] }); assert.ok(!r.plan.some(c => c.src.space === "sz62")); assert.ok(/What it adds/.test(report(go(pacific), 5, 200)));
});
console.log(`${n} passed`);
