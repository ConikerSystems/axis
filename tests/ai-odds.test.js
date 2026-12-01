/* The computer opponent's battle odds must match the real rules — run: node tests/ai-odds.test.js
   Each case is checked against an exact figure or the analyzer's simulation of the game's own
   combat code (tools/analyzer, 10,000 battles). Cases come from Joe's live game, 2026-12-01. */
const AI = require("../static/js/ai.js");

let passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log("  ok  " + name); }
  catch (e) { failed++; console.log("FAIL  " + name + " — " + e.message); }
}
const U = (spec) => Object.entries(spec).flatMap(([type, n]) => Array.from({ length: n }, () => ({ type, hits: 0 })));
const near = (got, want, tol, msg) => {
  if (Math.abs(got - want) > tol) throw new Error(`${msg}: expected ${want} ±${tol}, got ${got.toFixed(3)}`);
};
const N = 4000;

t("1 infantry attacks 1 infantry: captures 25% (exact)", () => {
  near(AI.estimate(U({ infantry: 1 }), U({ infantry: 1 }), true, N).win, 0.25, 0.03, "capture");
});
t("battleship vs destroyer: 414/441 = 93.9% (exact)", () => {
  near(AI.estimate(U({ battleship: 1 }), U({ destroyer: 1 }), false, N).win, 414 / 441, 0.02, "win");
});
t("sz5 round 5: UK ships + 4 fighters + bomber vs German fleet with 4 fighters on carriers ≈ 75%", () => {
  const att = U({ cruiser: 3, destroyer: 4, carrier: 2, fighter: 4, bomber: 1 });
  const def = U({ submarine: 6, destroyer: 1, carrier: 2, fighter: 4, transport: 1 });
  near(AI.estimate(att, def, false, N).win, 0.748, 0.05, "win");
});
t("sz5 round 5: UK ships alone ≈ 0.3% (the old estimator could not see this)", () => {
  const att = U({ cruiser: 3, destroyer: 4, carrier: 2 });
  const def = U({ submarine: 6, destroyer: 1, carrier: 2, fighter: 4, transport: 1 });
  near(AI.estimate(att, def, false, N).win, 0.003, 0.02, "win");
});
t("France: 3 inf, 1 art, 2 tanks vs 3 inf, 1 art ≈ 95%", () => {
  near(AI.estimate(U({ infantry: 3, artillery: 1, tank: 2 }), U({ infantry: 3, artillery: 1 }), true, N).win, 0.95, 0.03, "capture");
});
t("planes alone never capture a territory", () => {
  const r = AI.estimate(U({ fighter: 3, bomber: 1 }), U({ infantry: 1 }), true, 500);
  if (r.win !== 0) throw new Error("planes captured, win " + r.win);
});
t("planes can't sink subs without a destroyer: no win", () => {
  const r = AI.estimate(U({ fighter: 4 }), U({ submarine: 2 }), false, 500);
  if (r.win !== 0) throw new Error("planes beat subs, win " + r.win);
});
t("odds are repeatable (own generator, game dice untouched)", () => {
  const a = AI.estimate(U({ tank: 3 }), U({ infantry: 3 }), true, 300).win;
  const b = AI.estimate(U({ tank: 3 }), U({ infantry: 3 }), true, 300).win;
  if (a !== b) throw new Error(a + " vs " + b);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
