/* Forecast — look 3-4 rounds ahead at the positions that decide a long game.

   A live game can't be replayed move by move (we don't know Robert's moves), so this
   models what matters for planning: each power's income, what it buys with it, where
   the new units go, and whether the key stacks (Berlin, Caucasus, a fleet, Tokyo...) still
   hold when the enemy that can reach them moves. Every battle is the real combat resolver
   (sim.js), so the odds follow the standard rules.

   Scenario (JSON) — see games/<id>/forecast.json for a worked one:
   {
     "start":  { "round": 14, "next": "japan" },   // first power to act in the forecast
     "rounds": 4,                                  // how many rounds to look ahead
     "income": { "germany": 37, "japan": 20, "soviet": 22, "uk": 34, "us": 55 },
     "bank":   { "germany": 0,  "japan": 24, ... },// unspent IPC right now (War Report "IPC Remaining")
     "stacks": {                                    // named groups of units on one space
       "caucasus": { "space": "caucasus",
                     "units": { "germany": { "tank": 24, "infantry": 17 }, "japan": { "fighter": 5 } } },
       "sov_main": { "space": "russia", "units": { "soviet": { "infantry": 29 } } },
       "us_atl":   { "space": "eastern_united_states", "carry": 4, "units": { "us": { "infantry": 9, "fighter": 3 } } }
     },                                             // carry: land units its transports can bring per attack
     "buys": {                                      // how each power spends, in order
       "soviet":  [ { "to": "sov_main", "share": 1, "mix": { "infantry": 3, "artillery": 1 } } ],
       "germany": [ { "to": "berlin", "cap": 10, "mix": { "infantry": 1 } },
                    { "to": "caucasus", "cap": 4, "mix": { "infantry": 1 } } ]
     },
       // share: fraction of the money this entry may spend (default: whatever is left)
       // cap:   most units placed per turn (the factory's IPC value)
       // mix:   the unit pattern bought, repeated (3 inf + 1 art = "infantry":3,"artillery":1)
       // from_round / until_round: entry only applies in those rounds (a factory not built yet, a one-off buy)
       // delay + place_at: placed at the "place_at" stack and joins "to" that many rounds later
       //   (Berlin infantry walking to Caucasus: "place_at": "berlin", "to": "caucasus", "delay": 3)
     "gains": [ { "round": 14, "power": "japan", "ipc": 5, "from": "us", "what": "Borneo + Yunnan" } ],
       // planned captures: income moves from "from" to "power" at the end of that power's turn
     "moves": [ { "round": 15, "power": "germany", "from": "berlin", "to": "caucasus",
                  "units": { "germany": { "fighter": 2 } } } ],
       // planned transfers between stacks, done at the end of that power's turn
     "threats": [ { "name": "Soviets all-in on Caucasus", "when": "soviet", "target": "caucasus",
                    "attackers": ["sov_main"], "floor": 0.8 } ]
       // checked every round when "when" moves. attackers: stacks (one power each). Several
       // powers' stacks are fought in that order (UK then US), survivors carried over;
       // stacks of one power listed next to each other attack together. from_round / until_round.
   }

   Enemy spending is run three ways so the answer isn't one guess:
     low   = the enemy puts half of what the buys say into these stacks
     usual = the buys as written (money no entry takes is spent on other fronts)
     max   = every IPC goes into these stacks (the shares are scaled up to add to 1)
   Axis (Joe's side) buys are always as written. Stacks only grow: a battle that happens
   is not subtracted, so each threat reads "if this were the first fight". */
"use strict";
const { loadPosition, UNITS } = require("./position.js");
const { simulate } = require("./sim.js");

const ORDER = ["soviet", "germany", "uk", "japan", "us"];
const AXIS = new Set(["germany", "japan"]);
const LAND_OOL = ["aaa", "infantry", "artillery", "bomber", "tank", "fighter"]; // Joe's JVC Axis profile

const clone = (o) => JSON.parse(JSON.stringify(o));
const cost = (t) => { if (!UNITS[t]) throw new Error(`unknown unit "${t}"`); return UNITS[t].cost; };

/* Spend `money` on repeats of `mix`, at most `cap` units. Returns { units, spent }. */
function buyMix(money, mix, cap) {
  const pattern = [];
  for (const [t, n] of Object.entries(mix)) for (let i = 0; i < n; i++) pattern.push(t);
  if (!pattern.length) return { units: {}, spent: 0 };
  const units = {}; let spent = 0, count = 0, stuck = 0;
  for (let i = 0; stuck < pattern.length && (cap == null || count < cap); i++) {
    const t = pattern[i % pattern.length];
    if (spent + cost(t) <= money) { units[t] = (units[t] || 0) + 1; spent += cost(t); count++; stuck = 0; }
    else stuck++;
  }
  return { units, spent };
}

function addUnits(stack, power, units) {
  const p = stack.units[power] = stack.units[power] || {};
  for (const [t, n] of Object.entries(units)) p[t] = (p[t] || 0) + n;
}
function takeUnits(stack, power, units) {
  const p = stack.units[power] || {};
  for (const [t, n] of Object.entries(units)) p[t] = Math.max(0, (p[t] || 0) - n);
}
const list = (power, counts) => Object.entries(counts).flatMap(([t, n]) => Array.from({ length: n }, () => ({ type: t, power })));
const unitsOf = (stack) => Object.entries(stack.units).flatMap(([p, c]) => list(p, c));
const powersOf = (stack) => Object.keys(stack.units).filter(p => Object.values(stack.units[p]).some(n => n > 0));
const fmt = (stack) => powersOf(stack).map(p => p + " " + Object.entries(stack.units[p]).filter(([, n]) => n).map(([t, n]) => n + " " + t).join(", ")).join(" + ");
const tuvOf = (counts) => Object.entries(counts).reduce((s, [t, n]) => s + (UNITS[t] && !UNITS[t].facility ? UNITS[t].cost * n : 0), 0);

/* Survivor strings from sim ("2 transport, 1 battleship(damaged)") back to counts, given out
   to the defending powers in the order they held that unit type. */
function survivorsToStack(str, original) {
  const out = { space: original.space, units: {} };
  const want = {};
  for (const m of String(str || "").matchAll(/(\d+) ([a-z]+)/g)) want[m[2]] = (want[m[2]] || 0) + +m[1];
  for (const [t, n0] of Object.entries(want)) {
    let n = n0;
    const holders = powersOf(original).filter(p => original.units[p][t]).sort((a, b) => original.units[b][t] - original.units[a][t]);
    for (const p of holders) { const k = Math.min(n, original.units[p][t]); if (k) addUnits(out, p, { [t]: k }); n -= k; }
  }
  return out;
}

/* A stack that has to come by sea ("carry": N = what its transports hold) brings its air
   and ships, but only its N strongest land units. */
const LAND_BEST = ["tank", "artillery", "infantry"];
function carried(stack) {
  if (stack.carry == null) return stack;
  const out = clone(stack);
  for (const p of powersOf(out)) {
    let room = stack.carry; const u = out.units[p];
    for (const t of Object.keys(u)) if (UNITS[t] && UNITS[t].land && !LAND_BEST.includes(t)) u[t] = 0;
    for (const t of LAND_BEST) { const k = Math.min(u[t] || 0, room); if (u[t] != null) u[t] = k; room -= k; }
  }
  return out;
}

/* One threat at one moment: defenders vs a list of attacking stacks (fought in order). */
function fight(game, target, defStack, attStacks, trials, seed) {
  const sea = /^sz/.test(target);
  const base = { trials, seed };
  if (!sea) base.oolDefend = LAND_OOL;
  // one battle per power: neighbouring stacks of the same power attack together
  const atts = [];
  for (const s of attStacks.map(carried).filter(s => unitsOf(s).length)) {
    const ps = powersOf(s);
    if (ps.length !== 1) throw new Error(`attacking stack on ${s.space} mixes powers: split it`);
    const last = atts[atts.length - 1];
    if (last && powersOf(last)[0] === ps[0]) addUnits(last, ps[0], s.units[ps[0]]);
    else atts.push(clone(s));
  }
  const defTuv = Object.values(defStack.units).reduce((s, c) => s + tuvOf(c), 0);
  const fodder = Object.values(defStack.units).reduce((s, c) => s + 3 * (c.infantry || 0), 0);
  if (!atts.length) return { hold: 1, defLoss: 0, attLoss: 0, defTuv, fodder };
  if (atts.length === 1) {
    const r = simulate(game, { target, attackers: unitsOf(atts[0]), defenders: unitsOf(defStack) }, base);
    return { hold: 1 - r.attackerWins, defLoss: r.expDefenderLoss, attLoss: r.expAttackerLoss, defTuv, fodder };
  }
  // Several powers one after another: carry the survivors of each battle into the next.
  let holds = 0, defLoss = 0, attLoss = 0;
  for (let i = 0; i < trials; i++) {
    let cur = clone(defStack); let fell = false;
    for (let k = 0; k < atts.length; k++) {
      const r = simulate(game, { target, attackers: unitsOf(atts[k]), defenders: unitsOf(cur) }, { ...base, trials: 1, seed: seed + i * 31 + k });
      attLoss += r.expAttackerLoss;
      if (r.attackerWins >= 1) { fell = true; cur = { space: cur.space, units: {} }; break; }
      cur = survivorsToStack(r.defenderSurvivors[0] && r.defenderSurvivors[0].units, cur);
    }
    const left = Object.values(cur.units).reduce((s, c) => s + tuvOf(c), 0);
    defLoss += defTuv - left;
    if (!fell) holds++;
  }
  return { hold: holds / trials, defLoss: defLoss / trials, attLoss: attLoss / trials, defTuv, fodder };
}

/* Run the scenario for one enemy-spending case. Returns the timeline. */
function project(sc, mode) {
  const order = sc.order || ORDER;
  const income = clone(sc.income), bank = clone(sc.bank || {});
  const stacks = clone(sc.stacks);
  const rounds = sc.rounds || 4;
  const start = sc.start || { round: 1, next: order[0] };
  let r = start.round, i = order.indexOf(start.next);
  if (i < 0) throw new Error(`start.next "${start.next}" is not in the turn order`);
  const steps = []; const pending = [];
  const endRound = start.round + rounds; // stop when this round's turn of start.next comes up
  for (;;) {
    const power = order[i];
    // 1. the threats this power could carry out now, with what is on the board
    for (const th of sc.threats || []) {
      if (th.when !== power) continue;
      if (th.from_round && r < th.from_round) continue;
      if (th.until_round && r > th.until_round) continue;
      steps.push({ round: r, power, threat: th, def: clone(stacks[th.target_stack || th.target]), att: (th.attackers || []).map(n => clone(stacks[n])) });
    }
    // 2. buy with the bank, place at the end of the turn
    const enemy = !AXIS.has(power);
    const money = bank[power] || 0;
    const plan = (sc.buys && sc.buys[power] || []).filter(b => (!b.from_round || r >= b.from_round) && (!b.until_round || r <= b.until_round));
    let shares = plan.map(b => b.share);
    if (enemy && mode === "max") {          // all of it into these fronts
      const set = shares.filter(x => x != null).reduce((a, b) => a + b, 0);
      if (set > 0 && !shares.some(x => x == null)) shares = shares.map(x => x / set);
    }
    const scale = enemy && mode === "low" ? 0.5 : 1;
    // Entries with a share get that slice; entries without one share, in order, what the
    // shares leave. Unspent money from either stays banked; for an enemy, money no entry is
    // allowed to take was spent on other fronts.
    const pool = Math.floor(money * scale);
    const sliced = shares.reduce((a, x) => a + (x != null ? Math.floor(pool * x) : 0), 0);
    let rest = plan.some((b, k) => shares[k] == null) ? Math.max(0, pool - sliced) : 0;
    let kept = 0; const bought = [];
    plan.forEach((b, k) => {
      const budget = shares[k] != null ? Math.floor(pool * shares[k]) : rest;
      const { units, spent } = buyMix(budget, b.mix || { infantry: 1 }, b.cap);
      if (shares[k] != null) kept += budget - spent; else rest -= spent;
      if (!stacks[b.to]) throw new Error(`buy for ${power} goes to unknown stack "${b.to}"`);
      if (b.delay) {                        // placed at a factory, walks/ships to "to" later
        if (b.place_at) addUnits(stacks[b.place_at], power, units);
        pending.push({ round: r + b.delay, power, to: b.to, from: b.place_at, units });
      } else addUnits(stacks[b.to], power, units);
      bought.push({ to: b.to, units, spent });
    });
    kept += rest;
    if (!enemy) kept += money - pool;      // Joe's side never spends "elsewhere"
    // 3. arrivals, planned moves and captures, then collect income
    for (const a of pending) if (a.round === r && a.power === power && !a.done) {
      if (a.from) takeUnits(stacks[a.from], power, a.units);
      addUnits(stacks[a.to], power, a.units); a.done = true;
    }
    for (const m of sc.moves || []) if (m.round === r && m.power === power) {
      for (const [p, u] of Object.entries(m.units)) { takeUnits(stacks[m.from], p, u); addUnits(stacks[m.to], p, u); }
    }
    for (const g of sc.gains || []) if (g.round === r && g.power === power) {
      income[power] = (income[power] || 0) + g.ipc;
      if (g.from) income[g.from] = Math.max(0, (income[g.from] || 0) - g.ipc);
    }
    bank[power] = (plan.length ? kept : money) + (income[power] || 0);
    steps.push({ round: r, power, bought, income: clone(income) });
    i++; if (i === order.length) { i = 0; r++; }
    if (r === endRound && order[i] === start.next) break;
  }
  return steps;
}

function mergedText(stacks) {
  const groups = [];
  for (const s of stacks) {
    const ps = powersOf(s); if (!ps.length) continue;
    const last = groups[groups.length - 1];
    if (last && powersOf(last)[0] === ps[0]) addUnits(last, ps[0], s.units[ps[0]]); else groups.push(clone(s));
  }
  return groups.map(fmt).join(" then ") || "nothing";
}

function forecast(sc, opts = {}) {
  const trials = opts.trials || 2000, seed = opts.seed || 7;
  const { game } = loadPosition({ side: "axis", toMove: "germany", round: 1, phase: "combat" });
  const modes = opts.modes || ["low", "usual", "max"];
  const runs = {};
  for (const m of modes) runs[m] = project(sc, m);
  // income timeline (from the usual run)
  const income = runs.usual || runs[modes[0]];
  const incomeRows = income.filter(s => s.income).map(s => ({ round: s.round, power: s.power, income: s.income }));
  // threats: same index in every mode
  const threatRows = [];
  const tSteps = (m) => runs[m].filter(s => s.threat);
  tSteps(modes[0]).forEach((st, k) => {
    const row = { round: st.round, power: st.power, name: st.threat.name, target: st.threat.target, floor: st.threat.floor, by: {} };
    for (const m of modes) {
      const s = tSteps(m)[k];
      const space = s.def.space;
      const res = fight(game, space, s.def, s.att, trials, seed + k);
      row.by[m] = { hold: res.hold, defLoss: res.defLoss, attLoss: res.attLoss, defTuv: res.defTuv, fodder: res.fodder, defenders: fmt(s.def), attackers: mergedText(s.att.map(carried)) };
    }
    threatRows.push(row);
  });
  return { incomeRows, threatRows, runs };
}

function report(sc, out) {
  const P = (x) => (100 * x).toFixed(1) + "%";
  const lines = [];
  lines.push(`# Forecast: ${sc.label || "scenario"} — ${sc.rounds || 4} rounds from round ${sc.start.round} (${sc.start.next} next)`);
  lines.push("");
  lines.push("## Income after each turn (usual enemy buys, planned captures)");
  lines.push("| Round | After | GER | JPN | SOV | UK | US | Axis | Allies | Gap |");
  lines.push("|--:|---|--:|--:|--:|--:|--:|--:|--:|--:|");
  let lastRound = null;
  for (const r of out.incomeRows) {
    const g = r.income, ax = (g.germany || 0) + (g.japan || 0), al = (g.soviet || 0) + (g.uk || 0) + (g.us || 0);
    lines.push(`| ${r.round === lastRound ? "" : r.round} | ${r.power} | ${g.germany || 0} | ${g.japan || 0} | ${g.soviet || 0} | ${g.uk || 0} | ${g.us || 0} | ${ax} | ${al} | ${al - ax} |`);
    lastRound = r.round;
  }
  lines.push("");
  lines.push("## Key positions — WE HOLD when that enemy moves (low / usual / max enemy buys)");
  const byName = {};
  for (const t of out.threatRows) (byName[t.name] = byName[t.name] || []).push(t);
  for (const [name, rows] of Object.entries(byName)) {
    lines.push(`### ${name}${rows[0].floor ? ` (floor ${P(rows[0].floor)})` : ""}`);
    lines.push("| Round | low | usual | max | IPC lost Axis of stack / enemy (usual) | |");
    lines.push("|--:|--:|--:|--:|--:|---|");
    for (const t of rows) {
      const u = t.by.usual || Object.values(t.by)[0];
      const worst = Math.min(...Object.values(t.by).map(b => b.hold));
      // a hold that eats past the infantry into tanks/planes is not a hold (Baltic, UK R15: held, lost 76 of 88 IPC)
      const costly = Object.values(t.by).some(b => b.defTuv && b.defLoss > (b.fodder || 0) && b.defLoss >= 0.5 * b.attLoss);
      const flag = [t.floor && worst < t.floor ? "⚠️ below floor" : "", costly ? "⚠️ COSTLY: losses reach the tanks/planes" : ""].filter(Boolean).join(" · ");
      lines.push(`| ${t.round} | ${t.by.low ? P(t.by.low.hold) : "-"} | ${P(u.hold)} | ${t.by.max ? P(t.by.max.hold) : "-"} | ${u.defLoss.toFixed(0)} of ${u.defTuv != null ? u.defTuv : "?"} / ${u.attLoss.toFixed(0)} | ${flag} |`);
    }
    const last = rows[rows.length - 1].by.usual || Object.values(rows[rows.length - 1].by)[0];
    lines.push(`Round ${rows[rows.length - 1].round} (usual): **${last.defenders}** vs **${last.attackers}**`);
    lines.push("");
  }
  return lines.join("\n");
}

module.exports = { forecast, report, buyMix, project, carried, fight };
