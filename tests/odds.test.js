/* odds command — run: node tests/odds.test.js
   One row per option: win %, IPC lost each side with a spread, net, and the chained counter. */
const path = require("path");
const { odds, report, parseForce } = require("../tools/odds.js");
let passed = 0, failed = 0;
function t(name, fn) { try { fn(); passed++; console.log("  ok  " + name); } catch (e) { failed++; console.log("FAIL  " + name + " — " + e.message); if (process.env.V) console.log(e.stack); } }
function ok(v, msg) { if (!v) throw new Error(msg || "expected truthy"); }
const near = (x, y, tol) => Math.abs(x - y) <= tol;

t("reads forces in shorthand", () => {
  const f = parseForce("6 inf, 2 art 3 ftr 1 bb 2x cv");
  ok(f.infantry === 6 && f.artillery === 2 && f.fighter === 3 && f.battleship === 1 && f.carrier === 2, JSON.stringify(f));
});
t("1 inf vs 1 inf is the textbook 25% (attacker needs a land unit left)", () => {
  // per round: A hits 1/6, D hits 2/6. P(A wins) = (1/6 * 4/6) / (1 - 5/6 * 4/6) = 0.25
  const [r] = odds({ attack: "1 inf", defense: "1 inf", trials: 20000 });
  ok(near(r.win, 0.25, 0.015), "win " + r.win);
});
t("more attackers never lowers the odds; spread and range are reported", () => {
  const rows = odds({ attack: "3 inf 3 tank / 3 inf 3 tank 2 ftr / 6 inf 3 tank 2 ftr", defense: "4 inf 1 ftr", trials: 3000 });
  ok(rows.length === 3 && rows[0].win < rows[1].win && rows[1].win <= rows[2].win, rows.map(r => r.win).join(" "));
  ok(rows[0].us.sd > 0 && rows[0].net.p10 < rows[0].net.p90, "spread");
  ok(near(rows[0].net.avg, rows[0].them.avg - rows[0].us.avg, 0.01), "net = them - us");
});
t("sea battle: Pearl Harbor J1 matches the opening study (67%)", () => {
  const [r] = odds({ attack: "1 ca 1 cv 2 ftr 1 bomber", defense: "1 cv 1 ftr 1 sub 1 dd", sea: true, as: "japan", vs: "us", trials: 6000 });
  ok(near(r.win, 0.67, 0.04), "win " + r.win);
});
t("the counter: a sure win that cannot be held nets negative", () => {
  const [r] = odds({ attack: "8 inf 4 tank 2 ftr", defense: "6 inf", ipc: 4, stay: "3 inf", then: ["12 inf 4 art 4 ftr"], trials: 2000 });
  ok(r.win > 0.99 && r.then.hold < 0.1, `win ${r.win} hold ${r.then.hold}`);
  ok(r.net.avg > 0 && r.total.net.avg < r.net.avg, "counter costs");
  ok(r.total.us.avg > r.us.avg, "total loss includes the counter");
});
t("defending against enemies in a row is worse than against the first alone", () => {
  const [r] = odds({ attack: "10 inf 3 art 5 ftr", defense: "12 inf 2 tank 4 ftr", defend: true, then: ["4 inf 4 ftr"], trials: 2000 });
  ok(r.mode === "defend" && r.then.hold < r.win, `first ${r.win} row ${r.then.hold}`);
});
t("one-two punch: a second power attacking the leftovers raises the win, reinforcements lower it", () => {
  const base = { attack: "8 inf 6 tank 3 ftr", defense: "14 inf 4 art 3 ftr 1 aa", trials: 2500 };
  const [a] = odds(base), [b] = odds(Object.assign({ follow: ["4 tank 4 ftr 1 bomber"] }, base));
  const [c] = odds(Object.assign({ follow: ["4 tank 4 ftr 1 bomber"], reinforce: "4 ftr" }, base));
  ok(b.follow.win > a.win + 0.1, `alone ${a.win} both ${b.follow.win}`);
  ok(c.follow.win < b.follow.win, `reinforced ${c.follow.win}`);
  ok(b.total.us.avg > a.us.avg && b.total.them.avg > a.them.avg, "losses add up");
});
t("--pos takes the other side from the board", () => {
  const [r] = odds({ attack: "22 inf 1 art 5 tank 4 ftr", pos: path.join(__dirname, "fixtures/baltic-g15.json"), at: "baltic", as: "germany", trials: 500 });
  ok(r.defenseIPC > 0 && r.win > 0.9, `${r.defense} ${r.win}`);
});
t("report is one short table", () => {
  const s = report(odds({ attack: "3 inf 1 tank", defense: "2 inf", trials: 300 }));
  ok(/WIN/.test(s) && /NET/.test(s) && s.split("\n").length <= 8, s);
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
