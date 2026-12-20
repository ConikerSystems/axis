#!/usr/bin/env node
/* odds — the one command for a battle (Joe, 2026-12-20: "probability of win loss, and ipc win
   loss with a variance. be statistical and simple. hide the complexity").

     node tools/odds.js "<attackers>" "<defenders>" [options]

     node tools/odds.js "6 inf 2 art 4 tank 3 ftr" "5 inf 1 art 1 aa 2 ftr"
     node tools/odds.js "3 inf 3 tank / 3 inf 3 tank 2 ftr / 6 inf 3 tank 2 ftr" "4 inf 1 ftr"   # options side by side
     node tools/odds.js "2 ftr 1 bomber 1 ca" "1 bb 1 cv 2 ftr" --sea
     node tools/odds.js "2 inf 1 tank 3 ftr" "4 inf 1 aa" --land "2 inf 2 art" --bombard "2 bb"   # --land = from transports
     node tools/odds.js "8 inf 4 tank 2 ftr" "6 inf" --ipc 4 --stay "3 inf" --then "12 inf 4 art 4 ftr"   # + the counter
     node tools/odds.js "10 inf 8 tank 4 ftr" "14 inf 4 art 3 ftr 1 aa" --follow "4 tank 4 ftr 1 bomber"      # Germany, then Japan
     node tools/odds.js "10 inf 3 art 5 ftr" "12 inf 2 tank 4 ftr" --defend --then "4 inf 4 ftr"  # WE defend; enemies in a row
     node tools/odds.js "6 inf 4 tank 3 ftr" --pos games/<id>/r3-g.json --at caucasus --as germany  # other side from the board

   One row per option:
     WIN (or HOLD)        chance we take it (land: a land unit survives; sea: we sink everything)
     IPC lost us / them   average ± 1 standard deviation
     NET                  them − us (+ --ipc if we take it), average and the 10%–90% range
     KEEP                 what is usually left of the winner
   --then "<enemy force>" (repeatable, in turn order): each attacks what is left, one after
     another; the row adds HOLD after all of them and the NET over the whole exchange.
   --follow "<our force>" (repeatable): the one-two punch. Our next power attacks what the first
     attack left (Germany, then Japan on the same square). --reinforce "2 ftr" = what the enemy
     flies in between the two. The row adds WIN after both.
   Options: --trials N (default 4000) · --as <power> --vs <power> · --grid (unit values) · --json

   Runs the app's real combat resolver (tools/analyzer/sim.js): artillery support, AA, subs,
   destroyers, battleship hits, bombardment. Defender loses in Joe's profile order. */
"use strict";
const fs = require("fs");
const { loadPosition, startingGame, resolveSpace, resolvePower, resolveUnit, UNITS, SIDES, MAP } = require("./analyzer/position.js");
const { simulate, tuv } = require("./analyzer/sim.js");

const SHORT = { infantry: "inf", artillery: "art", tank: "tank", aaa: "AA", fighter: "ftr", bomber: "bmb", submarine: "sub",
  transport: "trn", destroyer: "DD", cruiser: "CA", carrier: "CV", battleship: "BB" };
const ORDER = Object.keys(SHORT);

/** "6 inf 2 art, 4 tank" or "6i 2a" -> { infantry: 6, artillery: 2, tank: 4 } */
function parseForce(str) {
  const out = {};
  const s = String(str || "").trim();
  if (!s || /^(none|nothing|0)$/i.test(s)) return out;
  const re = /(\d+)\s*x?\s*([a-zA-Z]+)/g;
  let m, used = 0;
  while ((m = re.exec(s))) { const t = resolveUnit(m[2]); out[t] = (out[t] || 0) + Number(m[1]); used++; }
  if (!used) throw new Error(`can't read "${str}" — write it like "6 inf 2 art 3 ftr"`);
  return out;
}
const mk = (power, c) => ORDER.flatMap(t => Array.from({ length: c[t] || 0 }, () => ({ type: t, power })));
const count = (units) => { const c = {}; for (const u of units) if (!UNITS[u.type].facility) c[u.type] = (c[u.type] || 0) + 1; return c; };
const text = (c) => ORDER.filter(t => c[t]).map(t => `${c[t]} ${SHORT[t]}`).join(" ") || "nothing";
const key = (c) => ORDER.map(t => c[t] || 0).join(",");
const unkey = (k) => { const c = {}; k.split(",").forEach((n, i) => { if (+n) c[ORDER[i]] = +n; }); return c; };
const value = (c) => ORDER.reduce((s, t) => s + (c[t] || 0) * UNITS[t].cost, 0);
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) * (x - m)))); };
const pctl = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))] || 0; };

/** A generic battlefield: a land territory with a coast and no factory (or a sea zone). */
function arena(g, sea) {
  if (sea) return { target: "sz26", zone: null };
  for (const [id, s] of Object.entries(MAP.spaces)) {
    if (s.sea || !s.ipc) continue;
    if (g.unitsAt(id, u => UNITS[u.type].facility).length) continue;
    const zone = s.conn.find(c => MAP.spaces[c].sea);
    if (zone) return { target: id, zone };
  }
  throw new Error("no arena");
}

/** What stays on the square after a battle. Land: planes that attacked fly home. */
function stays(units, attacked, sea) {
  const c = count(units.filter(u => !u.dead));
  if (attacked && !sea) { delete c.fighter; delete c.bomber; }
  if (attacked && sea) { c.fighter = Math.min(c.fighter || 0, 2 * (c.carrier || 0)); if (!c.fighter) delete c.fighter; delete c.bomber; }
  if (sea) for (const t of ["infantry", "artillery", "tank", "aaa"]) delete c[t];
  return c;
}

/* One option. Every trial is followed through all the battles, so the spread is real.
   Per trial: who holds the square and what stands on it. */
function run(o) {
  const g = o.game, N = o.trials, sea = o.sea;
  const { target, zone } = o.arena;
  const usL = new Array(N).fill(0), themL = new Array(N).fill(0);
  const ours = new Array(N).fill(false), left = new Array(N).fill("");
  const keep = new Map();
  const weAttack = !o.defend;
  const LAND = ["infantry", "artillery", "tank"];
  const took = (b, aAlive, dAlive) => sea ? (!dAlive.length && aAlive.length > 0) : !!(b.result && b.result.captured);
  const alive = (l) => l.filter(u => !u.dead && !UNITS[u.type].facility);
  const plus = (k, extra) => { const c = unkey(k); for (const [t, n] of Object.entries(extra || {})) c[t] = (c[t] || 0) + n; return key(c); };
  const groupBy = (pred) => { const m = new Map(); for (let j = 0; j < N; j++) if (pred(j)) { if (!m.has(left[j])) m.set(left[j], []); m.get(left[j]).push(j); } return m; };

  // the battle itself
  const attP = weAttack ? o.us : o.them, defP = weAttack ? o.them : o.us;
  g.owner[target] = defP;
  const desc = { target, attackers: mk(attP, o.attack), defenders: mk(defP, o.defense), amphib: [], bombard: [] };
  if (value(o.land || {})) desc.amphib.push({ zone: o.zone || zone, cargo: mk(attP, o.land) });
  if (value(o.bombard || {})) desc.bombard = mk(attP, o.bombard);
  let i = 0;
  const first = simulate(g, desc, { trials: N, seed: o.seed, onTrial: (b) => {
    const aAlive = alive(b.att), dAlive = alive(b.def);
    const aLoss = tuv(b.att.filter(u => u.dead)), dLoss = tuv(b.def.filter(u => u.dead));
    const t = took(b, aAlive, dAlive);
    usL[i] = weAttack ? aLoss : dLoss; themL[i] = weAttack ? dLoss : aLoss;
    ours[i] = weAttack ? t : (sea ? dAlive.length > 0 : !t);
    // who stands there now: the attacker if it took the square, else the defender (maybe nobody)
    left[i] = key(t ? stays(b.att, true, sea) : stays(b.def, false, sea));
    if (ours[i]) { const k = text(count(weAttack ? aAlive : dAlive)); keep.set(k, (keep.get(k) || 0) + 1); }
    i++;
  } });
  const win0 = ours.slice(), us0 = usL.slice(), them0 = themL.slice();

  /* One more attack on the square. `byUs`: our next power (the one-two punch) hits the enemy
     that is still there; otherwise the next enemy power hits what we have there. */
  const strike = (force, byUs, k) => {
    const A = byUs ? o.us : o.them, D = byUs ? o.them : o.us;
    g.owner[target] = D;
    for (const [gk, idx] of groupBy(j => ours[j] !== byUs)) {
      const def = unkey(gk);
      if (!value(force)) continue;
      if (!value(def)) { // empty square: a land unit walks in
        if (!sea && LAND.some(t => force[t])) for (const j of idx) { ours[j] = byUs; left[j] = key(stays(mk(A, force), true, sea)); }
        continue;
      }
      let n = 0;
      simulate(g, { target, attackers: mk(A, force), defenders: mk(D, def) }, { trials: idx.length, seed: o.seed + 1009 * (k + 1) + idx[0], onTrial: (b) => {
        const j = idx[n++];
        const aAlive = alive(b.att), dAlive = alive(b.def);
        const aLoss = tuv(b.att.filter(u => u.dead)), dLoss = tuv(b.def.filter(u => u.dead));
        usL[j] += byUs ? aLoss : dLoss; themL[j] += byUs ? dLoss : aLoss;
        const t = took(b, aAlive, dAlive);
        if (t) { ours[j] = byUs; left[j] = key(stays(b.att, true, sea)); }
        else { left[j] = key(stays(b.def, false, sea)); if (sea && !dAlive.length) ours[j] = byUs ? ours[j] : false; }
      } });
    }
  };
  // our second power attacks what the first left (after the enemy flew in reinforcements)
  const follow = o.follow || [];
  if (follow.length && value(o.reinforce || {})) for (let j = 0; j < N; j++) if (!ours[j]) left[j] = plus(left[j], o.reinforce);
  follow.forEach((f, k) => strike(f, true, 50 + k));
  const winAll = ours.slice();
  // then every enemy power counterattacks in turn order
  const then = o.then || [];
  if (then.length && value(o.stay || {})) for (let j = 0; j < N; j++) if (ours[j]) left[j] = plus(left[j], o.stay);
  then.forEach((f, k) => strike(f, false, k));

  const ipc = o.ipc || 0;
  const net0 = us0.map((u, j) => them0[j] - u + (weAttack && win0[j] ? ipc : 0));
  const net = usL.map((u, j) => themL[j] - u + (weAttack ? (ours[j] ? ipc : 0) : (ours[j] ? 0 : -ipc)));
  const stat = (a) => ({ avg: mean(a), sd: sd(a), p10: pctl(a, 0.1), p90: pctl(a, 0.9) });
  const frac = (a) => mean(a.map(Number));
  const p = frac(win0);
  const topKeep = [...keep.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    name: o.name, mode: weAttack ? "attack" : "defend", sea, trials: N,
    attack: text(o.attack) + (value(o.land || {}) ? ` + landing ${text(o.land)}` : "") + (value(o.bombard || {}) ? ` + bombard ${text(o.bombard)}` : ""),
    defense: text(o.defense), attackIPC: value(o.attack) + value(o.land || {}), defenseIPC: value(o.defense),
    win: p, winCI: 1.96 * Math.sqrt(Math.max(p * (1 - p), 1e-9) / N),
    us: stat(us0), them: stat(them0), net: stat(net0),
    keep: topKeep ? { units: topKeep[0], pct: topKeep[1] / N } : null,
    follow: follow.length ? { forces: follow.map(text), reinforce: text(o.reinforce || {}), win: frac(winAll) } : null,
    then: then.length ? { forces: then.map(text), stay: text(o.stay || {}), hold: frac(ours) } : null,
    total: follow.length || then.length ? { us: stat(usL), them: stat(themL), net: stat(net) } : null,
    math: first.math,
  };
}

const pc = (x) => (x > 0.995 && x < 1 ? ">99" : x < 0.005 && x > 0 ? "<1" : Math.round(100 * x)) + "%";
const pm = (s) => `${Math.round(s.avg)} ±${Math.round(s.sd)}`;
const sg = (x) => (x >= 0 ? "+" : "") + Math.round(x);
const rng = (s) => `**${sg(s.avg)}** (${sg(s.p10)} to ${sg(s.p90)})`;

function report(rows, o = {}) {
  const r0 = rows[0], def = r0.mode === "defend", L = [];
  const same = rows.every(r => r.defense === r0.defense);
  if (o.title) L.push(o.title);
  if (def) L.push(`WE DEFEND with ${r0.defense} (${r0.defenseIPC} IPC)` + (rows.length === 1 ? ` against ${r0.attack} (${r0.attackIPC} IPC)` : ""));
  else L.push((rows.length === 1 ? `WE ATTACK with ${r0.attack} (${r0.attackIPC} IPC) ` : "WE ATTACK ") + (same ? `against ${r0.defense} (${r0.defenseIPC} IPC)` : ""));
  const fo = r0.follow, th = r0.then;
  if (fo) L.push(`Then our next power attacks what is left${fo.reinforce !== "nothing" ? ` (after ${fo.reinforce} fly in)` : ""}: ${fo.forces.join(" → ")}`);
  if (th) L.push(`Then ${def ? "the next enemy hits" : "the counter on"} what is left${th.stay !== "nothing" ? ` + ${th.stay} moved in` : ""}: ${th.forces.join(" → ")}`);
  L.push("");
  const opt = rows.length > 1 || !same;
  const cols = [];
  if (opt) cols.push("Option");
  cols.push(def ? "HOLD" : "WIN", "IPC lost: us", "them", "NET (10–90%)");
  if (fo) cols.push("WIN after both");
  if (th) cols.push("HOLD after all");
  if (r0.total) cols.push("Total lost: us", "them", "NET total (10–90%)");
  cols.push("We usually keep");
  L.push("| " + cols.join(" | ") + " |", "|" + cols.map((c, i) => (i === 0 && opt) || i === cols.length - 1 ? "---" : "--:").join("|") + "|");
  for (const r of rows) {
    const c = [];
    if (opt) c.push(r.name || (def ? r.attack : r.attack + (same ? "" : " vs " + r.defense)));
    c.push(`**${pc(r.win)}**`, pm(r.us), pm(r.them), rng(r.net));
    if (r.follow) c.push(`**${pc(r.follow.win)}**`);
    if (r.then) c.push(`**${pc(r.then.hold)}**`);
    if (r.total) c.push(pm(r.total.us), pm(r.total.them), rng(r.total.net));
    c.push(r.keep ? `${r.keep.units} (${pc(r.keep.pct)})` : "—");
    L.push("| " + c.join(" | ") + " |");
  }
  if (o.grid) for (const r of rows) {
    const side = (s) => s.rows.map(x => `${x.n} ${SHORT[x.unit] || x.unit} @${x.value}`).join(", ");
    L.push("", `${r.name || r.attack}: power ${r.math.attacker.totalValue} vs ${r.math.defender.totalValue} · hits/round ${r.math.attacker.expectedHitsPerRound.toFixed(1)} vs ${r.math.defender.expectedHitsPerRound.toFixed(1)} · hit points ${r.math.attacker.hitPoints} vs ${r.math.defender.hitPoints}`,
      `  attack: ${side(r.math.attacker)}`, `  defend: ${side(r.math.defender)}`);
  }
  L.push("", `±: one standard deviation. Range: 8 battles in 10 land inside it. ${r0.trials} battles each, WIN within ±${Math.max(1, Math.round(100 * Math.max(...rows.map(r => r.winCI))))} points.`);
  return L.join("\n");
}

/** Programmatic entry: odds({ attack, defense, ... }) with forces as strings or count objects. */
function odds(spec) {
  const F = (x) => (typeof x === "string" ? parseForce(x) : x || {});
  const sea = !!spec.sea;
  let g, ar, us = spec.as && resolvePower(spec.as), them = spec.vs && resolvePower(spec.vs), boardSide = null;
  if (spec.pos) {
    g = typeof spec.pos === "string" ? loadPosition(JSON.parse(fs.readFileSync(spec.pos, "utf8"))).game : spec.pos;
    if (!spec.at) throw new Error("--pos needs --at <territory or sea zone>");
    const target = resolveSpace(spec.at);
    us = us || g.current;
    const isSea = !!g.space(target).sea;
    const there = g.unitsAt(target, u => !UNITS[u.type].facility && !u.dead && !(isSea && UNITS[u.type].land));
    const side = spec.defend ? there.filter(u => SIDES[u.power] === SIDES[us]) : there.filter(u => SIDES[u.power] !== SIDES[us]);
    boardSide = count(side);
    them = them || (spec.defend ? null : side[0] && side[0].power);
    ar = { target, zone: g.space(target).conn.find(c => MAP.spaces[c].sea) || null, sea: isSea };
  } else {
    g = startingGame(1);
    ar = Object.assign(arena(g, sea), { sea });
  }
  us = us || "germany";
  them = them || Object.keys(SIDES).find(p => SIDES[p] !== SIDES[us]);
  if (SIDES[us] === SIDES[them]) throw new Error(`${us} and ${them} are on the same side`);
  const attacks = (Array.isArray(spec.attack) ? spec.attack : String(spec.attack || "").split("/")).map(F);
  const defenses = boardSide && (spec.defend || spec.defense == null) && !spec.defend ? [boardSide]
    : (Array.isArray(spec.defense) ? spec.defense : String(spec.defense || "").split("/")).map(F);
  const myStack = spec.defend && boardSide ? [boardSide] : defenses;
  const n = Math.max(attacks.length, myStack.length);
  const rows = [];
  for (let k = 0; k < n; k++) {
    const a = attacks[Math.min(k, attacks.length - 1)], d = myStack[Math.min(k, myStack.length - 1)];
    if (!value(a)) throw new Error("no attacking units");
    rows.push(run({ game: g, arena: ar, sea: ar.sea, us, them, defend: !!spec.defend, attack: a, defense: d,
      land: F(spec.land), bombard: F(spec.bombard), zone: spec.zone && resolveSpace(spec.zone),
      stay: F(spec.stay), then: (spec.then || []).map(F), follow: (spec.follow || []).map(F), reinforce: F(spec.reinforce), ipc: Number(spec.ipc) || 0,
      trials: spec.trials || 4000, seed: spec.seed || 4242, name: (spec.names || [])[k] }));
  }
  return rows;
}

function main(argv) {
  const pos = [], f = { then: [], follow: [] };
  const flags = new Set(["sea", "defend", "grid", "json"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { pos.push(a); continue; }
    const k = a.slice(2);
    if (flags.has(k)) f[k] = true;
    else if (k === "then" || k === "follow") f[k].push(argv[++i]);
    else f[k] = argv[++i];
  }
  if (!pos.length) { console.error(fs.readFileSync(__filename, "utf8").split("*/")[0].replace(/^#!.*\n\/\* ?/, "")); process.exit(2); }
  const rows = odds({ attack: pos[0], defense: pos[1], sea: f.sea, defend: f.defend, land: f.land, bombard: f.bombard,
    stay: f.stay, then: f.then, follow: f.follow, reinforce: f.reinforce, ipc: f.ipc, pos: f.pos, at: f.at, as: f.as, vs: f.vs, zone: f.zone,
    trials: f.trials ? Number(f.trials) : undefined, seed: f.seed ? Number(f.seed) : undefined,
    names: f.names ? f.names.split("/").map(s => s.trim()) : undefined });
  if (f.json) return console.log(JSON.stringify(rows.map(r => Object.assign({}, r, { math: undefined })), null, 1));
  console.log(report(rows, { grid: f.grid, title: f.at ? `${f.at}${f.pos ? " (" + f.pos.split("/").pop() + ")" : ""}` : "" }));
}

module.exports = { odds, report, parseForce, text };
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error("error: " + e.message); process.exit(1); } }
