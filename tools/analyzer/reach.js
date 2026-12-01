/* Who can hit what — every space one power could attack in its next combat move, and
   the units that could take part. Uses the engine's own movement rules (reachable(),
   air range with a legal landing afterwards, blitz, canals, subs past destroyers...).

   "Max threat": each target is evaluated as if the power threw everything that can reach
   it at that one space — the standard way to read danger on the board. One unit can
   appear under several targets.

   Amphibious reach (approximation, stated in every report): troops already aboard a
   transport, plus troops in a territory bordering the transport's current zone that it
   could load before sailing. Two per transport (one any land unit + one infantry), no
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
function attackReach(g, power) {
  return withTurn(g, power, () => {
    const out = new Map();
    const get = (t) => { if (!out.has(t)) out.set(t, { direct: [], amphib: [], bombard: [] }); return out.get(t); };
    const mine = g.units.filter(u => !u.dead && u.power === power && !UNITS[u.type].facility);
    const saveMoved = new Map(mine.map(u => [u.id, u.moved]));
    for (const u of mine) u.moved = 0;
    try {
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
            if (UNITS[u.type].air && info.endOk === false) continue;
            get(sid).direct.push(u);
          } else {
            if (!UNITS[u.type].land && !UNITS[u.type].air) continue;
            if (!g.isHostileSpace(power, sid) && !enemyHere) continue;
            if (info.endOk === false) continue;
            get(sid).direct.push(u);
          }
        }
      }
      // ---- amphibious ----
      const transports = mine.filter(u => UNITS[u.type].transport);
      const claimed = new Set();
      for (const t of transports) {
        const z0 = t.space;
        const cargo = g.units.filter(c => !c.dead && c.onTransport === t.id);
        if (cargo.length < 2) {
          // could load before sailing: land units bordering the transport's zone
          const nearby = mine.filter(c => UNITS[c.type].land && c.type !== "aaa" && !c.onTransport && !claimed.has(c.id) &&
            !g.space(c.space).sea && g.space(c.space).conn.includes(z0));
          nearby.sort((a, b) => UNITS[b.type].attack - UNITS[a.type].attack);
          for (const c of nearby) {
            if (cargo.length >= 2) break;
            const nonInf = cargo.filter(x => x.type !== "infantry").length + (c.type !== "infantry" ? 1 : 0);
            if (nonInf > 1) continue;
            cargo.push(c); claimed.add(c.id);
          }
        }
        if (!cargo.length) continue;
        const zones = [z0];
        for (const [sid, info] of g.reachable(t, "combatMove")) if (!info.hostile) zones.push(sid);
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
