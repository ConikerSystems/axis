/* Battle cards — run: node tests/battle.test.js
   The attack and the counterattack on what stays, IPC on both sides, chained per trial.
   Fixture: robert-axis-2 Germany R15 (the Baltic States), as read from Joe's screenshots. */
const path = require("path");
const { loadPosition } = require("../tools/analyzer/position.js");
const { card, maxThreats } = require("../tools/battle.js");

let passed = 0, failed = 0;
function t(name, fn) { try { fn(); passed++; console.log("  ok  " + name); } catch (e) { failed++; console.log("FAIL  " + name + " — " + e.message); if (process.env.V) console.log(e.stack); } }
function ok(v, msg) { if (!v) throw new Error(msg || "expected truthy"); }
const fresh = () => loadPosition(require(path.join(__dirname, "fixtures/baltic-g15.json"))).game;

t("UK counter on the Baltic: London rides the 4 transports (sz5 -> sz6 load -> sz5), Karelia + Ukraine tanks walk", () => {
  const ts = maxThreats(fresh(), "baltic_states", "germany", "germany");
  const uk = ts.find(x => x.power === "uk");
  ok(uk, "UK threat found");
  const cargo = uk.desc.amphib.flatMap(a => a.cargo);
  ok(cargo.filter(u => u.space === "united_kingdom").length >= 6, "London units loaded: " + cargo.map(u => u.type + "@" + u.space).join(" "));
  ok(cargo.length === 8, "4 transports carry 8, got " + cargo.length);
  ok(!cargo.some(u => u.space === "baltic_states"), "the Baltic's own (dead) defenders are not loaded");
  ok(uk.desc.attackers.filter(u => u.type === "tank").length === 3, "Karelia 2 + Ukraine 1 tanks walk in");
  ok(ts.some(x => x.power === "us"), "US carrier fighters follow");
});
t("card: attack odds, IPC both sides, counter hold and NET with a spread", () => {
  const c = card(fresh(), { attacker: "germany", target: "baltic_states",
    from: { germany: { inf: 22, art: 1, tank: 5, fighter: 4 }, france: { tank: 3 } } }, 300);
  ok(c.attack.win > 0.97, "attack wins " + c.attack.win);
  ok(c.attack.us > 0 && c.attack.them > c.attack.us, "IPC both sides");
  ok(c.counter && c.counter.hold > 0.5 && c.counter.hold < 1, "counter hold is a real number: " + c.counter.hold);
  ok(c.counter.usBad >= c.counter.us, "bad case at or above average");
  ok(c.net.p10 <= c.net.avg && c.net.avg <= c.net.p90, "spread brackets the average");
});
t("thin stay: Baltic held by survivors minus 10 infantry moved out loses more often", () => {
  const g = fresh();
  const full = card(g, { attacker: "germany", target: "baltic_states", from: { germany: { inf: 22, art: 1, tank: 5, fighter: 4 }, france: { tank: 3 } } }, 300);
  const thin = card(g, { attacker: "germany", target: "baltic_states", from: { germany: { inf: 12, art: 1, tank: 5, fighter: 4 }, france: { tank: 3 } } }, 300);
  ok(thin.counter.hold < full.counter.hold, `thin ${thin.counter.hold} < full ${full.counter.hold}`);
});
t("an 'after' stack sees the landing spot the attack removes", () => {
  const g = loadPosition({ side: "axis", toMove: "japan", units: {
    eastern_australia: { japan: { tank: 1 } }, sz37: { japan: { carrier: 1, fighter: 2 } }, new_guinea: { japan: { inf: 1 } },
    sz45: { japan: { transport: 1 } }, western_australia: { uk: { inf: 2 } }, manchuria: { us: { bomber: 2 } } } }).game;
  const c = card(g, { attacker: "japan", target: "western_australia", from: { eastern_australia: { tank: 1 }, sz37: { fighter: 2 } },
    amphib: { sz46: { new_guinea: { inf: 1 } } }, after: { sz46: { transport: 1 } } }, 200);
  const a = c.after[0];
  ok(/nothing can reach/.test(a.byWin), "with W Australia ours, nothing reaches sz46: " + a.byWin);
  ok(/bomber/.test(a.byLose), "if the attack fails, the bombers land in W Australia: " + a.byLose);
});
t("carrier fighters strike where the carrier can move to receive them (sz59 -> sz47, carrier to sz48)", () => {
  const { attackReach } = require("../tools/analyzer/reach.js");
  const g = loadPosition({ side: "axis", toMove: "japan", units: {
    sz47: { japan: { battleship: 2, transport: 1 } }, sz59: { us: { carrier: 1, fighter: 2 } } } }).game;
  const e = attackReach(g, "us", { focus: "sz47" }).get("sz47");
  ok(e && e.direct.filter(u => u.type === "fighter").length === 2, "2 carrier fighters reach sz47");
  const far = loadPosition({ side: "axis", toMove: "japan", units: {
    sz37: { japan: { battleship: 1 } }, sz59: { us: { carrier: 1, fighter: 2 } } } }).game;
  const e2 = attackReach(far, "us", { focus: "sz37" }).get("sz37");
  ok(!e2 || !e2.direct.some(u => u.type === "fighter"), "sz37 is out of their reach");
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
