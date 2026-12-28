/* Battle scorecard — run: node tests/scorecard.test.js (made-up fights, no game data) */
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const { make, group, text } = require("../tools/scorecard.js");
let n = 0; const t = (name, f) => { f(); n++; console.log("  ✓ " + name); };
const rows = [make(["3", "germany", "west", "us", "take A", "6/22"], ["--land", "6"]), make(["3", "uk", "west", "them", "lose A", "16/6"], ["--land", "-6", "--about"]), make(["4", "japan", "pacific", "us", "walk in", "0/3"], [])];
t("sums losses, net, ratio and land by front", () => { const w = group(rows, "front").find(g => g.key === "west"); assert.deepStrictEqual([w.us, w.them, w.net, w.land, w.about], [22, 28, 6, 0, true]); assert.ok(Math.abs(w.ratio - 28 / 22) < 1e-9); });
t("no losses of ours gives no ratio, not infinity", () => { assert.strictEqual(group(rows, "front").find(g => g.key === "pacific").ratio, null); assert.ok(!/Infinity|NaN/.test(text(rows))); });
t("names the fights that cost us more", () => { const s = text(rows); assert.ok(s.includes("R3 lose A: 16/6")); assert.ok(!s.includes("- R3 take A")); assert.ok(s.includes("~28")); });
t("rejects a bad front, a bad count and a bad land value", () => { assert.throws(() => make(["3", "uk", "moon", "us", "x", "1/2"], [])); assert.throws(() => make(["3", "uk", "west", "us", "x", "12"], [])); assert.throws(() => make(["3", "uk", "west", "us", "x", "1/2"], ["--land"])); });
t("add then show from the command line, --from filters", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "aa-score-")); fs.mkdirSync(path.join(d, "g")); fs.writeFileSync(path.join(d, "g", "game.json"), "{}");
  const run = (...a) => execFileSync(process.execPath, [path.join(__dirname, "../tools/scorecard.js"), "g", ...a], { env: { ...process.env, AA_GAMES_DIR: d }, encoding: "utf8" });
  run("add", "1", "uk", "west", "them", "old", "9/1"); run("add", "2", "us", "pacific", "them", "new", "0/0", "--land", "-3");
  const s = run("show", "--from", "2"); assert.ok(s.includes("| pacific | 0 | 0 | 0 | – | -3 |") && !s.includes("old"));
});
console.log(`${n} passed`);
