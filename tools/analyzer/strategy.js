/* Strategy search (Joe, 2026-12-30: "come up with potential strategies like this and ... optimize assets to create
   higher economic benefit and or better IPC grabs").

   For each of our powers it works out which units are SPARE, sends every sensible task force along every route for
   the next few rounds (walking, blitzing, or by transport with an escort), prices each stop, and picks the set of
   campaigns worth the most without using a unit, ship, plane or IPC twice.

   Price of a stop = land value x 2 (we gain it, he loses it) x the rounds we expect to keep it
                     + his units killed - our units lost.
   "Expect to keep it": he takes it back when what he can bring wins at 70%+ (how Robert plays). Then it counts one
   round and we lose what stood there.

   Joe's priorities change the prices, from games/<id>/strategy.json: "weights" (by the land's printed owner or by
   territory: {"soviet": 2} makes Russian land count double), and "reserve" (planes kept for a job, such as 2 Japanese
   fighters from Caucasus that fly to Berlin). The tables always show the real IPC, not the weighted one.

   What it does NOT know, and every report says so: enemy stacks stand where they are now (it re-checks each fight
   with 2 more infantry), one campaign does not build on another's
   capture (only on the stacks it kills in the first round), and planes only fly from where they are
   based and back. It finds ideas; tools/odds.js and Joe decide. */
"use strict";
const { UNITS, POWERS, SIDES, MAP, Engine } = require("./position.js");

const LAND = ["infantry", "artillery", "tank"], S = MAP.spaces;
const CAPITAL = { soviet: "russia", germany: "germany", uk: "united_kingdom", japan: "japan", us: "eastern_united_states" };
const COST = (t) => UNITS[t].cost;
const val = (c) => Object.entries(c).reduce((s, [t, n]) => s + n * COST(t), 0);
const num = (c, ts = LAND) => ts.reduce((s, t) => s + (c[t] || 0), 0);
const add = (a, b, k = 1) => { const o = { ...a }; for (const [t, n] of Object.entries(b)) { o[t] = (o[t] || 0) + k * n; if (o[t] <= 0) delete o[t]; } return o; };
const keyOf = (c) => Object.keys(c).sort().map(t => t + c[t]).join(",");

/* ---------- fast battles: same dice values as the real resolver, no AA fire, no sub rules ---------- */
const memo = new Map();
function quick(att, def, trials = 300) {
  const k = keyOf(att) + "|" + keyOf(def); if (memo.has(k)) return memo.get(k);
  const rng = Engine.mulberry32(9176);
  const A0 = ["infantry", "artillery", "tank", "submarine", "destroyer", "carrier", "cruiser", "fighter", "bomber", "battleship"].flatMap(t => Array(att[t] || 0).fill(t));
  const D0 = ["aaa", "infantry", "artillery", "bomber", "tank", "submarine", "destroyer", "fighter", "carrier", "cruiser", "battleship", "transport"].flatMap(t => Array(def[t] || 0).fill(t));
  let win = 0, la = 0, ld = 0, na = 0, nd = 0; const landForce = num(att) > 0;
  for (let i = 0; i < trials; i++) {
    const a = A0.slice(), d = D0.slice(); let pa = att.battleship || 0, pd = def.battleship || 0, lostA = 0, lostD = 0;
    const kill = (l, h, soak) => { let s = 0; h -= Math.min(h, soak); while (h-- > 0 && l.length) s += COST(l.shift()); return s; };
    for (let r = 0; r < 40 && a.length && d.some(t => t !== "transport"); r++) {
      let sup = a.filter(t => t === "artillery").length, ha = 0, hd = 0;
      for (const t of a) { let v = UNITS[t].attack; if (t === "infantry" && sup-- > 0) v = 2; if (rng() * 6 < v) ha++; }
      for (const t of d) if (t !== "transport" && t !== "aaa" && rng() * 6 < UNITS[t].defense) hd++;
      const sa = Math.min(pa, hd), sd = Math.min(pd, ha);
      lostD += kill(d, ha, pd); lostA += kill(a, hd, pa); pa -= sa; pd -= sd;
    }
    if (a.length && !d.some(t => t !== "transport")) { lostD += d.length * 7; d.length = 0; if (!landForce || a.some(t => LAND.includes(t))) win++; }
    la += lostA; ld += lostD; na += A0.length - a.length; nd += D0.length - d.length;
  }
  const r = { win: win / trials, us: la / trials, them: ld / trials, gone: na / trials, goneDef: nd / trials };
  memo.set(k, r); return r;
}

/** Everything about the board that the search asks again and again. */
function board(game, side) {
  const at = {}; for (const u of game.units) if (!u.dead && UNITS[u.type]) { const x = (at[u.space] = at[u.space] || {}); (x[u.power] = x[u.power] || {})[u.type] = (x[u.power][u.type] || 0) + 1; }
  const ours = (id) => SIDES[game.owner[id]] === side, enemy = POWERS.filter(p => SIDES[p] !== side), mine = POWERS.filter(p => SIDES[p] === side);
  const units = (id, ps) => ps.reduce((c, p) => add(c, (at[id] || {})[p] || {}), {});
  const strip = (c) => { const o = { ...c }; delete o.factory; return o; };
  const B = { game, side, at, ours, enemy, mine, sum: (id, ps) => strip(units(id, ps)), hostileLand: (id) => !S[id].sea && !S[id].impassable && game.owner[id] && !ours(id) };
  B.factories = game.units.filter(u => !u.dead && u.type === "factory").map(u => ({ space: u.space, power: game.owner[u.space] }));
  const saved = game.canalOwnerAtStart; game.canalOwnerAtStart = null;
  const seaNb = {}; for (const team of [mine[0], enemy[0]]) { seaNb[team] = {}; for (const z in S) if (S[z].sea) seaNb[team][z] = S[z].conn.filter(y => S[y].sea && !game._canalBlocked(team, z, y)); }
  game.canalOwnerAtStart = saved;
  const cache = new Map();
  const bfs = (kind, from, nb) => { const k = kind + from; if (cache.has(k)) return cache.get(k); const d = new Map([[from, 0]]), q = [from];
    while (q.length) { const x = q.shift(); for (const y of nb(x)) if (!d.has(y)) { d.set(y, d.get(x) + 1); q.push(y); } } cache.set(k, d); return d; };
  // our ships stop at zones with enemy warships, his at ours
  const warships = (z, ps) => { const c = B.sum(z, ps); return ["destroyer", "cruiser", "carrier", "battleship"].some(t => c[t]); };
  B.sea = (team, z) => bfs("s" + SIDES[team], z, x => (x !== z && warships(x, SIDES[team] === side ? enemy : mine) ? [] : seaNb[SIDES[team] === side ? mine[0] : enemy[0]][x]));
  B.air = (x0) => bfs("a", x0, x => S[x].conn.filter(y => !S[y].impassable));
  B.land = (x0) => bfs("l", x0, x => S[x].conn.filter(y => !S[y].sea && !S[y].impassable));
  B.coast = (z) => S[z].conn.filter(y => !S[y].sea && !S[y].impassable);
  return B;
}

/** What enemy power `p` can bring to land `id` within k of its turns. A capital keeps half its men at home. */
function threat(B, p, id, k = 1, all = false) {
  const key = "t" + p + id + k + all; B._t = B._t || new Map(); if (B._t.has(key)) return B._t.get(key);
  let f = {}; const near = B.air(id), walk = B.land(id);
  const landing = Math.min(9, ...[...near].filter(([y]) => !S[y].sea && B.hostileLand(y) && y !== id).map(([, d]) => d));
  for (const [sp, who] of Object.entries(B.at)) {
    const c = who[p]; if (!c || sp === id || (!all && B.cleared && B.cleared.has(sp))) continue; const share = sp === CAPITAL[p] && !all ? 0.5 : 1, d = walk.get(sp), a = near.get(sp);
    if (!S[sp].sea && d != null) { const g = {}; for (const t of ["infantry", "artillery"]) if (c[t] && d <= k) g[t] = Math.ceil(c[t] * share); if (c.tank && d <= 2 * k) g.tank = Math.ceil(c.tank * share); f = add(f, g); }
    if (a != null && k === 1) { if (c.fighter && a + landing <= 4) f = add(f, { fighter: c.fighter }); if (c.bomber && a + landing <= 6) f = add(f, { bomber: c.bomber }); }
    if (S[sp].sea && c.transport) { // two a ship from a coast it touches, landing within its reach
      const sea = B.sea(p, sp), hit = S[id].conn.some(z => S[z].sea && sea.has(z) && sea.get(z) <= 2 * k);
      if (hit) { let room = c.transport; for (const y of B.coast(sp)) { const u = (B.at[y] || {})[p]; if (!u || y === id || (d != null && walk.get(y) <= k)) continue; const inf = Math.min(u.infantry || 0, 2 * room), big = Math.min((u.tank || 0) + (u.artillery || 0), room); if (inf + big) { f = add(f, { infantry: Math.min(inf, 2 * room - big), artillery: big }); room = 0; } } }
    }
  }
  for (const t in f) if (!f[t]) delete f[t];
  B._t.set(key, f); return f;
}
/** Chance `def` still stands on `id` after each enemy has had one go, in turn order (average losses carry over). */
function holds(B, id, def, k = 1, all = false) {
  let p = 1, d = { ...def };
  for (const e of B.enemy) { const f = threat(B, e, id, k, all); if (!num(f)) continue; if (!num(d, Object.keys(d))) return 0; const r = quick(f, d); p *= 1 - r.win; if (p < 0.05) return p; d = lose(d, Math.round(r.goneDef * 0.8)); }
  return p;
}
/** Take n casualties, cheapest first. */
function lose(c, n) { const o = { ...c }; for (const t of ["aaa", "infantry", "artillery", "tank", "bomber", "fighter"]) while (n > 0 && o[t]) { if (!--o[t]) delete o[t]; n--; } return o; }

/** What can leave each stack. Capitals, factories and the two gates keep 80%; everything else is free. */
function spare(B, opt) {
  const floor = opt.floor || 0.8, out = {}, pins = [];
  const guard = new Set([...B.mine.map(p => CAPITAL[p]), "caucasus", "india", ...B.factories.map(f => f.space)].filter(B.ours));
  for (const p of B.mine) { out[p] = {};
    const buys = {}; const cap = CAPITAL[p];
    if (B.ours(cap)) buys[cap] = Math.min(S[cap].ipc, Math.floor((opt.income[p] || 0) / 3)); // this turn's infantry go to the capital
    for (const [sp, who] of Object.entries(B.at)) { if (S[sp].sea || !who[p]) continue;
      const c = {}; for (const t of LAND) if (who[p][t]) c[t] = who[p][t]; if (!num(c)) continue;
      if ((opt.keep || []).includes(sp)) { pins.push({ space: sp, power: p, why: "you said keep" }); continue; }
      if (!guard.has(sp) || (opt.free || []).includes(sp)) { out[p][sp] = c; continue; }
      let all = B.sum(sp, B.mine); if (buys[sp]) all = add(all, { infantry: buys[sp] });
      const free = {}; const hold = holds(B, sp, all, 1, true);
      if (hold >= floor) for (const t of LAND) while ((free[t] || 0) < (c[t] || 0)) { const next = add(all, { [t]: 1 }, -1); if (holds(B, sp, next, 1, true) < floor) break; all = next; free[t] = (free[t] || 0) + 1; }
      if (num(free)) out[p][sp] = free;
      if (num(free) < num(c)) pins.push({ space: sp, power: p, stay: add(c, free, -1), why: `guard, holds ${Math.round(100 * holds(B, sp, all, 1, true))}%` });
    }
  }
  return { free: out, pins };
}

/** Worst enemy strike on a sea zone: warships 2 moves off, planes that can hit and still land. */
function seaThreat(B, z) {
  const out = []; const near = B.air(z), landing = Math.min(9, ...[...near].filter(([y]) => B.hostileLand(y)).map(([, d]) => d));
  for (const p of B.enemy) { let f = {};
    for (const [sp, who] of Object.entries(B.at)) { const c = who[p]; if (!c) continue;
      if (S[sp].sea && (B.sea(p, sp).get(z) ?? 9) <= 2) for (const t of ["submarine", "destroyer", "cruiser", "battleship", "carrier"]) if (c[t]) f = add(f, { [t]: c[t] });
      const a = near.get(sp) ?? 99; if (c.fighter && a + landing <= 4) f = add(f, { fighter: c.fighter }); if (c.bomber && a + landing <= 6) f = add(f, { bomber: c.bomber }); }
    if (Object.keys(f).some(t => UNITS[t].attack > 0)) out.push(f); }
  return out;
}
const safeSea = (B, z, escort, n) => { B._s = B._s || new Map(); const k = z + keyOf(escort) + n; if (!B._s.has(k)) B._s.set(k, seaThreat(B, z).every(f => quick(f, add(escort, { transport: n })).win <= 0.2)); return B._s.get(k); };

/** One stop: fight for `id` with `force` (+ planes if needed). null when it is not worth trying. */
function stop(B, o, force, id, turn, planes) {
  const def = B.sum(id, B.enemy); const real = num(def, Object.keys(def));
  let r = { win: 1, us: 0, them: 0, gone: 0 }, fly = 0;
  if (real) { for (const n of [0, 1, 2, 3, 4]) { if (n > planes) return null; r = quick(n ? add(force, { fighter: n }) : force, def); fly = n; if (r.win >= o.win) break; } if (r.win < o.win) return null; }
  const left = lose(force, Math.min(num(force) - 1, Math.round(r.gone)));
  return { id, turn, win: r.win, us: r.us, them: r.them, fly, force, left, def, v: S[id].ipc || 0, w: (o.weights || {})[id] ?? (o.weights || {})[S[id].owner] ?? 1 };
}
/** Rounds of income we expect from it, and what we lose if he takes it back. `stay` = who is left when we move on. */
function keep(B, o, id, turn, left, stay) {
  const C = o.rounds + 2 - turn + 1;
  if (holds(B, id, left, 1) < 0.3) return { rounds: 1, lost: 0.6 * val(left), retaken: true };
  if (stay && B.enemy.some(e => { const f = threat(B, e, id, 2); return num(f) && quick(f, stay).win >= 0.7; })) return { rounds: Math.min(2, C), lost: val(stay), retaken: false, later: true };
  return { rounds: C, lost: 0, retaken: false };
}
const DISC = 0.92;
/** Add a captured stop to a campaign; `garrison` units stay when the force moves on. */
function book(B, o, n, st, extra) {
  const k = keep(B, o, st.id, st.turn, st.left, st.left);
  const gain = (2 * st.v * st.w * k.rounds + st.them - st.us - k.lost) * Math.pow(DISC, st.turn - 1);
  return { ...n, ...extra, score: n.score + gain, taken: [...n.taken, st.id], dead: k.retaken, force: st.left, steps: [...n.steps, { ...st, kind: extra.kind || "land", from: n.space, keepRounds: k.rounds, retaken: k.retaken, later: k.later }], planes: st.fly ? [...n.planes, { turn: st.turn, n: st.fly, at: st.id, own: extra.own || 0 }] : n.planes };
}
/** Leaving the last capture: with one infantry, or with nobody. Re-price it if he can then walk in. */
function moveOff(B, o, n) {
  const last = n.steps[n.steps.length - 1]; if (!last || last.id !== n.space || last.empty || last.kind === "move") return [n];
  const out = []; for (const g of [0, 1]) { if (g && !(n.force.infantry > 0 && num(n.force) > 1)) continue;
    const stay = g ? { infantry: 1 } : {}, C = o.rounds + 2 - last.turn + 1;
    const walkIn = B.enemy.some(e => { const f = threat(B, e, last.id, 1); return num(f) && (!g || quick(f, stay).win >= 0.7); });
    const cut = walkIn ? 2 * last.v * last.w * Math.max(0, last.keepRounds - 2) + (g ? 3 : 0) : 0; if (g && !walkIn) continue;
    out.push({ ...n, score: n.score - cut * Math.pow(DISC, last.turn - 1), force: g ? add(n.force, stay, -1) : n.force, steps: [...n.steps.slice(0, -1), { ...last, left: g ? stay : {}, movedOn: true, keepRounds: walkIn ? Math.min(2, C) : last.keepRounds }] }); }
  return out;
}
const planesNear = (B, p, id) => { const near = B.air(id); let n = 0; for (const [sp, who] of Object.entries(B.at)) { const c = who[p]; if (!c) continue; const d = near.get(sp) ?? 99; if (c.fighter && d <= 2) n += c.fighter; if (c.bomber && d <= 3) n += c.bomber; } return n; };

function packages(c) {
  const out = new Map(), I = c.infantry || 0, A = c.artillery || 0, T = c.tank || 0;
  const pick = (n, l) => [...new Set(l.filter(x => x <= n).concat(n <= 12 ? n : []))];
  for (const i of pick(I, [0, 1, 2, 3, 4, 6])) for (const a of pick(A, [0, 1, 2])) for (const t of pick(T, [0, 1, 2])) { const f = {}; if (i) f.infantry = i; if (a) f.artillery = a; if (t) f.tank = t; if (num(f)) out.set(keyOf(f), f); }
  return [...out.values()];
}
/** keep the best few at each place, so sailing toward a prize is not dropped for want of points yet */
function beam(list, per = 6, cap = 260) {
  const by = new Map(); for (const n of list.sort((a, b) => b.score - a.score)) { const k = n.zone + "|" + n.space + "|" + num(n.force) + (n.taken.length ? "x" : ""); const l = by.get(k) || []; if (l.length < per) { l.push(n); by.set(k, l); } }
  return [...by.values()].flat().sort((a, b) => b.score - a.score).slice(0, cap);
}

/** Campaigns on foot from one stack. */
function walks(B, o, p, src) {
  const done = [], prize = Object.keys(S).filter(id => B.hostileLand(id));
  for (const f of packages(src.units)) {
    let front = [{ power: p, src, use: f, space: src.space, force: f, score: -0.1 * num(f), taken: [], steps: [], planes: [] }];
    const onlyTanks = num(f) === (f.tank || 0);
    for (let t = src.turn; t <= o.rounds && front.length; t++) {
      const next = [];
      for (const n0 of front) { if (n0.dead) continue;
        for (const n of moveOff(B, o, n0)) for (const y of S[n.space].conn) { if (S[y].sea || S[y].impassable || n.taken.includes(y)) continue;
          if (B.hostileLand(y)) { const st = stop(B, o, n.force, y, t, planesNear(B, p, y)); if (!st) continue; const m = book(B, o, n, st, { space: y }); next.push(m);
            if (onlyTanks && !num(st.def, Object.keys(st.def))) for (const y2 of S[y].conn) if (!S[y2].sea && B.hostileLand(y2) && !m.taken.includes(y2)) { const s2 = stop(B, o, n.force, y2, t, planesNear(B, p, y2)); if (s2) for (const mm of moveOff(B, o, m)) next.push(book(B, o, { ...mm, dead: false }, s2, { space: y2 })); }
          } else if (B.land(y) && Math.min(...prize.map(z => B.land(y).get(z) ?? 99)) <= o.rounds - t) {
            const step = { kind: "move", id: y, turn: t, from: n.space }; next.push({ ...n, space: y, score: n.score - 0.05 * num(n.force), steps: [...n.steps, step] });
            if (onlyTanks) for (const y2 of S[y].conn) if (!S[y2].sea && B.hostileLand(y2)) { const st = stop(B, o, n.force, y2, t, planesNear(B, p, y2)); if (st) next.push(book(B, o, n, st, { space: y2 })); } else if (!S[y2].sea && !S[y2].impassable && y2 !== n.space) next.push({ ...n, space: y2, steps: [...n.steps, { kind: "move", id: y2, turn: t, from: n.space }] });
          } }
      }
      front = beam(next); done.push(...front.filter(n => n.taken.length));
    }
  }
  return done;
}

/** Fill k transports from a stack: two each, only one of them not infantry. */
function fills(c, k) {
  const out = []; for (const big of ["artillery", "tank", null]) { const b = big ? Math.min(c[big] || 0, k) : 0; if (big && !b) continue; const i = Math.min(c.infantry || 0, 2 * k - b); const f = {}; if (i) f.infantry = i; if (b) f[big] = b; if (num(f)) out.push(f); } return out;
}
/** Campaigns by sea from one group of transports. */
function sails(B, o, p, zone, sources, escort) {
  const total = B.at[zone][p].transport, done = [], cv = Math.min(escort.fighter || 0, 2 * (escort.carrier || 0));
  for (let k = 1; k <= Math.min(total, 3); k++) {
    let front = [{ power: p, src: { space: zone, ships: k }, escort, zone, space: null, force: {}, loads: [], score: -0.2 * k - 0.03 * val(escort) / 10, taken: [], steps: [], planes: [] }];
    for (let t = 1; t <= o.rounds && front.length; t++) {
      const next = [];
      const land = (n, z, y, via) => { const own = cv && (B.air(z).get(y) ?? 9) <= 2 ? cv : 0; const st = stop(B, o, n.force, y, t, Math.max(own, planesNear(B, p, y))); if (st) next.push(book(B, o, n, { ...st, via, zone: z }, { zone: z, space: y, kind: "sea", own })); };
      const go = (n, from, left, via) => { for (const [z, d] of B.sea(p, from)) { if (d > left || !safeSea(B, z, escort, k)) continue;
          for (const y of B.coast(z)) if (B.hostileLand(y) && !n.taken.includes(y)) land(n, z, y, via);
          if (z !== n.zone || via) next.push({ ...n, zone: z, space: null, score: n.score - 0.1, steps: [...n.steps, { kind: "sail", id: z, turn: t, from: n.zone, load: via, force: n.force }] }); } };
      for (const n0 of front) {
        if (n0.space === null && num(n0.force)) { go(n0, n0.zone, 2, null); continue; }
        if (n0.space && !n0.dead) for (const n of moveOff(B, o, n0)) { // the landed men walk on, or board again
          for (const y of S[n.space].conn) if (!S[y].sea && B.hostileLand(y) && !n.taken.includes(y)) { const st = stop(B, o, n.force, y, t, Math.max(cv, planesNear(B, p, y))); if (st) next.push(book(B, o, n, st, { space: y, own: cv })); }
          if (S[n.space].conn.includes(n.zone)) go(n, n.zone, 2, { from: n.space, units: n.force });
        }
        // sail to one of our coasts and load
        for (const [z, d] of B.sea(p, n0.zone)) { if (d > 2) continue; for (const s of sources) { if (s.turn > t || !S[s.space].conn.includes(z) || n0.loads.some(l => l.s === s)) continue;
          for (const f of fills(s.units, k)) go({ ...n0, space: null, force: f, dead: false, loads: [...n0.loads, { s, f }] }, z, 2 - d, { from: s.space, units: f, buy: s.buy }); } }
      }
      front = beam(next, 4); done.push(...front.filter(n => n.taken.length));
    }
  }
  return done;
}

/** Can these campaigns run together? Returns the updated ledger, or null. */
function charge(B, o, led, c) {
  if (c.taken.some(x => led.taken.has(x))) return null;
  const L = { taken: new Set([...led.taken, ...c.taken]), units: { ...led.units }, ships: { ...led.ships }, buy: { ...led.buy }, fly: led.fly.slice() };
  const spend = (s, f) => { const k = c.power + s.space + s.turn, left = add(L.units[k] || s.units, f, -1); if (LAND.some(t => (f[t] || 0) > ((L.units[k] || s.units)[t] || 0))) return false; L.units[k] = left;
    if (s.buy) { const b = c.power + (s.turn - 1); L.buy[b] = (L.buy[b] || 0) + val(f); if (L.buy[b] > 0.45 * (o.income[c.power] || 0)) return false; } return true; };
  if (c.src.ships) { const k = c.power + c.src.space; L.ships[k] = (L.ships[k] || 0) + c.src.ships; if (L.ships[k] > B.at[c.src.space][c.power].transport) return null;
    if (val(c.escort)) { if (L.ships["e" + k]) return null; L.ships["e" + k] = 1; } for (const l of c.loads) if (!spend(l.s, l.f)) return null;
  } else if (!spend(c.src, c.use)) return null;
  for (const f of c.planes) { let need = f.n - f.own; if (need <= 0) continue; const near = B.air(f.at);
    for (const [sp, who] of Object.entries(B.at)) { const u = who[c.power]; if (!u) continue; for (const [t, r] of [["fighter", 2], ["bomber", 3]]) { const busy = (o.reserve || []).filter(x => x.power === c.power && x.space === sp && f.turn >= (x.from || 1)).reduce((n, x) => n + (x[t] || 0), 0);
      const pool = (u[t] || 0) - busy - L.fly.filter(x => x.turn === f.turn && x.sp === sp && x.t === t).length; for (let i = 0; i < pool && need > 0; i++) if ((near.get(sp) ?? 99) <= r) { L.fly.push({ turn: f.turn, sp, t, p: c.power, at: f.at }); need--; } } }
    if (need > 0) return null; }
  return L;
}
const EMPTY = () => ({ taken: new Set(), units: {}, ships: {}, buy: {}, fly: [] });

/** Search, then search again knowing which enemy stacks the first plan kills in round 1: they cannot take land back. */
function strategy(game, side, opt = {}) {
  let r = search(game, side, opt, new Set()), was = "";
  const kills = (x) => x.plan.flatMap(c => c.steps).filter(s => s.turn === 1 && s.def && Object.keys(s.def).length).map(s => s.id).sort();
  for (let i = 0; i < 3 && kills(r).join() !== was; i++) {
    const k = kills(r), n = search(game, side, opt, new Set(k)), now = kills(n);
    if (!k.every(x => now.includes(x))) break; // the new plan leaned on a kill it no longer makes
    was = k.join(); r = n;
  }
  return r;
}
function search(game, side, opt, cleared) {
  const o = { rounds: 4, win: 0.85, ...opt }; memo.clear();
  const B = board(game, side); B.cleared = cleared; const landIncome = (p) => Object.entries(game.owner).reduce((s, [id, w]) => s + (w === p ? S[id].ipc || 0 : 0), 0);
  o.income = Object.fromEntries(POWERS.map(p => [p, landIncome(p)]));
  const { free, pins } = spare(B, o); let all = [];
  const usCoast = B.factories.filter(f => !B.ours(f.space)).flatMap(f => S[f.space].conn.filter(z => S[z].sea));
  for (const p of B.mine) {
    const src = Object.entries(free[p]).map(([space, units]) => ({ space, units, turn: 1 }));
    // what our factories can add: two units a turn for the next two turns
    for (const f of B.factories) if (f.power === p) for (const turn of [2, 3]) src.push({ space: f.space, turn, buy: true, units: { infantry: 2, artillery: 1, ...(S[f.space].ipc >= 2 ? {} : { artillery: 0 }) } });
    for (const s of src) all.push(...walks(B, o, p, s));
    for (const [z, who] of Object.entries(B.at)) { if (!S[z].sea || !who[p] || !who[p].transport || (o.keep || []).includes(z)) continue;
      const war = {}; for (const t of ["destroyer", "cruiser", "carrier", "battleship", "submarine", "fighter"]) if (who[p][t]) war[t] = who[p][t];
      const watch = usCoast.filter(c => B.sea(p, z).get(c) <= 2 && val(war) >= 40);
      if (watch.length && !(o.free || []).includes(z)) { pins.push({ space: z, power: p, stay: war, why: "fleet within 2 of " + [...new Set(watch)].join(", ") + ", stops new ships there" }); }
      all.push(...sails(B, o, p, z, src, {})); if (val(war) && (!watch.length || (o.free || []).includes(z))) all.push(...sails(B, o, p, z, src, war)); }
  }
  all = all.filter(c => c.score > 0.5).sort((a, b) => b.score - a.score);
  // drop near copies, then pick the best set that shares nothing
  const seen = new Map(), pool = []; for (const c of all) { const k = c.power + c.src.space + (c.src.ships ? "s" : "") + c.taken.slice().sort().join(); const n = seen.get(k) || 0; if (n < 3) { seen.set(k, n + 1); pool.push(c); } }
  const cand = pool.slice(0, 700);
  let sets = [{ list: [], score: 0, led: EMPTY() }];
  for (const c of cand) { const more = []; for (const s of sets) { const led = charge(B, o, s.led, c); if (led) more.push({ list: [...s.list, c], score: s.score + c.score, led }); } sets = sets.concat(more).sort((a, b) => b.score - a.score).slice(0, 80); }
  const best = sets[0], used = new Set(best.list.flatMap(c => c.taken)), ideas = [], idea = new Set();
  for (const c of pool) { const k = c.taken.slice().sort().join(); if (c.taken.every(x => used.has(x)) || idea.has(k) || [...idea].some(i => k.split(",").every(x => i.split(",").includes(x)))) continue; idea.add(k); ideas.push(c); if (ideas.length >= (o.ideas || 5)) break; }
  // units with no job
  const idle = []; for (const p of B.mine) for (const [sp, u] of Object.entries(free[p])) { const left = best.led.units[p + sp + 1] || u; if (val(left) >= 9) idle.push({ power: p, space: sp, units: left, ipc: val(left) }); }
  for (const [z, who] of Object.entries(B.at)) for (const p of B.mine) if (who[p] && who[p].transport > (best.led.ships[p + z] || 0)) { const n = who[p].transport - (best.led.ships[p + z] || 0); idle.push({ power: p, space: z, units: { transport: n }, ipc: 7 * n }); }
  idle.sort((a, b) => b.ipc - a.ipc);
  return { B, o, plan: best.list, score: best.score, fly: best.led.fly, ideas, idle, pins, searched: all.length };
}
/** Enemy lands a loaded group can land on next turn from zone z (the fork). */
const fork = (B, p, z) => { const m = new Map(); for (const [y, d] of B.sea(p, z)) if (d <= 2) for (const id of B.coast(y)) if (B.hostileLand(id) && S[id].ipc) m.set(id, 1); return [...m.keys()]; };

module.exports = { strategy, quick, threat, holds, spare, board, seaThreat, fork, charge, EMPTY };
