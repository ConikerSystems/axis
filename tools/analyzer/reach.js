/* Who can hit what — every space one power could attack in its next combat move, and
   the units that could take part. Uses the engine's own movement rules (reachable(),
   air range with a legal landing afterwards, blitz, canals, subs past destroyers...).

   "Max threat": each target is evaluated as if the power threw everything that can reach
   it at that one space — the standard way to read danger on the board. One unit can
   appear under several targets.

   Amphibious reach (approximation, stated in every report): troops already aboard a
   transport, plus troops on a coast of any zone it can sail to, load at, and still reach the
   landing zone from within its 2 moves (sz5 -> sz6 to load London -> back to sz5). Two per transport (one any land unit + one infantry), no
   more than the transport fleet can carry. */
"use strict";
const { UNITS } = require("./position.js");

function withTurn(g, power, fn) {
  const saved = { turnIndex: g.turnIndex, phase: g.phase, canal: g.canalOwnerAtStart, seaH: g.seaHostileAtStart, purchases: g.purchases };
  g.turnIndex = ["soviet", "germany", "uk", "japan", "us"].indexOf(power);
  g.phase = "combatMove"; g.purchases = [];
  g._snapshotTurnStart();
  try { return fn(); } finally {
    g.turnIndex = saved.turnIndex; g.phase = saved.phase; g.canalOwnerAtStart = saved.canal;
    g.seaHostileAtStart = saved.seaH; g.purchases = saved.purchases;
  }
}

/** Map targetId -> { direct:[units], amphib:[{zone, cargo:[units]}], bombard:[units] } */
function attackReach(g, power, opts = {}) {
  return withTurn(g, power, () => {
    const out = new Map();
    const get = (t) => { if (!out.has(t)) out.set(t, { direct: [], amphib: [], bombard: [] }); return out.get(t); };
    const mine = g.units.filter(u => !u.dead && u.power === power && !UNITS[u.type].facility);
    const saveMoved = new Map(mine.map(u => [u.id, u.moved]));
    for (const u of mine) u.moved = 0;
    try {
      // Carriers that can still move: a fighter may land on one where it will END the turn, not
      // only where it starts (Joe, game 2 J15: the US carrier in sz59 moves to sz48 and its 2
      // fighters strike sz47). Zones each carrier can reach this turn (≤ 2, not hostile).
      const carrierZones = [];
      for (const c of mine.filter(x => UNITS[x.type].carrier || x.type === "carrier")) {
        carrierZones.push(c.space);
        for (const [sid, info] of g.reachable(c, "combatMove")) if (!info.hostile) carrierZones.push(sid);
      }
      const carrierSeats = 2 * mine.filter(x => x.type === "carrier").length;
      const airDist = (from) => { const d = new Map([[from, 0]]), q = [from];
        while (q.length) { const x = q.shift(); for (const y of g.space(x).conn) { if (d.has(y) || g.space(y).impassable) continue; d.set(y, d.get(x) + 1); q.push(y); } }
        return d; };
      const viaCarrier = new Map();
      const landsOnCarrier = (u, target, info) => {
        if (u.type !== "fighter" || !carrierZones.length || info.cost == null) return false;
        const left = UNITS[u.type].move - info.cost;
        if (left < 1) return false;
        if (!viaCarrier.has(target)) viaCarrier.set(target, airDist(target));
        const d = viaCarrier.get(target);
        return carrierZones.some(z => d.has(z) && d.get(z) <= left);
      };
      const seatsUsed = new Map();
      const takeSeat = (target) => { const n = seatsUsed.get(target) || 0; if (n >= carrierSeats) return false; seatsUsed.set(target, n + 1); return true; };
      for (const u of mine) {
        if (u.onTransport || u.type === "aaa" || UNITS[u.type].transport) continue;
        const r = g.reachable(u, "combatMove");
        // a unit already sharing a sea zone with enemy ships can fight where it stands
        if (g.space(u.space).sea && UNITS[u.type].sea && g.hasEnemyUnits(power, u.space)) get(u.space).direct.push(u);
        for (const [sid, info] of r) {
          const s = g.space(sid);
          const enemyHere = g.hasEnemyUnits(power, sid);
          if (s.sea) {
            if (UNITS[u.type].land) continue;
            if (!enemyHere) continue;
            if (UNITS[u.type].air && info.endOk === false && !(landsOnCarrier(u, sid, info) && takeSeat(sid))) continue;
            get(sid).direct.push(u);
          } else {
            if (!UNITS[u.type].land && !UNITS[u.type].air) continue;
            if (!g.isHostileSpace(power, sid) && !enemyHere) continue;
            if (info.endOk === false && !(UNITS[u.type].air && landsOnCarrier(u, sid, info) && takeSeat(sid))) continue;
            get(sid).direct.push(u);
          }
        }
      }
      // ---- amphibious ----
      const transports = mine.filter(u => UNITS[u.type].transport);
      const claimed = new Set();
      // threat on ONE space: units that can walk in don't take a transport seat
      if (opts.focus && out.has(opts.focus)) for (const u of out.get(opts.focus).direct) claimed.add(u.id);
      for (const t of transports) {
        const z0 = t.space;
        const moves = UNITS.transport.move;
        // zones the transport can sail through this turn (not hostile), with their distance
        const open = new Set([z0]);
        for (const [sid, info] of g.reachable(t, "combatMove")) if (!info.hostile) open.add(sid);
        const distFrom = (a) => { const d = new Map([[a, 0]]), q = [a];
          while (q.length) { const x = q.shift(); for (const y of g.space(x).conn) if (open.has(y) && !d.has(y)) { d.set(y, d.get(x) + 1); q.push(y); } }
          return d; };
        const d0 = distFrom(z0);
        const cargo = g.units.filter(c => !c.dead && c.onTransport === t.id);
        let loadZone = z0;
        if (cargo.length < 2) {
          // it can sail to a coast, load, and sail on: the UK shuttle sz5 -> sz6 (load London)
          // -> sz5 (Joe, game 2 UK R15: 4 transports did exactly this into the Baltic States)
          let best = null;
          for (const [z, d] of d0) {
            const pool = mine.filter(c => UNITS[c.type].land && c.type !== "aaa" && !c.onTransport && !claimed.has(c.id) &&
              !g.space(c.space).sea && g.space(c.space).conn.includes(z));
            pool.sort((a, b) => UNITS[b.type].attack - UNITS[a.type].attack);
            const take = cargo.slice();
            for (const c of pool) {
              if (take.length >= 2) break;
              const nonInf = take.filter(x => x.type !== "infantry").length + (c.type !== "infantry" ? 1 : 0);
              if (nonInf > 1) continue;
              take.push(c);
            }
            const score = take.reduce((s2, c) => s2 + UNITS[c.type].attack, 0) * 10 - d;
            if (!best || score > best.score) best = { z, d, take, score };
          }
          if (best) { loadZone = best.z; for (const c of best.take) if (!cargo.includes(c)) { cargo.push(c); claimed.add(c.id); } }
        }
        if (!cargo.length) continue;
        const left = moves - (d0.get(loadZone) || 0);
        const zones = [...distFrom(loadZone)].filter(([, d]) => d <= left).map(([z]) => z);
        const coastsSeen = new Set();
        for (const z of zones) for (const nb of g.space(z).conn) {
          const s = g.space(nb);
          if (s.sea || s.impassable || coastsSeen.has(nb)) continue;
          if (!g.isHostileSpace(power, nb)) continue;
          coastsSeen.add(nb);
          get(nb).amphib.push({ zone: z, cargo, transport: t });
        }
      }
      // bombardment ships for amphibious targets
      for (const [tid, e] of out) {
        if (!e.amphib.length) continue;
        const zones = new Set(e.amphib.map(a => a.zone));
        for (const ship of mine.filter(u => UNITS[u.type].bombard)) {
          const r = g.reachable(ship, "combatMove");
          if ([...zones].some(z => ship.space === z || (r.has(z) && !r.get(z).hostile))) e.bombard.push(ship);
        }
        void tid;
      }
    } finally { for (const u of mine) u.moved = saveMoved.get(u.id); }
    // de-duplicate: a land unit walking in and riding in counts once (walking wins)
    for (const e of out.values()) {
      const walk = new Set(e.direct.map(u => u.id));
      for (const a of e.amphib) a.cargo = a.cargo.filter(c => !walk.has(c.id));
      e.amphib = e.amphib.filter(a => a.cargo.length);
      // one landing per transport per target
      const seenT = new Set();
      e.amphib = e.amphib.filter(a => !seenT.has(a.transport.id) && seenT.add(a.transport.id));
    }
    return out;
  });
}

/** Turn a reach entry into a sim battle description. */
function toBattle(target, e) {
  const desc = { target, attackers: e.direct.slice(), amphib: [], bombard: [] };
  const byZone = new Map();
  for (const a of e.amphib) { if (!byZone.has(a.zone)) byZone.set(a.zone, []); byZone.get(a.zone).push(...a.cargo); }
  for (const [zone, cargo] of byZone) desc.amphib.push({ zone, cargo });
  const landers = desc.amphib.reduce((s, a) => s + a.cargo.length, 0);
  desc.bombard = e.bombard.slice(0, landers);
  return desc;
}

module.exports = { attackReach, toBattle, withTurn };
