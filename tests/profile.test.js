/* defense profile comparison — run: node tests/profile.test.js */
const { compare, remove } = require("../tools/profile.js");
let passed = 0, failed = 0;
function t(name, fn) { try { fn(); passed++; console.log("  ok  " + name); } catch (e) { failed++; console.log("FAIL  " + name + " — " + e.message); } }
function ok(v, msg) { if (!v) throw new Error(msg || "expected truthy"); }
const ORDER = ["submarine", "destroyer", "fighter", "carrier", "cruiser", "battleship"];
const side = (n, o = {}) => ({ n: { ...n }, damaged: 0, order: ORDER, singleHitFirst: true, ...o });
const notSub = (t) => t !== "submarine";
const find = (rows, name, save, dive) => rows.find(r => r.name === name && r.saveLastDestroyer === save && r.submergeWithFleet === dive);
const US = { battleship: 1, submarine: 6, fighter: 3, bomber: 1 }, JP = { battleship: 2, carrier: 2, destroyer: 2, submarine: 7, fighter: 4 };

t("the free battleship hit goes first and costs no unit", () => {
  const s = side({ battleship: 1, submarine: 2 }); remove(s, 1, () => true, false);
  ok(s.damaged === 1 && s.n.submarine === 2 && s.n.battleship === 1);
});
t("plane hits that cannot land on subs take a destroyer, then a fighter", () => {
  const s = side({ submarine: 5, destroyer: 1, fighter: 2 }); remove(s, 2, notSub, true);
  ok(s.n.submarine === 5 && s.n.destroyer === 0 && s.n.fighter === 1, JSON.stringify(s.n));
});
t("save last destroyer keeps ONE, only while enemy subs live, and it dies when nothing else is left", () => {
  const a = side({ destroyer: 2, fighter: 2 }, { saveLastDestroyer: true }); remove(a, 2, notSub, true);
  ok(a.n.destroyer === 1 && a.n.fighter === 1, JSON.stringify(a.n));
  const b = side({ destroyer: 1, fighter: 1 }, { saveLastDestroyer: true }); remove(b, 1, notSub, false);
  ok(b.n.destroyer === 0 && b.n.fighter === 1);
  const c = side({ destroyer: 1 }, { saveLastDestroyer: true }); remove(c, 1, notSub, true);
  ok(c.n.destroyer === 0);
});
t("submerging with the fleet saves the subs and weakens the fleet; an enemy destroyer stops it", () => {
  const r = compare(US, JP, { trials: 3000 }), stay = find(r, "fighter, carrier", false, false), dive = find(r, "fighter, carrier", false, true);
  ok(dive.lost.submarine === 0 && dive.hold < stay.hold - 0.2, `${dive.hold} ${stay.hold}`);
  const q = compare({ ...US, destroyer: 8 }, JP, { trials: 3000 });
  ok(find(q, "fighter, carrier", false, true).lost.submarine > 1);
});
t("carriers first strands fighters unless there is land beside them", () => {
  const sea = find(compare(US, JP, { trials: 3000 }), "carrier, fighter", false, false), land = find(compare(US, JP, { trials: 3000, land: true }), "carrier, fighter", false, false);
  ok(sea.stranded > 1 && land.stranded === 0 && land.us < sea.us - 10, `${sea.us} ${land.us}`);
});
t("our transports are lost only when the fleet is", () => {
  const r = compare(US, { ...JP, transport: 2 }, { trials: 2000 });
  for (const x of r) ok(Math.abs(x.lost.transport - 2 * (1 - x.hold)) < 1e-9);
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
