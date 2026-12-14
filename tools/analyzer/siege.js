/* Capital watch — will a capital (or any key space) still stand one, two or more enemy
   turns from now, if EVERY enemy power hits it one after another?

   Why this exists: game 2, round 24, Berlin fell to the Soviets. Every turn the report had said
   "UK alone 100%, Soviets alone 100%" — true, and useless: the UK bleeds the stack, then the US,
   then the Soviets walk in. And each turn looked only at the units already next door, so Berlin
   went from "holds" on G22 to "5%" on G23 with no warning in between. The stacks that did it
   were on the board two turns earlier.

   It needs nothing but the position file (the older forecast.js needs a hand-written scenario,
   which is why it was run once, in round 14, and never again).

   Window 1 = the enemy turns before the owner of the space moves again, from attackReach (exact).
   Window k = the enemy waits and comes with everything that can have arrived by then:
     land units within k moves (tanks 2k) overland, sea lift of 2 per transport per turn,
     planes re-based closer, and the money: each enemy's income bought as infantry that can
     still arrive, else fighters. The owner of the space spends its whole income on infantry there.
   Estimates from window 2 on: they ignore Joe's units standing in the way (a blocker buys a turn)
   and assume the enemy does not spend units elsewhere. Read them as "what must I be ready for". */
"use strict";
const { UNITS, POWERS, SIDES } = require("./position.js");
const { simulate, tuv } = require("./sim.js");
const { attackReach, toBattle } = require("./reach.js");

const isLand = (u) => UNITS[u.type].land && u.type !== "aaa";
const NAMES = { soviet: "Soviets", germany: "Germany", uk: "UK", japan: "Japan", us: "US" };

function bfs(g, from, pass) {
  const d = new Map([[from, 0]]), q = [from];
  while (q.length) { const x = q.shift(); for (const y of g.space(x).conn || []) if (!d.has(y) && g.space(y) && pass(g.space(y))) { d.set(y, d.get(x) + 1); q.push(y); } }
  return d;
}

/* Enemy powers in the order they strike in one window (between two turns of `owner`). */
function windowOrder(side, owner) {
  const i = POWERS.indexOf(owner), out = [];
  for (let k = 1; k < POWERS.length; k++) { const p = POWERS[(i + k) % POWERS.length]; if (SIDES[p] !== side) out.push(p); }
  return out;
}
/* Enemies still to move before `owner`'s next turn, from the power whose turn it is now. */
function remaining(g, side, owner) {
  const out = [];
  for (let k = 0; k < POWERS.length; k++) {
    const p = POWERS[(g.turnIndex + k) % POWERS.length];
    if (p === owner) { if (k === 0) continue; break; }
    if (SIDES[p] !== side) out.push(p);
  }
  return out;
}

const counts = (units) => { const c = {}; for (const u of units) if (!UNITS[u.type].facility) c[u.type] = (c[u.type] || 0) + 1; return c; };
const text = (units) => Object.entries(counts(units)).map(([t, n]) => `${n} ${t}`).join(", ") || "nothing";

/* What `power` can throw at `target` in window k (k >= 2), from where its units stand now. */
function projected(g, power, target, k) {
  const land = bfs(g, target, s => !s.sea && !s.impassable), air = bfs(g, target, s => !s.impassable);
  const shore = (g.space(target).conn || []).filter(z => g.space(z).sea);
  const sea = new Map();
  for (const z of shore) for (const [a, n] of bfs(g, z, s => !!s.sea)) if (!sea.has(a) || sea.get(a) > n) sea.set(a, n);
  const mine = g.units.filter(u => !u.dead && u.power === power && !UNITS[u.type].facility);
  const out = [], used = new Set();
  const take = (u) => { used.add(u.id); out.push({ type: u.type, power, space: u.space }); };
  for (const u of mine) if (!u.onTransport && isLand(u) && land.has(u.space) && land.get(u.space) <= k * UNITS[u.type].move) take(u);
  const ships = mine.filter(u => UNITS[u.type].transport && sea.has(u.space) && sea.get(u.space) <= 2 * k);
  let lift = 2 * ships.length * k;
  // cargo: aboard, or on a coast a transport can call at and still arrive
  const coast = (sp) => (g.space(sp).conn || []).some(z => g.space(z).sea && sea.has(z) && sea.get(z) <= 2 * k);
  const pool = mine.filter(u => !used.has(u.id) && isLand(u) && (u.onTransport || coast(u.space)))
    .sort((a, b) => UNITS[b.type].attack - UNITS[a.type].attack);
  for (const u of pool) { if (lift <= 0) break; take(u); lift--; }
  // planes on a carrier that is not already in reach stay with their fleet: counting the Pacific
  // carriers' fighters over Berlin made every line an alarm, and an alarm that is always on is noise
  for (const u of mine) if (UNITS[u.type].air && air.has(u.space)) {
    if (g.space(u.space).sea && air.get(u.space) > UNITS[u.type].move - 1) continue;
    const m = UNITS[u.type].move; // last leg must leave one move to land; earlier turns re-base
    if (air.get(u.space) <= m * (k - 1) + m - 1) take(u);
  }
  // money: k-1 purchases are on the board and able to fight by window k
  const income = g.capitalHeld(power) ? g.production(power) : 0;
  const fac = g.units.filter(u => u.type === "factory" && g.owner[u.space] === power);
  const built = [];
  for (let turn = 1; turn < k; turn++) {
    let money = turn === 1 ? Math.max(g.ipc[power] || 0, income) : income;
    const left = k - turn; // moves the new unit still has before window k ends
    for (const f of fac) {
      let cap = g.mobilizeCapacity(f.space);
      const walks = land.has(f.space) && land.get(f.space) <= left;
      while (cap > 0 && money >= 3 && (walks || (lift > 0 && coast(f.space)))) { built.push({ type: "infantry", power, space: f.space }); money -= 3; cap--; if (!walks) lift--; }
      while (cap > 0 && money >= 10 && air.has(f.space) && air.get(f.space) <= 4 * (left - 1) + 3) { built.push({ type: "fighter", power, space: f.space }); money -= 10; cap--; }
    }
  }
  return { units: out, built };
}

/* Fight the waves in order on one stack, survivors carried over. */
function chain(g, target, defenders, waves, trials, seed) {
  const n = waves.length, takes = Array(n).fill(0);
  let hold = 0, us = 0, them = 0;
  const bad = [];
  const isSea = !!g.space(target).sea;
  for (let t = 0; t < trials; t++) {
    let cur = defenders.map(u => ({ type: u.type, power: u.power, space: target, hits: u.hits || 0 })), fell = false, lost = 0;
    for (let w = 0; w < n && !fell; w++) {
      if (!waves[w].desc) continue;
      if (!cur.length && !isSea) { if (waves[w].land) { takes[w]++; fell = true; } continue; }
      simulate(g, Object.assign({}, waves[w].desc, { target, defenders: cur }), { trials: 1, seed: seed + t * 101 + w * 7, oolDefend: waves[w].ool, onTrial: (b) => {
        lost += tuv(b.def.filter(u => u.dead)); them += tuv(b.att.filter(u => u.dead));
        const alive = b.def.filter(u => !u.dead && !UNITS[u.type].facility);
        const captured = isSea ? !alive.length : b.result && b.result.captured;
        cur = alive.map(u => ({ type: u.type, power: u.power, space: target, hits: 0 }));
        if (captured) { takes[w]++; fell = true; }
      } });
    }
    if (!fell) hold++;
    us += lost; bad.push(lost);
  }
  bad.sort((a, b) => a - b);
  return { hold: hold / trials, us: us / trials, them: them / trials, bad: bad[Math.floor(trials * 0.75)], takes: takes.map(x => x / trials) };
}

function waveFor(g, power, target, k) {
  if (k === 1) {
    const e = attackReach(g, power, { focus: target }).get(target);
    if (!e) return { power, desc: null, units: [], built: [], land: false };
    const desc = toBattle(target, e), units = desc.attackers.concat(...desc.amphib.map(a => a.cargo));
    return { power, desc: units.length ? desc : null, units, built: [], land: units.some(isLand) };
  }
  const p = projected(g, power, target, k), units = p.units.concat(p.built);
  return { power, desc: units.length ? { target, attackers: units, amphib: [], bombard: [] } : null, units, built: p.built, land: units.some(isLand) };
}

/** One space, windows 1..n. opts: windows, trials, floor, add (extra units there), buy:false = owner buys nothing. */
function siege(g, side, target, opts = {}) {
  const trials = opts.trials || 300, floor = opts.floor || 0.8, windows = opts.windows || 2;
  const owner = g.owner[target];
  const here = g.unitsAt(target, u => SIDES[u.power] === side && !UNITS[u.type].facility).map(u => ({ type: u.type, power: u.power }));
  for (const [t, n] of Object.entries(opts.add || {})) for (let i = 0; i < n; i++) here.push({ type: t, power: owner });
  const factory = g.units.some(u => u.type === "factory" && u.space === target);
  const perTurn = factory && opts.buy !== false ? Math.min(g.mobilizeCapacity(target), Math.floor(g.production(owner) / 3)) : 0;
  const ownerToMove = POWERS[g.turnIndex] === owner && opts.ownTurnDone !== true;
  const rows = [];
  for (let k = 1; k <= windows; k++) {
    // purchases placed before window k: this turn's (if the owner still has to place) + one per later turn
    let firstBuy = 0;
    if (ownerToMove && perTurn) firstBuy = Math.min(g.mobilizeCapacity(target), Math.floor((g.ipc[owner] || 0) / 3));
    const add = firstBuy + perTurn * (k - 1);
    const def = here.concat(Array.from({ length: add }, () => ({ type: "infantry", power: owner })));
    const order = k === 1 ? remaining(g, side, owner) : windowOrder(side, owner);
    const waves = order.map(p => waveFor(g, p, target, k)).filter(w => w.desc);
    const all = waves.length ? chain(g, target, def, waves, trials, 11 + k) : { hold: 1, us: 0, them: 0, bad: 0, takes: [] };
    const alone = waves.map((w, i) => ({ power: w.power, hold: chain(g, target, def, [w], Math.max(100, trials >> 1), 900 + i).hold, units: text(w.units), built: text(w.built) }));
    let need = 0;
    if (all.hold < floor) {
      need = null;
      for (let x = 2; x <= 40; x += 2) {
        const r = chain(g, target, def.concat(Array.from({ length: x }, () => ({ type: "infantry", power: owner }))), waves, Math.max(80, trials >> 2), 5000 + x);
        if (r.hold >= floor) { need = x; break; }
      }
    }
    rows.push({ window: k, defenders: text(def), bought: add, order, waves: alone, all, need });
  }
  return { target, owner, floor, rows };
}

const P = (x) => Math.round(100 * x) + "%";
function report(g, res) {
  const L = [`### ${g.space(res.target).name} — every enemy in turn order, one after another (floor ${P(res.floor)})`, "",
    "| Enemy turns from now | We have there | Each one alone: WE HOLD | All in a row: WE HOLD | IPC us / them (bad case) | Infantry short |", "|--:|---|---|--:|--:|--:|"];
  for (const r of res.rows) L.push(`| ${r.window} | ${r.defenders} | ${r.waves.map(w => NAMES[w.power] + " " + P(w.hold)).join(", ") || "nobody reaches"} | **${P(r.all.hold)}** | ${Math.round(r.all.us)} / ${Math.round(r.all.them)} (${r.all.bad}) | ${r.need === 0 ? "0" : r.need == null ? "over 40" : r.need} |`);
  const first = res.rows.find(r => level(r, res.floor) !== "ok"), worst = res.rows.find(r => level(r, res.floor) === "ALARM") || first;
  L.push("");
  if (!worst) { L.push("No alarm inside this horizon."); return L.join("\n"); }
  const when = worst.window === 1 ? "BEFORE OUR NEXT TURN" : worst.window + " enemy turns from now";
  if (level(worst, res.floor) === "ALARM") L.push(`**ALARM: below the floor ${when}, ${worst.need == null ? "over 40" : worst.need} infantry short on top of a full buy.** Put this line at the top of the answer, with the plan for it: bring troops home now, a blocker, kill one of these stacks, or give the space up on purpose.`);
  else L.push(`WATCH: below the floor ${when}, ${worst.need} infantry short on top of a full buy. A few units moved home close it; send nothing away from here this turn.`);
  for (const w of worst.waves) L.push(`- ${NAMES[w.power]} brings ${w.units}${w.built !== "nothing" ? ` (of which bought by then: ${w.built})` : ""}`);
  return L.join("\n");
}

/* Back-tested on game 2: "below the floor two turns out" alone was true in 10 of 13 rounds, and an
   alarm that is nearly always on gets ignored. So it is graded by size. ALARM = the next enemy turn,
   or a hole bigger than one whole factory turn (10 infantry) on top of buying the maximum. */
function level(row, floor) {
  if (row.all.hold >= floor) return "ok";
  return row.window === 1 || row.need == null || row.need > 10 ? "ALARM" : "WATCH";
}

module.exports = { siege, report, level, chain, projected, windowOrder, remaining };
