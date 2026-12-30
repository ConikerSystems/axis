/* The edge check — run: node tests/edges.test.js (made-up boards, no game data) */
"use strict";
const assert = require("assert");
const { loadPosition } = require("../tools/analyzer/position.js");
const { edges, text } = require("../tools/edges.js");
let n = 0; const t = (name, f) => { f(); n++; console.log("  ✓ " + name); };
const board = (side, units, control = {}) => loadPosition({ side, toMove: "germany", round: 5, control, units }).game;
const own = { egypt: "germany", anglo_egyptian_sudan: "germany", french_equatorial_africa: "germany", libya: "germany", algeria: "germany", morocco: "germany" };
t("an empty one-point land next to our tank is listed, with a swing of 2", () => {
  const r = edges(board("axis", { french_equatorial_africa: { germany: { tank: 1 } } }, own), "axis");
  const x = r.take.find(y => y.id === "french_west_africa"); assert.ok(x && x.empty); assert.strictEqual(x.swing, 2); assert.deepStrictEqual(x.retake, []);
});
t("land held by more than --max units is left out", () => {
  const g = board("axis", { french_equatorial_africa: { germany: { tank: 1 } }, french_west_africa: { uk: { infantry: 3 } } }, own);
  assert.ok(!edges(g, "axis").take.some(y => y.id === "french_west_africa")); assert.ok(edges(g, "axis", 3).take.some(y => y.id === "french_west_africa"));
});
t("planes alone never take land", () => { const r = edges(board("axis", { french_equatorial_africa: { germany: { fighter: 2 } } }, own), "axis"); assert.ok(!r.take.some(y => y.id === "french_west_africa")); });
t("says who can take it back, and leaves the board as it was", () => {
  const g = board("axis", { anglo_egyptian_sudan: { germany: { tank: 1 } }, rhodesia: { uk: { infantry: 1 } }, italian_east_africa: { uk: { infantry: 1 } } }, own);
  const before = JSON.stringify([g.units, g.owner]); const x = edges(g, "axis").take.find(y => y.id === "italian_east_africa");
  assert.deepStrictEqual(x.retake, ["uk"]); assert.strictEqual(JSON.stringify([g.units, g.owner]), before);
});
t("our empty land beside an enemy is a leak, and the same board flips for the Allies", () => {
  const u = { rhodesia: { uk: { infantry: 1 } } }, c = { ...own, belgian_congo: "germany" };
  assert.ok(edges(board("axis", u, c), "axis").leak.some(y => y.id === "belgian_congo")); assert.ok(edges(board("allies", u, c), "allies").take.some(y => y.id === "belgian_congo"));
});
t("reports both gates", () => { const r = edges(board("axis", {}, { india: "japan" }), "axis"); assert.deepStrictEqual(r.gates.map(x => x.ours), [false, true]); assert.ok(/India OURS/.test(text(r))); });
console.log(`${n} passed`);
