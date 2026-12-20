/* Board-read checks and screenshot tiles — run: node tests/readcheck.test.js */
const { loadPosition } = require("../tools/analyzer/position.js");
const { check, movedBetween } = require("../tools/readcheck.js");
const { tiles } = require("../tools/shot.js");
let passed = 0, failed = 0;
function t(name, fn) { try { fn(); passed++; console.log("  ok  " + name); } catch (e) { failed++; console.log("FAIL  " + name + " — " + e.message); if (process.env.V) console.log(e.stack); } }
function ok(v, msg) { if (!v) throw new Error(msg || "expected truthy"); }
const pos = (spec) => { const s = Object.assign({ side: "axis", round: 1, toMove: "germany" }, spec); return { spec: s, game: loadPosition(s).game, file: "x.json" }; };

t("a clean opening board has nothing to ask", () => {
  const r = check(pos({}), null);
  ok(r.ask.length === 0, r.ask.join("; "));
  ok(r.totals.germany.units > 50, "census counts units");
});
t("powers that moved between two boards follow the turn order", () => {
  const m = movedBetween(pos({ toMove: "germany" }), pos({ toMove: "japan" }));
  ok(m.has("germany") && m.has("uk") && m.has("japan") && !m.has("us") && !m.has("soviet"), [...m].join(","));
});
t("fighters at sea without a deck, and a War Report total that disagrees, go on the ASK list", () => {
  const a = pos({ toMove: "uk", units: { sz37: { japan: { carrier: 1, fighter: 3 } }, germany: { germany: { inf: 3 } }, russia: { soviet: { inf: 2 } } }, report: { germany: 5 } });
  const r = check(a, null);
  ok(r.ask.some(x => /3 fighters on 1 carrier/.test(x)), r.ask.join("; "));
  ok(r.ask.some(x => /War Report says 5/.test(x)), r.ask.join("; "));
});
t("a stack that grows for a power that has not moved is flagged; a loss is not", () => {
  const base = { units: { germany: { germany: { inf: 3 } }, russia: { soviet: { inf: 4 } }, india: { uk: { inf: 3 } } } };
  const prev = pos(Object.assign({ toMove: "germany" }, base));
  const grown = pos({ toMove: "uk", units: { germany: { germany: { inf: 3 } }, russia: { soviet: { inf: 6 } }, india: { uk: { inf: 3 } } } });
  const lost = pos({ toMove: "uk", units: { germany: { germany: { inf: 3 } }, russia: { soviet: { inf: 2 } }, india: { uk: { inf: 3 } } } });
  ok(check(grown, prev).ask.some(x => /Russia: soviet 4 inf → 6 inf/.test(x)), check(grown, prev).ask.join("; "));
  ok(!check(lost, prev).ask.length, check(lost, prev).ask.join("; "));
});
t("screenshot tiles cover the whole image and overlap", () => {
  const ts = tiles(2732, 2048, 4, 3);
  ok(ts.length === 12 && ts[0].box[0] === 0 && ts[0].box[1] === 0, "starts top left");
  const last = ts[11].box;
  ok(last[0] + last[2] >= 2731 && last[1] + last[3] >= 2047, "reaches bottom right: " + last);
  ok(ts[1].box[0] < ts[0].box[0] + ts[0].box[2], "neighbours overlap");
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
