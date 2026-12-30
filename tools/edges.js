#!/usr/bin/env node
/* The edges (Joe, 2026-12-29: "the game is played inside the 20 ... the edges is the one points around Africa and Asia").
     node tools/edges.js <position.json> [--max 2]
   TAKE  = enemy land worth 1+ IPC held by at most --max units, that one of our land units can reach next turn.
   LEAK  = our land worth 1+ IPC held by at most --max units, that an enemy land unit can reach.
   GATES = Caucasus and India: who holds them.
   Swing = twice the value: we gain it and they lose it, every round it stays ours.
   Reach only, no odds and no landing coordination: size each fight with tools/odds.js before advising it. */
"use strict";
const fs = require("fs");
const { loadPosition, UNITS, POWERS, SIDES } = require("./analyzer/position.js");
const { attackReach } = require("./analyzer/reach.js");
const NAMES = { soviet: "Russia", germany: "Germany", uk: "UK", japan: "Japan", us: "US" };
const SHORT = { infantry: "inf", artillery: "art", tank: "tank", fighter: "ftr", bomber: "bmb", aaa: "AA" };

const real = (u) => !u.dead && !UNITS[u.type].facility;
const at = (g, id) => g.units.filter(u => real(u) && u.space === id);
const list = (us) => { const c = {}; for (const u of us) c[u.type] = (c[u.type] || 0) + 1; return Object.entries(c).map(([t, n]) => `${n} ${SHORT[t] || t}`).join(" ") || "empty"; };
/** land units in a reach entry, and whether they come by sea */
function movers(e) {
  if (!e) return null;
  const walk = e.direct.filter(u => UNITS[u.type].land), ship = e.amphib.flatMap(a => a.cargo);
  return walk.length + ship.length ? { walk, ship, planes: e.direct.filter(u => UNITS[u.type].air) } : null;
}
/** Which enemies of `side` could walk or sail into `id` if we took it with one infantry? */
function retakers(g, side, id) {
  const saved = g.owner[id], mine = POWERS.find(p => SIDES[p] === side), here = at(g, id);
  g.owner[id] = mine; for (const u of here) u.dead = true;
  try { return POWERS.filter(p => SIDES[p] !== side && movers(attackReach(g, p).get(id))); }
  finally { g.owner[id] = saved; for (const u of here) delete u.dead; }
}
function edges(g, side, max = 2) {
  const reach = {}; for (const p of POWERS) reach[p] = attackReach(g, p);
  const take = [], leak = [];
  for (const [id, own] of Object.entries(g.owner)) {
    const v = g.space(id).ipc || 0; if (!own || v < 1) continue;
    const ours = SIDES[own] === side, def = at(g, id);
    if (def.length > max) continue;
    const by = POWERS.filter(p => (SIDES[p] === side) !== ours).map(p => ({ power: p, m: movers(reach[p].get(id)) })).filter(x => x.m);
    if (!by.length) continue;
    const row = { id, name: g.space(id).name, value: v, swing: 2 * v, def: list(def), empty: !def.length, by };
    if (ours) leak.push(row); else take.push({ ...row, retake: retakers(g, side, id) });
  }
  // free land first, then land nobody can take back, then value
  take.sort((a, b) => b.empty - a.empty || a.retake.length - b.retake.length || b.value - a.value);
  leak.sort((a, b) => b.empty - a.empty || b.value - a.value);
  return { take, leak, gates: ["caucasus", "india"].map(id => ({ id, name: g.space(id).name, owner: g.owner[id], ours: SIDES[g.owner[id]] === side, units: list(at(g, id)) })) };
}
const who = (by) => by.map(x => `${NAMES[x.power]}: ${[x.m.walk.length ? list(x.m.walk) : "", x.m.ship.length ? list(x.m.ship) + " by sea" : "", x.m.planes.length ? "+" + list(x.m.planes) : ""].filter(Boolean).join(", ")}`).join("; ");
function text(r) {
  const L = ["## The edges", "Gates: " + r.gates.map(x => `${x.name} ${x.ours ? "OURS" : "THEIRS"} (${x.units})`).join(" · "), "",
    "### Take", "| Land | Worth | Swing a round | Held by | We can send | Can take it back |", "|---|--:|--:|---|---|---|"];
  for (const x of r.take) L.push(`| ${x.name} | ${x.value} | ${x.swing} | ${x.def} | ${who(x.by)} | ${x.retake.map(p => NAMES[p]).join(", ") || "**nobody next turn**"} |`);
  if (!r.take.length) L.push("| none | | | | | |");
  L.push("", "### Leaks", "| Our land | Worth | Held by | Who can walk in |", "|---|--:|---|---|");
  for (const x of r.leak) L.push(`| ${x.name} | ${x.value} | ${x.def} | ${who(x.by)} |`);
  if (!r.leak.length) L.push("| none | | | |");
  return L.join("\n");
}
module.exports = { edges, text };
if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf("--max"), max = i >= 0 ? +a.splice(i, 2)[1] : 2;
  if (!a[0] || !(max >= 0)) { console.error("usage: node tools/edges.js <position.json> [--max 2]"); process.exit(2); }
  const spec = JSON.parse(fs.readFileSync(a[0], "utf8")), meta = require("./game.js").gameFor(a[0]);
  if (meta && !spec.side) spec.side = meta.joe;
  const { game, side } = loadPosition(spec);
  console.log(text(edges(game, side, max)));
}
