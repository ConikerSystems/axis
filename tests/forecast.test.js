/* Forecast tests — run: node tests/forecast.test.js
   The 3-4 round look-ahead: buys follow income, stacks grow, captures move income,
   transports cap sea landings, and the hold odds come from the real resolver. */
const { forecast, buyMix, project, carried } = require("../tools/analyzer/forecast.js");
let passed = 0, failed = 0;
function t(name, fn) { try { fn(); passed++; console.log("  ok  " + name); } catch (e) { failed++; console.log("FAIL  " + name + " — " + e.message); } }
function ok(v, m) { if (!v) throw new Error(m || "expected truthy"); }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };

const base = () => ({
  start: { round: 1, next: "soviet" }, rounds: 2,
  income: { soviet: 12, germany: 9, uk: 0, japan: 0, us: 0 },
  bank: { soviet: 12, germany: 9 },
  stacks: {
    cauc: { space: "caucasus", units: { germany: { infantry: 4 } } },
    sov: { space: "russia", units: { soviet: { infantry: 2 } } },
  },
  buys: { soviet: [{ to: "sov", share: 1, mix: { infantry: 1 } }], germany: [{ to: "cauc", cap: 4, mix: { infantry: 1 } }] },
  threats: [{ name: "cauc", when: "soviet", target: "cauc", attackers: ["sov"], floor: 0.8 }],
});

t("buyMix repeats the pattern, stops at the cap and the money", () => {
  eq(buyMix(20, { infantry: 3, artillery: 1 }), { units: { infantry: 5, artillery: 1 }, spent: 19 }, "spends all it can");
  eq(buyMix(30, { infantry: 1 }, 4), { units: { infantry: 4 }, spent: 12 });
  eq(buyMix(5, { tank: 1 }), { units: {}, spent: 0 });
});
t("each power buys with its bank and collects income after its turn", () => {
  const steps = project(base(), "usual").filter(s => s.bought);
  const sov = steps.filter(s => s.power === "soviet");
  eq(sov[0].bought[0].units, { infantry: 4 }, "round 1: 12 IPC = 4 inf");
  eq(sov[1].bought[0].units, { infantry: 4 }, "round 2: income 12 = 4 inf");
  eq(steps.find(s => s.power === "germany").bought[0].units, { infantry: 3 }, "9 IPC = 3 inf");
});
t("threats see the stacks as they are when the enemy moves; low halves enemy buys", () => {
  const usual = project(base(), "usual").filter(s => s.threat);
  eq(usual.map(s => s.att[0].units.soviet.infantry), [2, 6], "Soviets: 2 now, 2+4 next round");
  eq(usual.map(s => s.def.units.germany.infantry), [4, 7], "Caucasus: 4, then +3");
  const low = project(base(), "low").filter(s => s.threat);
  eq(low[1].att[0].units.soviet.infantry, 4, "low: 6 IPC = 2 inf");
});
t("captures move income from the loser to the winner", () => {
  const sc = base(); sc.gains = [{ round: 1, power: "germany", ipc: 3, from: "soviet" }];
  const st = project(sc, "usual").filter(s => s.income);
  const after = st.find(s => s.round === 1 && s.power === "germany").income;
  eq([after.germany, after.soviet], [12, 9]);
});
t("moves and delayed arrivals land at the end of that power's turn", () => {
  const sc = base(); sc.stacks.berlin = { space: "germany", units: { germany: { infantry: 5 } } };
  sc.moves = [{ round: 1, power: "germany", from: "berlin", to: "cauc", units: { germany: { infantry: 2 } } }];
  sc.buys.germany = [{ to: "cauc", place_at: "berlin", delay: 1, mix: { infantry: 1 } }];
  const th = project(sc, "usual").filter(s => s.threat);
  eq(th[1].def.units.germany.infantry, 6, "4 + 2 moved; the 3 bought are still walking");
});
t("carry: a sea-borne stack brings its air and only its N strongest land units", () => {
  const c = carried({ space: "x", carry: 4, units: { us: { infantry: 9, artillery: 1, tank: 2, fighter: 3 } } });
  eq(c.units.us, { infantry: 1, artillery: 1, tank: 2, fighter: 3 });
});
t("odds come from the resolver: 4 inf hold vs 2 inf, and same-power stacks attack together", () => {
  const out = forecast(Object.assign(base(), { rounds: 1 }), { trials: 3000, modes: ["usual"] });
  ok(out.threatRows[0].by.usual.hold > 0.95, "4 defending inf vs 2 attacking inf");
  const sc = base(); sc.rounds = 1; sc.stacks.sov2 = { space: "russia", units: { soviet: { tank: 6 } } };
  sc.threats[0].attackers = ["sov", "sov2"];
  const two = forecast(sc, { trials: 3000, modes: ["usual"] }).threatRows[0].by.usual;
  ok(two.hold < 0.5, `2 inf + 6 tank together beat 4 inf (hold ${two.hold})`);
  ok(/2 infantry, 6 tank/.test(two.attackers), two.attackers);
});
t("several powers fight in order, survivors carried over", () => {
  const sc = base(); sc.rounds = 1;
  sc.stacks.us = { space: "kazakh_s_s_r", units: { us: { bomber: 3 } } };
  sc.threats[0].attackers = ["us", "sov"];
  const r = forecast(sc, { trials: 800, modes: ["usual"] }).threatRows[0].by.usual;
  const alone = forecast(Object.assign(base(), { rounds: 1 }), { trials: 800, modes: ["usual"] }).threatRows[0].by.usual;
  ok(r.hold < alone.hold, `US first weakens Caucasus: ${r.hold} < ${alone.hold}`);
});
t("entries without a share draw from one pot: no IPC counted twice", () => {
  const sc = base(); sc.rounds = 1;
  sc.bank.germany = 20; sc.income.germany = 0;
  sc.stacks.berlin = { space: "germany", units: { germany: {} } };
  sc.buys.germany = [{ to: "cauc", cap: 2, mix: { infantry: 1 } }, { to: "berlin", cap: 1, mix: { tank: 1 } }];
  const g = project(sc, "usual").filter(s => s.bought && s.power === "germany")[0];
  eq(g.bought.map(b => b.spent), [6, 6], "2 inf + 1 tank");
  const g2 = project(Object.assign(sc, { rounds: 2 }), "usual").filter(s => s.bought && s.power === "germany")[1];
  eq(g2.bought.map(b => b.spent), [6, 0], "round 2: 8 banked buys 2 inf, nothing left for a tank");
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
