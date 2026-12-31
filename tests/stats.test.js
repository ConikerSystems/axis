/* Progress stats — run: node tests/stats.test.js (made-up boards in a temp folder, no game data) */
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const { boards, tally, losses, normal, regions, check, report, REGIONS } = require("../tools/stats.js");
const { MAP } = require("../tools/analyzer/position.js");
let n = 0; const t = (name, f) => { f(); n++; console.log("  ✓ " + name); };
const base = { toMove: "germany", round: 3, units: { germany: { germany: { inf: 3, art: 1, fighter: 1 } }, japan: { japan: { inf: 2 } }, russia: { soviet: { inf: 4 } }, united_kingdom: { uk: { inf: 1, bomber: 1 } }, eastern_united_states: { us: { tank: 2, aaa: 1 } } } };
const later = { ...base, toMove: "uk", control: { egypt: "germany" }, bought: { germany: { inf: 2 } }, units: { ...base.units, germany: { germany: { inf: 4, fighter: 1 } } } };
t("every land with an IPC value is in exactly one region", () => {
  const all = Object.values(REGIONS).flat(); assert.strictEqual(new Set(all).size, all.length);
  const want = Object.keys(MAP.spaces).filter(s => MAP.spaces[s].ipc).sort(); assert.deepStrictEqual([...all].sort(), want);
});
t("pieces, value, attack and defense", () => { const x = tally(base, "axis"); assert.deepStrictEqual([x.pieces.germany, x.value.germany, x.attack.germany, x.defense.germany], [5, 23, 8, 12]); assert.deepStrictEqual([x.value.us, x.attack.us], [17, 6]); });
t("lost = before + bought - now, by piece", () => { assert.deepStrictEqual(losses({ infantry: 3, artillery: 1 }, { infantry: 4 }, normal({ inf: 2 })), { lost: { infantry: 1, artillery: 1 }, wrong: {} }); });
t("a board with more than it could have is flagged, not hidden", () => { assert.deepStrictEqual(losses({}, { tank: 1 }, {}).wrong, { tank: 1 }); assert.throws(() => normal({ zeppelin: 1 }), /unknown piece/); });
t("regions follow the owner", () => { assert.strictEqual(regions(tally(later, "axis"), ["germany", "japan"]).Africa[0] - regions(tally(base, "axis"), ["germany", "japan"]).Africa[0], 2); });
t("War Report check: none, match, mismatch", () => {
  assert.strictEqual(check(tally(base, "axis")), null);
  assert.deepStrictEqual(check(tally({ ...base, war_report: { attack: { germany: 8 } } }, "axis")), []);
  assert.deepStrictEqual(check(tally({ ...base, war_report: { attack: { germany: 9 } } }, "axis")), ["Germany attack power: War Report 9, our board 8"]);
});
t("played order, plans left out, and the printed summary", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "aa-stats-")), g = path.join(d, "g"); fs.mkdirSync(g);
  const w = (f, o) => fs.writeFileSync(path.join(g, f), JSON.stringify(o));
  w("game.json", { joe: "axis" }); w("r10-germany.json", { ...base, round: 10 }); w("r3-germany.json", base); w("r10-uk.json", { ...later, round: 10 }); w("r10-germany-end.json", base);
  assert.deepStrictEqual(boards(g).map(b => b.file), ["r3-germany.json", "r10-germany.json", "r10-uk.json"]);
  const s = execFileSync(process.execPath, [path.join(__dirname, "../tools/stats.js"), "g"], { env: { ...process.env, AA_GAMES_DIR: d }, encoding: "utf8" });
  assert.ok(s.includes("| Germany | 2 inf | 6 | 1 inf, 1 art | 7 |"), s); assert.ok(/won Egypt 2 \(\+2\)/.test(s), s); assert.ok(!/NaN|undefined/.test(s), s);
  fs.rmSync(d, { recursive: true });
});
console.log(`${n} passed`);
