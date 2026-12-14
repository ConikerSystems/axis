/* Capital watch, enemies-in-a-row, war trend and prediction ledger — run: node tests/siege.test.js
   Boards here are made up in the shape of game 2, round 23 (no game data is stored in the repo). */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const { loadPosition } = require("../tools/analyzer/position.js");
const { siege, report, level, chain, remaining, windowOrder, projected } = require("../tools/analyzer/siege.js");
const { exposed } = require("../tools/analyze.js");
const { trend } = require("../tools/trend.js");
const { score } = require("../tools/ledger.js");
let passed = 0, failed = 0;
const ok = (c, m) => { if (!c) throw new Error(m || "assertion failed"); };
const t = (n, f) => { try { f(); passed++; console.log("  ✓ " + n); } catch (e) { failed++; console.log("  ✗ " + n + "\n    " + e.message); } };

// Berlin 30 inf 2 fighters; UK by sea and air; a Soviet stack in Poland next door
const berlin = (over = {}) => loadPosition(Object.assign({ side: "axis", toMove: "uk", round: 23, phase: "purchase",
  control: { poland: "soviet" }, ipc: {}, units: {
    germany: { germany: { inf: 30, fighter: 2 } },
    united_kingdom: { uk: { inf: 12, tank: 4, fighter: 6, bomber: 2 } }, sz6: { uk: { transport: 8, cruiser: 2 } },
    poland: { soviet: { inf: 13, art: 5, tank: 4, fighter: 6 } },
    eastern_united_states: { us: { inf: 1 } }, japan: { japan: { inf: 5 } } } }, over)).game;

console.log("— enemies one after another —");
t("order of play: after Germany comes UK, US, then the Soviets", () => {
  const g = berlin();
  ok(windowOrder("axis", "germany").join() === "uk,us,soviet", windowOrder("axis", "germany").join());
  ok(remaining(g, "axis", "germany").join() === "uk,us,soviet", "from the UK turn: all three");
  g.turnIndex = 0; // Soviets to move, Germany right after
  ok(remaining(g, "axis", "germany").join() === "soviet", "from the Soviet turn: only the Soviets");
});
t("each attacker alone fails, together they take Berlin: --exposed says so", () => {
  const x = exposed(berlin(), "axis", 400), b = x.threats.filter(r => r.target === "germany");
  ok(b.length >= 2 && b.every(r => r.lose < 0.35), "alone: " + b.map(r => r.enemy + " " + r.lose).join(", "));
  const m = x.inARow.find(r => r.target === "germany");
  ok(m && m.order[0] === "uk" && m.order[m.order.length - 1] === "soviet", "in turn order");
  ok(m.r.hold < 0.2, "in a row holds only " + m.r.hold);
  ok(/same stacks hit by every enemy/.test(x.lines), "printed");
});
t("chain carries survivors and counts IPC once", () => {
  const g = berlin(), att = g.units.filter(u => u.space === "poland" && u.type !== "factory");
  const w = { desc: { target: "germany", attackers: att }, land: true };
  const def = Array.from({ length: 4 }, () => ({ type: "infantry", power: "germany" }));
  const r = chain(g, "germany", def, [w, w], 50, 1);
  ok(r.hold === 0 && r.takes[0] === 1 && r.takes[1] === 0, "first wave takes it, second never fights");
  ok(r.us === 12, "12 IPC lost, not more: " + r.us);
});

console.log("— capital watch —");
t("window 1 alarms when the row of attacks takes Berlin, and says how many infantry short", () => {
  const g = berlin(), s = siege(g, "axis", "germany", { trials: 200, windows: 1 });
  ok(level(s.rows[0], s.floor) === "ALARM", "hold " + s.rows[0].all.hold);
  ok(s.rows[0].need > 0, "short " + s.rows[0].need);
  ok(/ALARM.*BEFORE OUR NEXT TURN/.test(report(g, s)), "printed");
  const more = siege(g, "axis", "germany", { trials: 200, windows: 1, add: { infantry: s.rows[0].need + 4 } });
  ok(more.rows[0].all.hold >= 0.75, "adding them holds: " + more.rows[0].all.hold);
});
t("window 2 sees a stack two moves away that window 1 cannot", () => {
  // one German infantry each in Poland and Bulgaria stops the tank blitz: the Soviet army in Ukraine can't touch Berlin this turn
  const g = berlin({ control: { ukraine_s_s_r: "soviet" }, units: {
    germany: { germany: { inf: 12 } }, poland: { germany: { inf: 1 } }, bulgaria_romania: { germany: { inf: 1 } }, ukraine_s_s_r: { soviet: { inf: 30, art: 10, tank: 8 } },
    japan: { japan: { inf: 5 } }, united_kingdom: { uk: { inf: 1 } }, eastern_united_states: { us: { inf: 1 } } } });
  const s = siege(g, "axis", "germany", { trials: 100 });
  ok(s.rows[0].all.hold === 1, "window 1 holds");
  ok(s.rows[1].waves.some(w => w.power === "soviet"), "Soviets arrive in window 2");
  ok(s.rows[1].all.hold < 0.2, "window 2 " + s.rows[1].all.hold);
});
t("planes on a carrier out of reach stay with their fleet", () => {
  const g = berlin({ units: { germany: { germany: { inf: 12 } }, japan: { japan: { inf: 5 } }, united_kingdom: { uk: { inf: 1 } },
    russia: { soviet: { inf: 1 } }, sz55: { us: { carrier: 3, fighter: 6 } }, eastern_united_states: { us: { fighter: 2 } } } });
  ok(!projected(g, "us", "germany", 2).units.some(u => u.space === "sz55"), "Pacific carriers don't count over Berlin");
});
t("a small hole is WATCH, a hole bigger than a factory turn is ALARM", () => {
  const r = (window, hold, need) => ({ window, all: { hold }, need });
  ok(level(r(2, 0.9, 0), 0.8) === "ok" && level(r(2, 0.5, 6), 0.8) === "WATCH", "small");
  ok(level(r(2, 0.1, 14), 0.8) === "ALARM" && level(r(2, 0, null), 0.8) === "ALARM" && level(r(1, 0.7, 2), 0.8) === "ALARM", "big or now");
});

t("Joe as the Allies: Moscow faces Germany then Japan; Berlin's attackers are not counted as enemies", () => {
  const g = loadPosition({ side: "allies", toMove: "germany", phase: "purchase", control: { west_russia: "germany", kazakh_s_s_r: "japan" }, units: {
    russia: { soviet: { inf: 14 } }, west_russia: { germany: { inf: 8, art: 3, tank: 3 } }, kazakh_s_s_r: { japan: { inf: 7, art: 2, tank: 3 } },
    united_kingdom: { uk: { inf: 5 } }, eastern_united_states: { us: { inf: 5 } } } }).game;
  const r = siege(g, "allies", "russia", { trials: 300, windows: 1 }).rows[0];
  ok(r.order.join() === "germany,japan", r.order.join());
  ok(r.all.hold < Math.min(...r.waves.map(w => w.hold)), "in a row is worse than either alone");
});

console.log("— war trend —");
t("implied losses, trade ratio and the ratio needed to break even", () => {
  const R = (round, ax, al) => ({ round, v: { axis: ax, allies: al }, inc: { axis: 40, allies: 120 } });
  const x = trend([R(20, 800, 1200), R(21, 740, 1200), R(23, 700, 1200)], "axis");
  ok(x[1].lostUs === 100 && x[1].lostThem === 120 && Math.abs(x[1].ratio - 1.2) < 1e-9, JSON.stringify(x[1]));
  ok(x[1].need === 3, "need 3 to 1");
  ok(x[2].lostUs === undefined, "no losses claimed across a missing round");
});

console.log("— prediction ledger —");
t("battles and opponent moves are scored apart; skipped is never scored", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aa-ledger-"));
  fs.mkdirSync(path.join(dir, "g")); fs.writeFileSync(path.join(dir, "g", "game.json"), "{}");
  const tool = path.join(__dirname, "..", "tools", "ledger.js"), env = Object.assign({}, process.env, { AA_GAMES_DIR: dir });
  const run = (...a) => execFileSync("node", [tool, "g", ...a], { env, encoding: "utf8" });
  run("add", "1", "battle", "we win France", "99", "32/66"); run("add", "1", "move", "UK hits Poland", "20"); run("add", "2", "battle", "we hold India", "90");
  run("result", "1", "yes", "30/60"); run("result", "2", "yes", "surprise"); run("result", "3", "skipped");
  const s = score(JSON.parse(fs.readFileSync(path.join(dir, "g", "ledger.json"), "utf8")));
  ok(s.battle.n === 1 && s.battle.ipc.gotThem === 60, "battle"); ok(s.move.misses.length === 1 && s.skipped === 1, "move + skipped");
  ok(/Robert's moves/.test(run("score")), "prints");
  ok(spawnSync("node", [tool, "g", "add", "1", "battle", "x", "120"], { env }).status === 1, "refuses 120%");
  fs.rmSync(dir, { recursive: true });
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
