/* Position analyzer tests — run: node tests/analyzer.test.js
   Checks the Monte Carlo odds against battles whose odds are known exactly, that the
   analyzer never runs a house rule, and that position files load as transcribed. */
const { loadPosition, resolveSpace, STANDARD_OPTIONS } = require("../tools/analyzer/position.js");
const { simulate } = require("../tools/analyzer/sim.js");
const { attackReach } = require("../tools/analyzer/reach.js");

let passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log("  ok  " + name); }
  catch (e) { failed++; console.log("FAIL  " + name + " — " + e.message); if (process.env.V) console.log(e.stack); }
}
function ok(v, msg) { if (!v) throw new Error(msg || "expected truthy"); }
function near(a, b, tol, msg) { if (Math.abs(a - b) > tol) throw new Error(`${msg || ""} expected ${b}±${tol}, got ${a}`); }

const pos = (units, extra) => loadPosition(Object.assign({ side: "allies", toMove: "germany", units }, extra || {})).game;
const at = (g, space, type) => g.units.filter(u => u.space === space && u.type === type);

console.log("— exact odds —");
t("1 infantry attacks 1 infantry: attacker 1/4, mutual 1/8, defender 5/8", () => {
  const g = pos({ poland: { germany: { inf: 1 } }, west_russia: { soviet: { inf: 1 } } });
  const r = simulate(g, { target: "west_russia", attackers: at(g, "poland", "infantry") }, { trials: 20000 });
  near(r.attackerWins, 0.25, 0.015, "attacker");
  near(r.mutualDestruction, 0.125, 0.012, "mutual");
  near(r.defenderHolds, 0.625, 0.015, "defender");
});
t("artillery lifts one infantry to 2: inf+art vs 1 inf is better than 2 inf", () => {
  const g = pos({ poland: { germany: { inf: 2, art: 1 } }, west_russia: { soviet: { inf: 1 } } });
  const ia = simulate(g, { target: "west_russia", attackers: at(g, "poland", "infantry").slice(0, 1).concat(at(g, "poland", "artillery")) }, { trials: 10000 });
  const ii = simulate(g, { target: "west_russia", attackers: at(g, "poland", "infantry") }, { trials: 10000 });
  ok(ia.captured > ii.captured + 0.05, `inf+art ${ia.captured} vs 2 inf ${ii.captured}`);
  ok(ia.math.attacker.rows.some(r => r.unit === "infantry+artillery" && r.value === 2), "supported infantry shown at 2");
});
t("fighter vs a lone AA gun: survives AA 5/6, never captures (planes can't take land)", () => {
  const g = pos({ ukraine: { germany: { fighter: 1 } }, belorussia: { soviet: { aa: 1 } } }, { control: { belorussia: "soviet" } });
  const r = simulate(g, { target: "belorussia", attackers: at(g, "ukraine_s_s_r", "fighter") }, { trials: 20000 });
  near(r.attackerWins, 5 / 6, 0.012, "fighter survives");
  ok(r.captured === 0, "air alone never captures");
});
t("battleship takes two hits: 1 battleship beats 1 destroyer far more often than a cruiser does", () => {
  const g = pos({ sz5: { germany: { bb: 1, cruiser: 1 } }, sz6: { uk: { dd: 1 } } });
  const bb = simulate(g, { target: "sz6", attackers: at(g, "sz5", "battleship") }, { trials: 10000 });
  const ca = simulate(g, { target: "sz6", attackers: at(g, "sz5", "cruiser") }, { trials: 10000 });
  // exact (Markov chain): battleship 4 vs destroyer 2, 2 hit points = 414/441; cruiser 3 vs 2 = 1/2
  near(bb.attackerWins, 414 / 441, 0.015, "battleship");
  near(ca.attackerWins, 0.5, 0.02, "cruiser");
  ok(bb.math.attacker.hitPoints === 2, "battleship counted as 2 hit points");
});
t("planes can't hit a sub without a destroyer: 2 fighters vs 1 sub never win", () => {
  const g = pos({ united_kingdom: { uk: { fighter: 2 } }, sz6: { germany: { sub: 1 } } }, { toMove: "uk" });
  const r = simulate(g, { target: "sz6", attackers: at(g, "united_kingdom", "fighter") }, { trials: 2000 });
  ok(r.attackerWins === 0, "fighters can't sink the sub alone");
});
t("loaded transport attacked alone: defenseless, cargo lost with it", () => {
  const g = pos({ sz5: { germany: { transport: [["inf", "tank"]] } }, sz6: { uk: { dd: 1 } } }, { toMove: "uk" });
  const r = simulate(g, { target: "sz5", attackers: at(g, "sz6", "destroyer") }, { trials: 500 });
  ok(r.attackerWins === 1, "always wins");
  ok(r.expAttackerLoss === 0, "cargo never fires");
});

t("mixed hit types are never wasted: 6 subs + 1 destroyer vs 7 destroyers is close to even", () => {
  // all units fire at 2 on both sides; the attacker's sub hits and destroyer hits are
  // assigned in two batches — the second batch must not land on a ship already sunk
  const g = pos({ sz52: { japan: { sub: 6, dd: 1 } }, sz53: { us: { dd: 7 } } }, { toMove: "japan" });
  const r = simulate(g, { target: "sz53", attackers: g.units.filter(u => u.space === "sz52") }, { trials: 8000 });
  near(r.attackerWins, 0.49, 0.03, "attacker");
});

console.log("— standard rules only —");
t("house rules forced off even if a position file asks for them", () => {
  const g = loadPosition({ side: "axis", toMove: "us", options: { superBomber: true, aiLevel: "hard" } }).game;
  for (const [k, v] of Object.entries(STANDARD_OPTIONS)) ok(g.options[k] === v, `${k} is ${g.options[k]}`);
  ok(!g.units.some(u => u.super || u.type === "superbomber"), "no super units");
});

console.log("— position loading —");
t("names, shorthand and cargo resolve", () => {
  ok(resolveSpace("Sea Zone 17") === "sz17" && resolveSpace("sz 17") === "sz17" && resolveSpace("17") === "sz17");
  ok(resolveSpace("Karelia") === "karelia_s_s_r" && resolveSpace("West Russia") === "west_russia");
  const g = pos({ sz6: { uk: { transport: [["inf", "tank"], []], carrier: 1, fighter: 3 } } }, { toMove: "uk" });
  ok(at(g, "sz6", "transport").length === 2, "two transports");
  ok(g.units.filter(u => u.onTransport).length === 2, "two units aboard");
  ok(g.units.filter(u => u.onCarrier).length === 2, "two fighters seated on one carrier");
});
t("bad transcription is refused: tank at sea, battleship on land, overloaded transport", () => {
  let n = 0;
  for (const units of [{ sz6: { uk: { tank: 1 } } }, { egypt: { uk: { bb: 1 } } }, { sz6: { uk: { transport: [["tank", "tank"]] } } }])
    try { pos(units); } catch (e) { n++; }
  ok(n === 3, `refused ${n}/3`);
});
t("control changes move factory ownership and income", () => {
  const g = pos({ karelia: { germany: { inf: 1 } } }, { control: { karelia: "germany" } });
  ok(g.owner.karelia_s_s_r === "germany", "Karelia German");
  ok(g.units.find(u => u.type === "factory" && u.space === "karelia_s_s_r").power === "germany", "factory changes hands");
});

console.log("— reach —");
t("opening position: Germany can reach Karelia, the Soviets can reach West Russia", () => {
  const g = loadPosition({ side: "allies", toMove: "soviet" }).game;
  ok(attackReach(g, "germany").has("karelia_s_s_r"), "Germany → Karelia");
  ok(attackReach(g, "soviet").has("west_russia"), "Soviet → West Russia");
  const ber = attackReach(g, "soviet").get("germany");
  ok(!ber || !ber.direct.some(u => u.type === "infantry" || u.type === "tank"), "no Soviet land unit reaches Berlin in one move");
});

console.log("— end-of-turn exposure —");
t("lone transports in sz62: the Szechwan US fighter reaches (lands in Soviet Buryatia) and --exposed lists it", () => {
  const { exposed } = require("../tools/analyze.js");
  const g = loadPosition({ side: "axis", toMove: "japan", units: {
    sz62: { japan: { transport: 2 } }, szechwan: { us: { fighter: 1 } }, buryatia: { soviet: { inf: 1 } } } }).game;
  const e = attackReach(g, "us").get("sz62");
  ok(e && e.direct.some(u => u.type === "fighter" && u.space === "szechwan"), "US fighter reaches sz62");
  const x = exposed(g, "axis", 200);
  const row = x.threats.find(r => r.target === "sz62" && r.enemy === "us");
  ok(row && row.lose > 0.99, "sz62 listed, transports lost");
  ok(/Sea Zone 62 \| 2 transport \| United States/.test(x.lines), "table row shown");
});

t("carrier seats are per carrier (game 2, J17): only the sz62 carrier reaches sz36, so 2 Manchuria fighters, not 5", () => {
  const g = loadPosition({ side: "axis", toMove: "japan",
    control: { burma: "japan", french_indo_china_thailand: "japan", malaya: "japan", manchuria: "us", kiangsu: "us" },
    units: {
      sz36: { japan: { destroyer: 1 } },
      sz62: { us: { carrier: 1, fighter: 2, battleship: 1 } },
      sz57: { us: { carrier: 1, fighter: 2 } },
      manchuria: { us: { fighter: 5, bomber: 2 } },
      french_indo_china_thailand: { japan: { inf: 1 } }, malaya: { japan: { inf: 1 } } } }).game;
  const e = attackReach(g, "us").get("sz36");
  const n = (sp, t) => e.direct.filter(u => u.space === sp && u.type === t).length;
  ok(n("manchuria", "fighter") === 2, "Manchuria fighters: " + n("manchuria", "fighter"));
  ok(n("sz62", "fighter") === 2, "carrier's own fighters land on land");
  ok(n("manchuria", "bomber") === 2, "bombers fly home");
  ok(n("sz57", "fighter") === 0, "sz57 too far");
});

console.log("— a hold is not enough —");
t("Baltic, UK R15 (game 2): 93% hold but half the stack gone reads COSTLY HOLD, and a quarter more attackers shows it falling", () => {
  const { defenseVerdict } = require("../tools/analyzer/sim.js");
  const g = loadPosition({ side: "axis", toMove: "uk", units: {
    baltic_states: { germany: { inf: 12, art: 1, tank: 8 } },
    karelia_s_s_r: { uk: { inf: 2, tank: 2, fighter: 4, bomber: 1 } },
    sz5: { uk: { cruiser: 1 } } }, control: { karelia_s_s_r: "uk" } }).game;
  const att = g.units.filter(u => u.space === "karelia_s_s_r");
  const L = (n, type) => Array.from({ length: n }, () => ({ type, power: "uk" }));
  const amphib = [{ zone: "sz5", cargo: L(5, "infantry").concat(L(1, "artillery"), L(2, "tank")) }];
  const ool = ["aaa", "infantry", "artillery", "bomber", "tank", "fighter"];
  const r = simulate(g, { target: "baltic_states", attackers: att, amphib }, { trials: 3000, seed: 3, oolDefend: ool });
  const v = defenseVerdict(r);
  ok(v.hold > 0.88, "holds ~93%: " + v.hold);
  ok(v.verdict === "COSTLY HOLD", "verdict " + v.verdict + " (lose " + r.expDefenderLoss.toFixed(0) + " of " + r.defenderTUV + ")");
  ok(r.defLossBad > r.expDefenderLoss, "bad case above the average");
  // what really attacked: 3 infantry, 1 artillery, 1 fighter more
  const real = simulate(g, { target: "baltic_states", attackers: att.concat(L(3, "infantry"), L(1, "artillery"), L(1, "fighter")), amphib }, { trials: 3000, seed: 3, oolDefend: ool });
  ok(defenseVerdict(real).hold < 0.5 && real.expDefenderLoss > 0.8 * real.defenderTUV, "real attack: lose it or lose 80%+ (" + real.expDefenderLoss.toFixed(0) + ")");
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
