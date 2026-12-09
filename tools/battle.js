#!/usr/bin/env node
/* Battle cards — one row per combat option, the whole cost of it (Joe, 2026-12-08, after the
   Baltic: "probability of winning with IPC losses on both parties and then probability of
   holding with IPC losses", and the counterattack on whatever stays).

     node tools/battle.js <position.json> <cards.json> [--trials 800]

   cards.json:
   { "options": [ {
       "name": "W Australia: tank + inf + 2F",
       "attacker": "japan", "target": "western_australia",
       "from":    { "eastern_australia": { "tank": 1 }, "sz37": { "fighter": 2 } },
       "amphib":  { "sz46": { "new_guinea": { "infantry": 1 } } }, // unload zone: { from: units }, or { units } aboard / on its coast
       "bombard": { "sz46": { "battleship": 1 } },
       "stay":    { "infantry": 2 },                      // moved in after the battle (noncombat)
       "after":   { "sz46": { "transport": 1 } }          // our other stacks to check, as they will stand
   } ] }

   Every trial is chained: the attack is rolled; if we capture, our surviving land units (planes
   leave) plus "stay" face the MAX counterattack of every enemy power that moves before the
   attacker's next turn, one power after another, from the units on the board (reach.js:
   movement, air range with a landing, transports, bombardment). "after" stacks are checked
   against the same max threat, with the target's owner set by how the attack went, because
   capturing a territory removes it as an enemy landing spot.
   NET IPC = (their losses − our losses) over every battle + the territory's IPC if we still
   hold it at our next collection. Spread: 10th–90th percentile of NET. */
"use strict";
const fs = require("fs");
const { loadPosition, resolveSpace, resolvePower, resolveUnit, UNITS, POWERS, SIDES } = require("./analyzer/position.js");
const { simulate, tuv } = require("./analyzer/sim.js");
const { attackReach, toBattle } = require("./analyzer/reach.js");

const LAND_OOL = ["aaa", "infantry", "artillery", "bomber", "tank", "fighter"];
const P = (x) => (100 * x).toFixed(1) + "%";
const R = (x) => Math.round(x);

function pick(g, power, spaceName, list, cargo) {
  const sid = resolveSpace(spaceName);
  const out = [];
  for (const [un, n] of Object.entries(list)) {
    const type = resolveUnit(un);
    let avail = g.unitsAt(sid, u => u.power === power && u.type === type && (cargo ? !!u.onTransport : !u.onTransport));
    if (cargo && avail.length < n) for (const nb of g.space(sid).conn) avail = avail.concat(g.unitsAt(nb, u => u.power === power && u.type === type && !u.onTransport));
    avail = avail.filter(u => !out.includes(u));
    if (avail.length < n) throw new Error(`${spaceName}: asked for ${n} ${type}, the board has ${avail.length} ${power} ${type}`);
    out.push(...avail.slice(0, n));
  }
  return { sid, units: out };
}
const counts = (str) => { const o = {}; for (const m of String(str || "").matchAll(/(\d+) ([a-z]+)/g)) o[m[2]] = (o[m[2]] || 0) + +m[1]; return o; };
const mk = (power, c) => Object.entries(c).flatMap(([t, n]) => Array.from({ length: n }, () => ({ type: resolveUnit(t), power })));
const text = (units) => { const c = {}; for (const u of units) c[u.type] = (c[u.type] || 0) + 1; return Object.entries(c).map(([t, n]) => `${n} ${t}`).join(", ") || "nothing"; };
const pctl = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))] || 0; };

/** Enemy powers that move after `power` and before its next turn, in order. */
function counterPowers(power) {
  const i = POWERS.indexOf(power), out = [];
  for (let k = 1; k < POWERS.length; k++) { const p = POWERS[(i + k) % POWERS.length]; if (SIDES[p] !== SIDES[power]) out.push(p); }
  return out;
}

/** Max threat to `space` from each counter power, with `space` owned by `owner`. */
function maxThreats(g, space, owner, attacker) {
  const saved = g.owner[space];
  // after we take it, the enemy units that stood there are dead: they can't counter (or be loaded)
  const gone = owner ? g.units.filter(u => !u.dead && u.space === space && SIDES[u.power] !== SIDES[attacker]) : [];
  for (const u of gone) u.dead = true;
  if (owner) g.owner[space] = owner;
  try {
    return counterPowers(attacker).map(p => {
      const e = attackReach(g, p, { focus: space }).get(space);
      return e ? { power: p, desc: toBattle(space, e) } : null;
    }).filter(x => x && (x.desc.attackers.length || x.desc.amphib.length));
  } finally { g.owner[space] = saved; for (const u of gone) u.dead = false; }
}
const threatText = (ts) => ts.map(t => `${t.power} ${text(t.desc.attackers.concat(...t.desc.amphib.map(a => a.cargo)))}${t.desc.bombard.length ? " + bombard " + text(t.desc.bombard) : ""}`).join(" → ") || "nothing can reach";

/** Defenders `def` (unit list) vs each threat in order, one trial. Returns { held, ourLoss, theirLoss, left }. */
function chain(g, space, def, threats, seed) {
  let cur = def.slice(), ourLoss = 0, theirLoss = 0;
  for (let k = 0; k < threats.length; k++) {
    if (!cur.length) { // empty: anything with a land unit walks in
      const land = threats[k].desc.attackers.some(u => UNITS[u.type].land) || threats[k].desc.amphib.length;
      if (land && !g.space(space).sea) return { held: false, ourLoss, theirLoss, left: [] };
      continue;
    }
    const r = simulate(g, Object.assign({}, threats[k].desc, { defenders: cur }), { trials: 1, seed: seed + 97 * k, oolDefend: g.space(space).sea ? undefined : LAND_OOL });
    ourLoss += r.expDefenderLoss; theirLoss += r.expAttackerLoss;
    if (r.captured >= 1 || (g.space(space).sea && r.attackerWins >= 1)) return { held: false, ourLoss, theirLoss, left: [] };
    const left = counts(r.defenderSurvivors[0] && r.defenderSurvivors[0].units);
    const next = [];
    for (const [t, n] of Object.entries(left)) { const pool = cur.filter(u => u.type === t && !next.includes(u)); next.push(...pool.slice(0, n)); }
    cur = next;
  }
  return { held: true, ourLoss, theirLoss, left: cur };
}

/* No attack, only stacks to hold ("target" left out): each "after" stack vs the max threat. */
function holdCard(g, o, trials) {
  const power = resolvePower(o.attacker || g.current);
  const after = Object.entries(o.after || {}).map(([z, l]) => ({ sid: resolveSpace(z), us: mk(power, l) }));
  const temp = after.flatMap(a => a.us.map(u => ({ id: g.nextUnitId++, type: u.type, power, space: a.sid, moved: 0, hits: 0, cargo: [] })));
  g.units.push(...temp);
  try { for (const a of after) a.ts = maxThreats(g, a.sid, null, power); } finally { g.units = g.units.filter(u => !temp.includes(u)); }
  const net = [], aft = after.map(() => ({ held: 0, us: 0, them: 0 }));
  for (let i = 0; i < trials; i++) {
    let us = 0, them = 0;
    after.forEach((a, k) => { const c = chain(g, a.sid, a.us, a.ts, 1000 + i * 7919 + k); aft[k].us += c.ourLoss; aft[k].them += c.theirLoss; if (c.held) aft[k].held++; us += c.ourLoss; them += c.theirLoss; });
    net.push(them - us);
  }
  const avg = net.reduce((x, y) => x + y, 0) / trials;
  return { name: o.name || "hold", target: null, ipc: 0, attack: null, counter: null,
    after: after.map((a, k) => ({ zone: a.sid, us: text(a.us), hold: aft[k].held / trials, lossUs: aft[k].us / trials, lossThem: aft[k].them / trials, byWin: threatText(a.ts), byLose: threatText(a.ts) })),
    net: { avg, p10: pctl(net, 0.1), p90: pctl(net, 0.9), noCounter: 0 } };
}

function card(g, o, trials) {
  if (!o.target) return holdCard(g, o, trials);
  const power = resolvePower(o.attacker || g.current);
  const target = resolveSpace(o.target);
  const sea = g.space(target).sea;
  const desc = { target, attackers: [], amphib: [], bombard: [] };
  for (const [sp, l] of Object.entries(o.from || {})) desc.attackers.push(...pick(g, power, sp, l).units);
  // amphib: { zone: {unit: n} } (aboard or on a coast of that zone) or { zone: { fromSpace: {unit: n} } }
  for (const [z, l] of Object.entries(o.amphib || {})) {
    const nested = Object.values(l).some(v => typeof v === "object");
    if (!nested) { const p = pick(g, power, z, l, true); desc.amphib.push({ zone: p.sid, cargo: p.units }); continue; }
    const cargo = [];
    for (const [src, l2] of Object.entries(l)) cargo.push(...pick(g, power, src, l2, g.space(resolveSpace(src)).sea).units);
    desc.amphib.push({ zone: resolveSpace(z), cargo });
  }
  for (const [z, l] of Object.entries(o.bombard || {})) desc.bombard.push(...pick(g, power, z, l).units);
  const stay = mk(power, o.stay || {});
  const ipc = sea ? 0 : (g.space(target).ipc || 0);
  const defNow = g.unitsAt(target, u => !g.isFriendly(power, u.power) && !UNITS[u.type].facility && !(sea && UNITS[u.type].land));

  const winThreats = maxThreats(g, target, sea ? null : power, power);
  // other stacks, as they will stand at the end of our turn: all on the board at once (our
  // Burma stack blocks the road to India), and the attack's outcome decides who owns the target
  // and whether its defenders are still alive (a captured territory is no enemy landing spot)
  const after = Object.entries(o.after || {}).map(([z, l]) => ({ sid: resolveSpace(z), us: mk(power, l) }));
  const temp = after.flatMap(a => a.us.map(u => ({ id: g.nextUnitId++, type: u.type, power, space: a.sid, moved: 0, hits: 0, cargo: [] })));
  g.units.push(...temp);
  try {
    const savedOwner = g.owner[target];
    const killed = defNow.slice();
    if (!sea) g.owner[target] = power;
    for (const u of killed) u.dead = true;
    for (const a of after) a.tsWin = maxThreats(g, a.sid, null, power);
    for (const u of killed) u.dead = false;
    g.owner[target] = savedOwner;
    for (const a of after) a.tsLose = maxThreats(g, a.sid, null, power);
  } finally { g.units = g.units.filter(u => !temp.includes(u)); }

  const N = trials, net = [], net0 = [], att = { win: 0, us: 0, them: 0, usL: [] };
  const ctr = { n: 0, held: 0, us: 0, them: 0, usL: [] };
  const aft = after.map(() => ({ held: 0, us: 0, them: 0 }));
  const keepDist = new Map();
  for (let i = 0; i < N; i++) {
    const seed = 1000 + i * 7919;
    const r = simulate(g, desc, { trials: 1, seed, oolDefend: sea ? undefined : LAND_OOL });
    const won = sea ? r.attackerWins >= 1 : r.captured >= 1;
    let us = r.expAttackerLoss, them = r.expDefenderLoss, terr = 0;
    net0.push(them - us + (won ? ipc : 0));
    att.us += us; att.them += them; att.usL.push(us);
    const surv = r.attackerSurvivors[0] ? r.attackerSurvivors[0].units : "nothing";
    if (won) {
      att.win++;
      keepDist.set(surv, (keepDist.get(surv) || 0) + 1);
      const all = mk(power, counts(surv)).filter(u => sea ? UNITS[u.type].sea : (UNITS[u.type].land));
      const c = chain(g, target, all.concat(stay), winThreats, seed + 1);
      ctr.n++; ctr.us += c.ourLoss; ctr.them += c.theirLoss; ctr.usL.push(c.ourLoss); if (c.held) { ctr.held++; terr = ipc; }
      us += c.ourLoss; them += c.theirLoss;
    }
    after.forEach((a, k) => {
      const c = chain(g, a.sid, a.us, won ? a.tsWin : a.tsLose, seed + 5 + k);
      aft[k].us += c.ourLoss; aft[k].them += c.theirLoss; if (c.held) aft[k].held++;
      us += c.ourLoss; them += c.theirLoss;
    });
    net.push(them - us + terr);
  }
  const avg = net.reduce((s, x) => s + x, 0) / N;
  const keep = [...keepDist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} ${P(v / N)}`).join(" · ");
  return {
    name: o.name || `${power} → ${target}`, target, ipc,
    attack: { win: att.win / N, us: att.us / N, them: att.them / N, usBad: pctl(att.usL, 0.75), forces: `${text(desc.attackers.concat(...desc.amphib.map(a => a.cargo)))}${desc.bombard.length ? " + bombard " + text(desc.bombard) : ""} vs ${text(defNow)}`, keep },
    counter: ctr.n ? { hold: ctr.held / ctr.n, us: ctr.us / ctr.n, them: ctr.them / ctr.n, usBad: pctl(ctr.usL, 0.75), by: threatText(winThreats), stay: text(stay) } : null,
    after: after.map((a, k) => ({ zone: a.sid, us: text(a.us), hold: aft[k].held / N, lossUs: aft[k].us / N, lossThem: aft[k].them / N, byWin: threatText(a.tsWin), byLose: threatText(a.tsLose) })),
    net: { avg, p10: pctl(net, 0.1), p90: pctl(net, 0.9), noCounter: net0.reduce((x, y) => x + y, 0) / N },
  };
}

function report(cards) {
  const L = ["| Option | WIN | IPC lost us / them (bad 1 in 4) | Counter: HOLD | IPC lost us / them (bad 1 in 4) | Other stacks HOLD | NET IPC (10%–90%) | NET if no counter |", "|---|--:|---|--:|---|---|---|--:|"];
  for (const c of cards) {
    const a = c.attack, k = c.counter;
    const oth = c.after.map(x => `${x.zone} ${P(x.hold)}`).join(", ") || "—";
    if (!a) { L.push(`| ${c.name} | no attack | — | — | — | ${oth} | **${c.net.avg >= 0 ? "+" : ""}${R(c.net.avg)}** (${R(c.net.p10)} to ${R(c.net.p90)}) | 0 |`); continue; }
    L.push(`| ${c.name} | ${P(a.win)} | ${R(a.us)} / ${R(a.them)} (${R(a.usBad)}) | ${k ? P(k.hold) : "—"} | ${k ? R(k.us) + " / " + R(k.them) + " (" + R(k.usBad) + ")" : "—"} | ${oth} | **${a.win || c.after.length ? (c.net.avg >= 0 ? "+" : "") + R(c.net.avg) : "—"}** (${R(c.net.p10)} to ${R(c.net.p90)}) | ${c.net.noCounter >= 0 ? "+" : ""}${R(c.net.noCounter)} |`);
  }
  L.push("");
  for (const c of cards) {
    if (!c.attack) { L.push(`- **${c.name}**:` + c.after.map(x => ` ${x.zone} (${x.us}) faces ${x.byWin}: lose ${R(x.lossUs)} / they ${R(x.lossThem)}.`).join("")); continue; }
    L.push(`- **${c.name}**: ${c.attack.forces}. Keep: ${c.attack.keep || "—"}.` +
      (c.counter ? ` Counter (max): ${c.counter.by}${c.counter.stay !== "nothing" ? `; we move in ${c.counter.stay}` : ""}.` : "") +
      c.after.map(x => ` ${x.zone} (${x.us}) faces ${x.byWin === x.byLose ? x.byWin : `if we win: ${x.byWin}; if we lose: ${x.byLose}`}: lose ${R(x.lossUs)} / they ${R(x.lossThem)}.`).join(""));
  }
  L.push("", "NET = their IPC lost − ours over the attack, the counter and the other stacks, + the territory's IPC if still ours at our next collection (assumes every max counter is made, even a losing one). NET if no counter = the attack alone + the territory. Counter = everything each enemy power could send, in turn order.");
  return L.join("\n");
}

function main() {
  const argv = process.argv.slice(2);
  const files = argv.filter(a => !a.startsWith("--"));
  const ti = argv.indexOf("--trials");
  const trials = ti >= 0 ? Number(argv[ti + 1]) : 800;
  if (files.length < 2) { console.error("usage: node tools/battle.js <position.json> <cards.json> [--trials 800]"); process.exit(2); }
  const spec = JSON.parse(fs.readFileSync(files[0], "utf8"));
  const cardsSpec = JSON.parse(fs.readFileSync(files[1], "utf8"));
  const { game: g } = loadPosition(spec);
  console.log(report((cardsSpec.options || [cardsSpec]).map(o => card(g, o, trials))));
}

if (require.main === module) main();
module.exports = { card, report, counterPowers, maxThreats };
