#!/usr/bin/env node
/* profile — which A&A 1942 Online defense profile is best for the sea attack that is coming?
   (Joe, 2026-12-30: the app removes our losses by the profile, automatically, on the enemy's
   turn, so the profile has to be right BEFORE we end ours.)

     node tools/profile.js "<their attack>" "<our fleet>" [--land] [--trials N] [--json]
     node tools/profile.js "1 bb 6 sub 3 ftr 1 bomber" "2 bb 2 cv 2 dd 7 sub 4 ftr"

   --land = our fighters have friendly land one space away that will still be ours after his turn.
   What each switch does: .claude/skills/aa-turn/DEFENSE_PROFILE.md. Every row fights to the end. */
"use strict";
const { parseForce } = require("./odds.js");
const { UNITS } = require("./analyzer/position.js");
const { mulberry32 } = require("../static/js/engine.js");

const AIR = new Set(["fighter", "bomber"]);
const ATK = { submarine: 2, destroyer: 2, cruiser: 3, carrier: 1, battleship: 4, fighter: 3, bomber: 4 };
const DEF = { submarine: 1, destroyer: 2, cruiser: 3, carrier: 2, battleship: 4, fighter: 4 };
const THEIR_ORDER = ["submarine", "destroyer", "fighter", "cruiser", "bomber", "carrier", "battleship"];
const ORDERS = {
  "fighter, carrier": ["submarine", "destroyer", "fighter", "carrier", "cruiser", "battleship"],
  "carrier, fighter": ["submarine", "destroyer", "carrier", "cruiser", "fighter", "battleship"],
};
const PROFILES = Object.keys(ORDERS).flatMap(name => [false, true].flatMap(saveLastDestroyer => [false, true].map(
  submergeWithFleet => ({ name, order: ORDERS[name], saveLastDestroyer, submergeWithFleet, singleHitFirst: true }))));

const alive = (s) => Object.keys(s.n).some(t => s.n[t] > 0);
const roll = (n, p, rng) => { let h = 0; while (n-- > 0) if (rng() * 6 < p) h++; return h; };
const firepower = (s, vals, pick, rng) => Object.keys(s.n).reduce((h, t) => h + (vals[t] && pick(t) ? roll(s.n[t], vals[t], rng) : 0), 0);

/** Remove `hits` from side s. can(t) = which types these hits may land on. */
function remove(s, hits, can, enemyHasSubs) {
  while (hits > 0) {
    if (s.singleHitFirst && can("battleship") && s.damaged < s.n.battleship) { s.damaged++; hits--; continue; }
    const saved = (t) => t === "destroyer" && s.saveLastDestroyer && enemyHasSubs && s.n.destroyer === 1;
    const t = s.order.find(x => s.n[x] > 0 && can(x) && !saved(x)) || s.order.find(x => s.n[x] > 0 && can(x));
    if (!t) return;
    if (t === "battleship" && s.damaged < s.n.battleship) { s.damaged++; hits--; continue; }
    s.n[t]--; hits--;
    if (t === "battleship") s.damaged = Math.min(s.damaged, s.n.battleship);
  }
}

function battle(attack, defense, prof, rng) {
  const A = { n: { ...attack }, damaged: 0, order: THEIR_ORDER, singleHitFirst: true };
  const D = { n: { ...defense }, damaged: 0, ...prof };
  delete D.n.transport;
  let under = 0;                                             // our submerged subs: safe, out of the battle
  const isSub = (t) => t === "submarine", air = (t) => AIR.has(t), ship = (t) => !isSub(t) && !air(t);
  for (let r = 0; r < 60 && alive(A) && alive(D); r++) {
    if (prof.submergeWithFleet && !A.n.destroyer && D.n.submarine) { under += D.n.submarine; D.n.submarine = 0; if (!alive(D)) break; }
    const aDD = A.n.destroyer > 0, dDD = D.n.destroyer > 0;
    const hit = (s, foe, h, by, ownDD) => remove(s, h, by === "sub" ? (t) => !air(t) : by === "air" && !ownDD ? (t) => !isSub(t) : () => true, foe.n.submarine > 0);
    // Subs shoot first unless the other side has a destroyer.
    const aFirst = dDD ? 0 : firepower(A, ATK, isSub, rng), dFirst = aDD ? 0 : firepower(D, DEF, isSub, rng);
    hit(D, A, aFirst, "sub"); hit(A, D, dFirst, "sub");
    const aSub = dDD ? firepower(A, ATK, isSub, rng) : 0, dSub = aDD ? firepower(D, DEF, isSub, rng) : 0;
    // A side hit by a first strike fires with what is left; otherwise both fire at full strength.
    const aAir = firepower(A, ATK, air, rng), aShip = firepower(A, ATK, ship, rng);
    const dAir = firepower(D, DEF, air, rng), dShip = firepower(D, DEF, ship, rng);
    hit(D, A, aSub, "sub");
    hit(A, D, dSub, "sub");
    hit(D, A, aAir, "air", aDD); hit(D, A, aShip, "ship");
    hit(A, D, dAir, "air", dDD); hit(A, D, dShip, "ship");
  }
  const held = alive(D);
  D.n.submarine = (D.n.submarine || 0) + under;
  return { held, us: D.n, them: A.n };
}

function compare(attack, defense, opts = {}) {
  const N = opts.trials || 20000, start = { ...defense };
  const cost = (n, from) => Object.keys(from).reduce((s, t) => s + (from[t] - (n[t] || 0)) * UNITS[t].cost, 0);
  return PROFILES.map(prof => {
    const rng = mulberry32(opts.seed || 4242), sum = { hold: 0, us: 0, them: 0, stranded: 0, lost: {} };
    for (let i = 0; i < N; i++) {
      const b = battle(attack, defense, prof, rng), left = { ...b.us };
      if (start.transport) left.transport = b.held ? start.transport : 0;
      const stranded = opts.land ? 0 : Math.max(0, (left.fighter || 0) - 2 * (left.carrier || 0));
      if (stranded) left.fighter -= stranded;
      sum.stranded += stranded; sum.hold += b.held ? 1 : 0;
      sum.us += cost(left, start); sum.them += cost(b.them, attack);
      for (const t in start) sum.lost[t] = (sum.lost[t] || 0) + start[t] - (left[t] || 0);
    }
    for (const t in sum.lost) sum.lost[t] /= N;
    return { ...prof, hold: sum.hold / N, us: sum.us / N, them: sum.them / N, net: (sum.them - sum.us) / N, stranded: sum.stranded / N, lost: sum.lost };
  });
}

function report(rows) {
  const sorted = rows.slice().sort((a, b) => b.net - a.net), on = (x) => (x ? "ON" : "off");
  const types = Object.keys(rows[0].lost);
  return [`| Lose first (after subs, destroyers) | Save last destroyer | Submerge with fleet | HOLD | IPC us | them | Average lost |`, "|---|---|---|--:|--:|--:|---|",
    ...sorted.map(r => `| ${r.name} | ${on(r.saveLastDestroyer)} | ${on(r.submergeWithFleet)} | ${(100 * r.hold).toFixed(1)}% | ${r.us.toFixed(0)} | ${r.them.toFixed(0)} | ${types.map(t => `${r.lost[t].toFixed(1)} ${t}`).join(", ")}${r.stranded >= 0.05 ? ` (${r.stranded.toFixed(1)} fighters had no deck)` : ""} |`)].join("\n");
}

function main(argv) {
  const pos = argv.filter((a, i) => !a.startsWith("--") && argv[i - 1] !== "--trials");
  if (pos.length < 2) { console.error('usage: node tools/profile.js "<their attack>" "<our fleet>" [--land] [--trials N] [--json]'); process.exit(2); }
  const k = argv.indexOf("--trials");
  const rows = compare(parseForce(pos[0]), parseForce(pos[1]), { land: argv.includes("--land"), trials: k >= 0 ? Number(argv[k + 1]) : undefined });
  console.log(argv.includes("--json") ? JSON.stringify(rows, null, 1) : report(rows));
}

module.exports = { compare, battle, remove, PROFILES };
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error("error: " + e.message); process.exit(1); } }
