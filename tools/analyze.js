#!/usr/bin/env node
/* Axis & Allies 1942 Second Edition — position analyzer (STANDARD rules only).

   Usage:
     node tools/analyze.js <position.json>                    full report
     node tools/analyze.js <position.json> --battle <b.json>  odds for specific battles
     node tools/analyze.js <end-of-turn.json> --exposed       EVERY stack of yours the enemy
                                                              can hit before your next turn
     options: --trials N (default 10000 for --battle, 2000 for the board scan)
              --hold 0.8   target hold probability for "defense needed"
              --json out.json   also write the raw numbers

   Report: board summary (income, bank, VCs, unit value per side, factories) →
   the arithmetic and odds for every space the enemy can hit next → how much more
   each threatened space needs to hold → (on your turn) every attack you can make,
   the cheapest force that wins it, and whether you can keep it afterwards.

   Position format: tools/analyzer/position.js. Battle file format: see README in
   tools/analyzer/README.md. */
"use strict";
const fs = require("fs");
const path = require("path");
const { loadPosition, resolveSpace, resolvePower, resolveUnit, UNITS, POWERS, SIDES, Game, MAP } = require("./analyzer/position.js");
const { simulate, simulateSBR, OOL_ATTACK, defenseVerdict } = require("./analyzer/sim.js");
const { attackReach, toBattle } = require("./analyzer/reach.js");
const { chain, siege, report: siegeReport } = require("./analyzer/siege.js");
const Games = require("./game.js");

const NAMES = { soviet: "Soviet Union", germany: "Germany", uk: "United Kingdom", japan: "Japan", us: "United States" };
const pct = (x) => (100 * x).toFixed(1) + "%";
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const name = (g, id) => g.space(id).name;

function args(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith("--")) { const v = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true; a[k.slice(2)] = v; }
    else a._.push(k);
  }
  return a;
}

function countTypes(units) {
  const c = {};
  for (const u of units) { if (UNITS[u.type].facility) continue; c[u.type] = (c[u.type] || 0) + 1; }
  return Object.entries(c).sort((a, b) => OOL_ATTACK.indexOf(a[0]) - OOL_ATTACK.indexOf(b[0])).map(([k, v]) => `${v} ${k}`).join(", ");
}
const tuvOf = (units) => units.reduce((s, u) => s + (UNITS[u.type].facility ? 0 : UNITS[u.type].cost), 0);

// ---------------------------------------------------------------- board summary
function boardSummary(g, side, meta) {
  const L = [];
  L.push("## Board");
  if (meta) L.push(`Game **${meta.id}** vs ${meta.opponent}: Joe plays the **${meta.joe.toUpperCase()}** (${meta.joe_powers.join(", ")}). Win rule: ${Games.WIN_RULES[meta.win] || meta.win}.`);
  L.push(`Round ${g.round} · ${NAMES[g.current]} to move (${g.phase}) · you are the **${side.toUpperCase()}**`);
  L.push("");
  L.push("| Power | Side | Bank | Income | Territories | Units | Unit value (IPC) | Capital |");
  L.push("|---|---|--:|--:|--:|--:|--:|---|");
  const tot = { axis: { inc: 0, tuv: 0, bank: 0 }, allies: { inc: 0, tuv: 0, bank: 0 } };
  for (const p of POWERS) {
    const units = g.units.filter(u => !u.dead && u.power === p && !UNITS[u.type].facility);
    const terr = Object.values(g.owner).filter(o => o === p).length;
    const inc = g.capitalHeld(p) ? g.production(p) : 0;
    const t = tuvOf(units);
    tot[SIDES[p]].inc += inc; tot[SIDES[p]].tuv += t; tot[SIDES[p]].bank += g.ipc[p];
    L.push(`| ${NAMES[p]} | ${SIDES[p]} | ${g.ipc[p]} | ${inc} | ${terr} | ${units.length} | ${t} | ${g.capitalHeld(p) ? "held" : "**LOST to " + g.owner[g.capitalOf(p)] + "**"} |`);
  }
  for (const s of ["axis", "allies"]) L.push(`| **${s.toUpperCase()}** | | ${tot[s].bank} | ${tot[s].inc} | | | ${tot[s].tuv} | |`);
  L.push("");
  const vcA = g.victoryCityCount("axis"), vcL = g.victoryCityCount("allies");
  const win = meta ? meta.win : "victory-cities";
  if (win === "victory-cities") L.push(`Victory cities: Axis ${vcA} (wins at 9) · Allies ${vcL} (wins at 10) — checked at the end of each round (after the US turn).`);
  else L.push(`Victory cities: Axis ${vcA} · Allies ${vcL} — NOT the win condition in this game (${win}); they count only for income and position.`);
  if (win === "total-conquest") {
    const land = Object.keys(g.owner).filter(id => g.owner[id] && !g.space(id).sea);
    const held = (sd) => land.filter(id => SIDES[g.owner[id]] === sd).length;
    const enemy = side === "axis" ? "allies" : "axis";
    L.push(`Total conquest: Axis hold ${held("axis")} land territories, Allies ${held("allies")}. Joe's side still has to take all ${held(enemy)} held by the ${enemy.toUpperCase()}.`);
  }
  L.push(`Economy: Axis earn ${tot.axis.inc}/round vs Allies ${tot.allies.inc}/round; unit value on the board Axis ${tot.axis.tuv} vs Allies ${tot.allies.tuv}.`);
  // factories, every power: where it can place, and the sea zones its ships can go in
  const seaOf = (id) => (g.space(id).conn || []).filter(c => g.space(c) && g.space(c).sea);
  L.push("");
  L.push("Factories — units placeable per turn = territory IPC value − damage. Ships and new fighters on carriers go ONLY in the sea zones listed:");
  for (const p of POWERS) {
    const ics = g.units.filter(u => u.type === "factory" && g.owner[u.space] === p);
    if (!ics.length) continue;
    L.push(`- ${NAMES[p]}${SIDES[p] === side ? "" : " (enemy)"}: ` + ics.map(f => {
      const zones = seaOf(f.space);
      return `${name(g, f.space)} ${g.mobilizeCapacity(f.space)}${g.icDamage[f.space] ? ` (damage ${g.icDamage[f.space]})` : ""}${zones.length ? ` [ships: ${zones.map(z => name(g, z).replace("Sea Zone ", "sz")).join(", ")}]` : " [landlocked]"}`;
    }).join(" · "));
  }
  // new-factory candidates for the power to move (15 IPC; rulebook p.21: held since the start of
  // the turn, income value at least 1; usable from the NEXT turn; places up to its IPC value)
  const me = g.current;
  const has = new Set(g.units.filter(u => u.type === "factory").map(u => u.space));
  const cands = Object.keys(g.owner).filter(id => g.owner[id] === me && !has.has(id) && (g.space(id).ipc || 0) >= 2)
    .sort((a, b) => g.space(b).ipc - g.space(a).ipc).slice(0, 6);
  if (cands.length) L.push(`\nNew factory options for ${NAMES[me]} (15 IPC, first usable next turn, builds up to the territory's IPC per turn): ` +
    cands.map(id => `${name(g, id)} ${g.space(id).ipc}${seaOf(id).length ? " (coastal: " + seaOf(id).map(z => name(g, z).replace("Sea Zone ", "sz")).join("/") + ")" : ""}`).join(" · "));
  return L.join("\n");
}

// ---------------------------------------------------------------- math block
function mathBlock(r) {
  const m = r.math;
  const L = [];
  const label = r.sea ? "Sea" : "Land";
  L.push(`  ${label} battle grid — attack value for the attacker, defense value for the defender (hits on that number or less):`);
  L.push("");
  L.push("  | Side | Unit | # | Value each | Total (# × value) | Hits to kill |");
  L.push("  |---|---|--:|--:|--:|--:|");
  const rowsOf = (name, s) => {
    for (const x of s.rows) {
      L.push(`  | ${name} | ${x.unit} | ${x.n} | ${x.transport ? "—" : x.value} | ${x.transport ? "0" : x.n + " × " + x.value + " = " + x.total} | ${x.transport ? "taken last" : x.hp} |`);
    }
    L.push(`  | **${name} total** | | **${s.units}** | | **${s.totalValue}** → ${s.totalValue}/6 = **${f1(s.expectedHitsPerRound)} hits/round** | **${s.hitPoints}** |`);
  };
  rowsOf("Attacker", m.attacker);
  rowsOf("Defender", m.defender);
  L.push("");
  L.push(`  - **Strength: ${m.attacker.totalValue} vs ${m.defender.totalValue}** (attacker total vs defender total) · ${f1(m.attacker.expectedHitsPerRound)} vs ${f1(m.defender.expectedHitsPerRound)} hits per round · ${m.attacker.hitPoints} vs ${m.defender.hitPoints} hits to wipe out`);
  if (m.aaShots) L.push(`  - AA fire first: ${m.aaShots} shot(s) at aircraft, hit on a 1 → ${f1(m.aaExpectedHits)} expected planes lost before combat`);
  if (m.bombardment.length) L.push(`  - Shore bombardment (one shot, first round only): ${m.bombardment.map(b => b.unit + " @" + b.value).join(" + ")} → ${f1(m.bombardExpectedHits)} expected hits`);
  if (m.subs && (m.subs.attackerSubs || m.subs.defenderSubs)) {
    const s = m.subs;
    const notes = [];
    if (s.attackerSubs) notes.push(s.defenderDestroyer ? "attacking subs lose surprise strike (defender has a destroyer)" : "attacking subs fire a surprise strike (casualties sink without firing back)");
    if (s.defenderSubs) notes.push(s.attackerDestroyer ? "defending subs lose surprise strike; your planes CAN hit them (you have a destroyer)" : "defending subs fire a surprise strike and your planes CANNOT hit them (no destroyer)");
    L.push(`  - Submarines: ${notes.join("; ")}`);
  }
  return L.join("\n");
}

function battleLines(g, r, label) {
  const L = [];
  L.push(`**${label}** — ${pct(r.sea ? r.attackerWins : r.captured)} ${r.sea ? "attacker clears the zone" : "attacker captures"} (±${pct(r.sea ? r.attackerWinsCI : r.capturedCI)}, ${r.trials} battles)`);
  L.push(`  - Outcomes: attacker wins ${pct(r.attackerWins)} · defender holds ${pct(r.defenderHolds)} · both wiped out ${pct(r.mutualDestruction)} · avg ${f1(r.avgRounds)} rounds`);
  L.push(`  - Expected losses (IPC): attacker ${f1(r.expAttackerLoss)} of ${r.attackerTUV} · defender ${f1(r.expDefenderLoss)} of ${r.defenderTUV} · swing ${r.expSwing >= 0 ? "+" : ""}${f1(r.expSwing)} for the attacker (sd ${f1(r.swingSD)})`);
  L.push(`  - Most likely attacker survivors: ${r.attackerSurvivors.slice(0, 3).map(s => `${s.units} (${pct(s.pct)})`).join(" · ")}`);
  L.push(mathBlock(r));
  return L.join("\n");
}

// ---------------------------------------------------------------- threats & defense
function enemyOrder(g, side) {
  // enemy powers in the order they will move from now
  const out = [];
  for (let k = 0; k < POWERS.length; k++) {
    const p = POWERS[(g.turnIndex + k) % POWERS.length];
    if (SIDES[p] !== side) out.push(p);
  }
  return out;
}

function threats(g, side, opts) {
  const results = [];
  for (const enemy of enemyOrder(g, side)) {
    if (!g.capitalHeld(enemy) && !g.units.some(u => u.power === enemy)) continue;
    const reach = attackReach(g, enemy);
    for (const [target, e] of reach) {
      const s = g.space(target);
      const mineHere = s.sea
        ? g.unitsAt(target, u => SIDES[u.power] === side && !UNITS[u.type].facility)
        : null;
      if (s.sea && !mineHere.length) continue;
      if (!s.sea && SIDES[g.owner[target]] !== side) continue;
      const desc = toBattle(target, e);
      const hasLand = desc.attackers.some(u => UNITS[u.type].land) || desc.amphib.length;
      if (!s.sea && !hasLand && !g.unitsAt(target, u => SIDES[u.power] === side && !UNITS[u.type].facility).length) continue; // air alone can't take an empty space
      if (!desc.attackers.length && !desc.amphib.length) continue;
      const r = simulate(g, desc, { trials: opts.trials, seed: 1000 + results.length });
      const lose = s.sea ? r.attackerWins + r.mutualDestruction : r.captured;
      const weight = (s.ipc || 0) + (s.vc ? 6 : 0) + (s.capital ? 30 : 0) + (s.sea ? r.defenderTUV / 3 : 0);
      results.push({ enemy, target, desc, r, lose, risk: lose * weight, reach: e });
    }
  }
  results.sort((a, b) => b.risk - a.risk || b.lose - a.lose);
  return results;
}

/* End-of-turn check (Joe, game 2 J1: two Japanese transports left alone in sz62 were sunk
   by the US fighter from Szechwan, which landed in Soviet Buryatia; the plan had said
   "nothing can reach sz62" from memory). Lists EVERY space of yours any enemy can hit before
   your next turn, sea zones first, with no top-N cutoff and no risk weighting, so a cheap
   stack can't drop off the list. Run it on the position as it will stand after noncombat
   and placement. */
function exposed(g, side, trials) {
  // A stack can be gutted without being "lost": planes with no destroyer can't hit subs, so a
  // fleet read 0% lost while losing 91 of its 117 IPC (game 2, J19, sz35). Keep those lines too.
  const everything = threats(g, side, { trials });
  const th = everything.filter(t => t.lose >= 0.01 || (t.r.expDefenderLoss || 0) >= 10);
  th.sort((a, b) => (g.space(b.target).sea ? 1 : 0) - (g.space(a.target).sea ? 1 : 0) || b.lose - a.lose);
  const L = ["## Exposed after this turn — every stack of yours an enemy can hit before your next turn",
    "Max threat per enemy power, in order of play. Sea zones first. Show Joe every line, or move/guard the stack.", "",
    "| Space | Your units | Enemy | Can attack with | You lose it | IPC lost you / them (1 in 4) | Verdict |", "|---|---|---|---|--:|--:|---|"];
  if (!th.length) L.push("| — | nothing of yours can be attacked | | | | | |");
  for (const t of th) {
    const s = g.space(t.target);
    const att = countTypes(t.desc.attackers.concat(...t.desc.amphib.map(x => x.cargo)));
    const def = countTypes(g.unitsAt(t.target, u => SIDES[u.power] === side && !UNITS[u.type].facility && !(s.sea && UNITS[u.type].land))) || "nothing (empty)";
    const v = defenseVerdict(t.r);
    L.push(`| ${s.name} | ${def} | ${NAMES[t.enemy]} | ${att} | ${pct(t.lose)} | ${f1(t.r.expDefenderLoss)} / ${f1(t.r.expAttackerLoss)} (${Math.round(t.r.defLossBad || 0)}) | ${v.verdict} |`);
  }
  const multi = inARow(g, side, everything, trials);
  if (multi.length) {
    L.push("", "### The same stacks hit by every enemy in turn order, one after another",
      "Two attacks that each fail can still take the stack together (Berlin, game 2: UK alone 100%, Soviets alone 100%, both 25%). Quote THIS number, not the single-power one.", "",
      "| Space | Order | WE HOLD | IPC lost you / them (1 in 4) |", "|---|---|--:|--:|");
    for (const m of multi) L.push(`| ${g.space(m.target).name} | ${m.order.map(p => NAMES[p]).join(" → ")} | **${pct(m.r.hold)}** | ${f1(m.r.us)} / ${f1(m.r.them)} (${m.r.bad}) |`);
  }
  return { lines: L.join("\n"), threats: th, inARow: multi };
}

/* Every stack worth 10+ IPC that two or more enemy powers can reach before your next turn.
   Each power brings its own maximum: an upper bound, the same units may be wanted elsewhere. */
function inARow(g, side, th, trials) {
  const by = new Map();
  for (const t of th) { if (!by.has(t.target)) by.set(t.target, []); by.get(t.target).push(t); }
  const order = enemyOrder(g, side), out = [];
  for (const [target, ts] of by) {
    const sea = !!g.space(target).sea;
    const def = g.unitsAt(target, u => SIDES[u.power] === side && !UNITS[u.type].facility && !(sea && UNITS[u.type].land));
    if (ts.length < 2 || tuvOf(def) < 10) continue;
    ts.sort((a, b) => order.indexOf(a.enemy) - order.indexOf(b.enemy));
    const waves = ts.map(t => ({ power: t.enemy, desc: t.desc, land: t.desc.attackers.some(u => UNITS[u.type].land) || t.desc.amphib.length > 0 }));
    out.push({ target, order: ts.map(t => t.enemy), r: chain(g, target, def, waves, Math.min(trials, 400), 60 + out.length) });
  }
  return out.sort((a, b) => a.r.hold - b.r.hold);
}

/* Stress test: the hand count of an enemy stack has been short before (Baltic, UK R15: 3
   infantry, 1 artillery and 1 fighter more than counted). Re-run with a quarter more of each
   attacking land and air type so a near-miss shows before it happens. */
function stress(g, t, trials) {
  const all = t.desc.attackers.concat(...t.desc.amphib.map(x => x.cargo));
  const by = {};
  for (const u of all) if (!UNITS[u.type].sea) (by[u.type] = by[u.type] || []).push(u);
  const extra = [];
  for (const [type, us] of Object.entries(by)) for (let k = 0; k < Math.ceil(us.length / 4); k++) extra.push({ type, power: us[0].power, space: us[0].space });
  if (!extra.length) return null;
  const desc = Object.assign({}, t.desc, { attackers: t.desc.attackers.concat(extra.map(u => Object.assign({}, u))) });
  const r = simulate(g, desc, { trials: Math.min(trials, 1500), seed: 777 });
  return { r, extra: countTypes(extra) };
}

function defenseNeeded(g, t, side, holdTarget, trials) {
  const s = g.space(t.target);
  if (s.sea) return null;
  const owner = g.owner[t.target];
  const hold0 = 1 - t.lose;
  if (hold0 >= holdTarget) return { add: 0, hold: hold0 };
  for (let k = 1; k <= 25; k++) {
    const extra = Array.from({ length: k }, () => ({ type: "infantry", power: owner }));
    const r = simulate(g, Object.assign({}, t.desc, { extraDefenders: extra }), { trials, seed: 4242 + k });
    const hold = 1 - r.captured;
    if (hold >= holdTarget) return { add: k, hold, ipc: 3 * k };
  }
  return { add: ">25", hold: null };
}

// ---------------------------------------------------------------- opportunities
function economical(g, desc, sea, trials) {
  // add attackers cheapest-to-lose first (amphib landings kept whole) until ≥90%
  const pool = desc.attackers.slice().sort((a, b) => OOL_ATTACK.indexOf(a.type) - OOL_ATTACK.indexOf(b.type));
  const need = 0.9;
  const base = { target: desc.target, amphib: desc.amphib, bombard: desc.bombard };
  const score = (r) => sea ? r.attackerWins : r.captured;
  const land = pool.filter(u => UNITS[u.type].land), rest = pool.filter(u => !UNITS[u.type].land);
  const ordered = land.concat(rest);
  for (let k = 1; k <= ordered.length; k++) {
    const d = Object.assign({}, base, { attackers: ordered.slice(0, k) });
    if (!d.attackers.length && !d.amphib.length) continue;
    const r = simulate(g, d, { trials: Math.min(trials, 1500), seed: 9000 + k });
    if (score(r) >= need) return { desc: d, r: simulate(g, d, { trials, seed: 9100 + k }) };
  }
  return null;
}

function counterRisk(g, side, target, survivorTypes, me, trials) {
  const g2 = Game.restore(g.snapshot(), MAP);
  const s = g2.space(target);
  if (!s.sea) g2.owner[target] = me;
  g2.units = g2.units.filter(u => !(u.space === target && !UNITS[u.type].facility));
  for (const t of survivorTypes) g2._spawn(t, me, target);
  let worst = null;
  for (const enemy of enemyOrder(g2, side)) {
    const e = attackReach(g2, enemy).get(target);
    if (!e) continue;
    const desc = toBattle(target, e);
    if (!desc.attackers.length && !desc.amphib.length) continue;
    if (!s.sea && !desc.attackers.some(u => UNITS[u.type].land) && !desc.amphib.length && !survivorTypes.length) continue;
    const r = simulate(g2, desc, { trials, seed: 31337 });
    const lose = s.sea ? r.attackerWins + r.mutualDestruction : r.captured;
    if (!worst || lose > worst.lose) worst = { enemy, lose, units: countTypes(desc.attackers.concat(...desc.amphib.map(a => a.cargo))) };
  }
  return worst;
}

function opportunities(g, side, opts) {
  const me = g.current;
  if (SIDES[me] !== side) return null;
  const reach = attackReach(g, me);
  const out = [];
  for (const [target, e] of reach) {
    const s = g.space(target);
    const desc = toBattle(target, e);
    if (!desc.attackers.length && !desc.amphib.length) continue;
    if (!s.sea && !desc.attackers.some(u => UNITS[u.type].land) && !desc.amphib.length) continue; // need land to capture
    const r = simulate(g, desc, { trials: opts.trials, seed: 500 + out.length });
    const win = s.sea ? r.attackerWins : r.captured;
    out.push({ target, desc, r, win, e });
  }
  out.sort((a, b) => (b.win >= 0.5) - (a.win >= 0.5) || (b.r.expSwing + (g.space(b.target).ipc || 0) * 2) - (a.r.expSwing + (g.space(a.target).ipc || 0) * 2));
  return out;
}

// ---------------------------------------------------------------- explicit battles
function pickUnits(g, power, spaceName, list, { cargo = false } = {}) {
  const sid = resolveSpace(spaceName);
  const picked = [];
  for (const [unitName, n] of Object.entries(list)) {
    const type = resolveUnit(unitName);
    let avail = g.unitsAt(sid, u => u.power === power && u.type === type && (cargo ? !!u.onTransport : !u.onTransport));
    if (cargo && avail.length < n) {
      // not aboard yet: take it from a coast bordering the zone (it loads this turn)
      for (const nb of g.space(sid).conn) avail = avail.concat(g.unitsAt(nb, u => u.power === power && u.type === type && !u.onTransport));
    }
    avail = avail.filter(u => !picked.includes(u));
    if (avail.length < n) throw new Error(`${spaceName}: asked for ${n} ${type}, only ${avail.length} ${power} ${type} there`);
    picked.push(...avail.slice(0, n));
  }
  return { sid, picked };
}

function explicitBattles(g, spec, trials) {
  const L = ["## Battles you asked about"];
  for (const b of spec.battles || [spec]) {
    const power = resolvePower(b.attacker || g.current);
    const target = resolveSpace(b.target);
    const desc = { target, attackers: [], amphib: [], bombard: [] };
    for (const [sp, list] of Object.entries(b.from || {})) desc.attackers.push(...pickUnits(g, power, sp, list).picked);
    for (const [zone, list] of Object.entries(b.amphib || {})) { const p = pickUnits(g, power, zone, list, { cargo: true }); desc.amphib.push({ zone: p.sid, cargo: p.picked }); }
    for (const [zone, list] of Object.entries(b.bombard || {})) desc.bombard.push(...pickUnits(g, power, zone, list).picked);
    if (b.add_defenders) {
      desc.extraDefenders = [];
      const defPower = g.owner[target] || (g.unitsAt(target, u => !g.isFriendly(power, u.power))[0] || {}).power;
      for (const [un, n] of Object.entries(b.add_defenders)) for (let i = 0; i < n; i++) desc.extraDefenders.push({ type: resolveUnit(un), power: defPower });
    }
    if (b.sbr) {
      const r = simulateSBR(g, target, desc.attackers.filter(u => u.type === "bomber"), { trials });
      L.push(`**Strategic bombing of ${name(g, target)}** with ${r.bombers} bomber(s): expected factory damage ${f1(r.expDamage)} (cap ${r.damageCap}, existing ${r.existingDamage}); the factory fires 1 die per bomber (hit on 1) → expected bombers lost ${f1(r.expBombersLost)} (${f1(r.expIPCLost)} IPC). Each bomber that survives rolls 1d6 damage (avg 3.5).`);
      continue;
    }
    const r = simulate(g, desc, { trials, seed: 77 });
    const att = countTypes(desc.attackers.concat(...desc.amphib.map(a => a.cargo)));
    L.push(battleLines(g, r, `${NAMES[power]} attacks ${name(g, target)} with ${att}${desc.bombard.length ? " + bombardment by " + countTypes(desc.bombard) : ""}${b.add_defenders ? " (with added defenders)" : ""}`));
    L.push(`  - Defenders: ${countTypes(g.unitsAt(target, u => !g.isFriendly(power, u.power) && !UNITS[u.type].facility && !(g.space(target).sea && UNITS[u.type].land))) || "none"}`);
    L.push("");
  }
  return L.join("\n");
}

/* Every report ends with the capitals two enemy turns out, so the warning can't be skipped. */
function capitalWatch(g, side) {
  const caps = POWERS.filter(p => SIDES[p] === side && g.capitalHeld(p)).map(p => g.capitalOf(p));
  return "## Capital watch — this enemy turn and the next\n" + caps.map(c => siegeReport(g, siege(g, side, c, { windows: 2, trials: 200 }))).join("\n\n");
}

// ---------------------------------------------------------------- main
function main() {
  const a = args(process.argv.slice(2));
  if (!a._[0]) { console.error("usage: node tools/analyze.js <position.json> [--battle b.json] [--trials N] [--hold 0.8] [--json out.json]"); process.exit(2); }
  const spec = JSON.parse(fs.readFileSync(a._[0], "utf8"));
  // The game folder's game.json says which side Joe plays in THIS game.
  const meta = Games.gameFor(a._[0]);
  const preWarn = [];
  if (meta) {
    if (!spec.side) spec.side = meta.joe;
    else if (String(spec.side).toLowerCase() !== meta.joe) preWarn.push(`position says side "${spec.side}" but game.json says Joe plays ${meta.joe} — check which game this is`);
  }
  const { game: g, side, warnings } = loadPosition(spec);
  warnings.unshift(...preWarn);
  const out = [];
  out.push("# Axis & Allies 1942 (2nd Edition) — position analysis · STANDARD rules");
  if (warnings.length) out.push("**Check the transcription:**\n" + warnings.map(w => "- " + w).join("\n"));
  out.push(boardSummary(g, side, meta));

  if (a.battle) {
    const b = JSON.parse(fs.readFileSync(a.battle, "utf8"));
    out.push(explicitBattles(g, b, Number(a.trials) || 10000));
    console.log(out.join("\n\n"));
    return;
  }

  if (a.exposed) {
    out.push(exposed(g, side, Number(a.trials) || 1000).lines);
    out.push(capitalWatch(g, side));
    console.log(out.join("\n\n"));
    return;
  }

  const trials = Number(a.trials) || 2000;
  const holdTarget = Number(a.hold) || 0.8;
  const th = threats(g, side, { trials });
  const L = ["## Enemy threats before your next turn",
    `Each line: everything that enemy power could throw at that one space next turn (max threat). Order of play: ${POWERS.map(p => NAMES[p]).join(" → ")}.`, ""];
  const shown = th.filter(t => t.lose >= 0.05).slice(0, Number(a.top) || 15);
  if (!shown.length) L.push("No space of yours faces a meaningful attack.");
  for (const t of shown) {
    const s = g.space(t.target);
    const tags = [s.capital ? "CAPITAL" : "", s.vc ? "victory city" : "", s.ipc ? `${s.ipc} IPC` : ""].filter(Boolean).join(", ");
    const att = countTypes(t.desc.attackers.concat(...t.desc.amphib.map(x => x.cargo)));
    const def = countTypes(g.unitsAt(t.target, u => SIDES[u.power] === side && !UNITS[u.type].facility && !(s.sea && UNITS[u.type].land)));
    L.push(battleLines(g, t.r, `${NAMES[t.enemy]} → ${s.name}${tags ? " (" + tags + ")" : ""}: ${pct(t.lose)} you lose it`));
    L.push(`  - Can attack with: ${att}${t.desc.amphib.length ? " (incl. by sea from " + t.desc.amphib.map(x => x.zone).join(", ") + ")" : ""}${t.desc.bombard.length ? "; bombardment " + countTypes(t.desc.bombard) : ""}`);
    L.push(`  - You defend with: ${def || "nothing"}`);
    L.push(`  - **${defenseVerdict(t.r).text}**`);
    L.push(`  - What you most likely keep: ${t.r.defenderSurvivors.slice(0, 3).map(x => `${x.units} (${pct(x.pct)})`).join(" · ")}`);
    const more = stress(g, t, trials);
    if (more) L.push(`  - If they bring a quarter more than counted (${more.extra}): ${defenseVerdict(more.r).text}`);
    const need = defenseNeeded(g, t, side, holdTarget, Math.min(trials, 1500));
    if (need && need.add) L.push(`  - To hold ${pct(holdTarget)}: add **${need.add} infantry** (${need.ipc || "?"} IPC) or the equivalent defense${need.hold ? ` → ${pct(need.hold)} hold` : ""}. Infantry is the cheapest defense: 2 defense for 3 IPC.`);
    L.push("");
  }
  out.push(L.join("\n"));

  out.push(capitalWatch(g, side));

  const opps = opportunities(g, side, { trials });
  if (opps) {
    const O = [`## Your attacks this turn (${NAMES[g.current]})`, "Max force first, then the cheapest force that still wins ≥90%, then the counterattack risk if you take it.", ""];
    for (const o of opps.filter(x => x.win >= 0.2).slice(0, Number(a.top) || 12)) {
      const s = g.space(o.target);
      const att = countTypes(o.desc.attackers.concat(...o.desc.amphib.map(x => x.cargo)));
      O.push(battleLines(g, o.r, `${s.name}${s.ipc ? ` (${s.ipc} IPC${s.vc ? ", victory city" : ""}${s.capital ? ", CAPITAL" : ""})` : ""} — everything that can reach: ${att}`));
      O.push(`  - Defenders: ${countTypes(g.unitsAt(o.target, u => !g.isFriendly(g.current, u.power) && !UNITS[u.type].facility && !(s.sea && UNITS[u.type].land))) || "none (walk in)"}`);
      const eco = o.win >= 0.9 ? economical(g, o.desc, !!s.sea, trials) : null;
      if (eco) O.push(`  - Cheapest ≥90% force: ${countTypes(eco.desc.attackers.concat(...eco.desc.amphib.map(x => x.cargo)))} → ${pct(s.sea ? eco.r.attackerWins : eco.r.captured)}, expected loss ${f1(eco.r.expAttackerLoss)} IPC`);
      const best = (eco || o).r.attackerSurvivors[0];
      if (best && best.units !== "nothing") {
        const types = [];
        for (const part of best.units.split(", ")) { const [n, t] = part.split(" "); for (let i = 0; i < +n; i++) types.push(t.replace("(damaged)", "")); }
        const keepTypes = s.sea ? types : types.filter(t => UNITS[t] && !UNITS[t].air);
        const c = counterRisk(g, side, o.target, keepTypes, g.current, Math.min(trials, 1500));
        if (c) O.push(`  - Counterattack: ${NAMES[c.enemy]} could retake it with ${c.units} → ${pct(c.lose)} you lose it again (your likely survivors: ${countTypes(keepTypes.map(t => ({ type: t }))) || "none"}; planes fly home)`);
      }
      O.push("");
    }
    out.push(O.join("\n"));
  }
  out.push("_Method: every battle is simulated with the game's own combat code under the standard rules (artillery support, battleship 2 hits, AA guns, sub surprise strike/destroyers, bombardment, amphibious landings). Casualties: cheapest/weakest first, battleship's free hit first, attacker keeps its last land unit to capture. No retreats. ± is a 95% confidence interval. Amphibious reach counts troops aboard plus troops bordering the transport's zone._");
  console.log(out.join("\n\n"));
  if (a.json) fs.writeFileSync(a.json, JSON.stringify({ threats: th.map(t => ({ enemy: t.enemy, target: t.target, lose: t.lose, r: t.r })), opportunities: opps && opps.map(o => ({ target: o.target, win: o.win, r: o.r })) }, null, 1));
}

if (require.main === module) main();
module.exports = { threats, exposed, inARow, capitalWatch, opportunities, explicitBattles, boardSummary };
void path;
