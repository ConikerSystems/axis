#!/usr/bin/env node
/* Are we winning the war, not just the battles?   node tools/trend.js <game-id> [--from 16]
   One board per round (the first one saved for the power that starts Joe's side), from games/<id>/r<round>-*.json:
   unit value each side, income, what each side must have lost since the last round, and the TRADE
   RATIO (IPC they lose per IPC we lose) against the ratio we need to break even.

   Why: game 2, rounds 20-23. Most battles were "good trades" and the side still collapsed: the
   Allies earned about twice as much, so a trade only helps if they lose about twice what we do.
   Losses are implied (value before + income - value after); a misread stack shows up here too.
   Put the War Report's production in the position file as "income": {"germany": 35, ...}: without it income comes
   from the territory colours in the file, which run high for whoever lost land we did not record. */
"use strict";
const fs = require("fs"), path = require("path");
const { loadPosition, UNITS, POWERS, SIDES } = require("./analyzer/position.js");
const DIR = process.env.AA_GAMES_DIR || path.join(__dirname, "..", "games");

function boards(dir, starter) {
  const best = new Map();
  for (const f of fs.readdirSync(dir)) {
    const m = /^r(\d+)-([a-z]+)\.json$/.exec(f); if (!m) continue;   // plain start-of-turn boards only
    if (m[2] !== starter && m[2] !== starter[0]) continue;
    best.set(+m[1], f);
  }
  return [...best].sort((a, b) => a[0] - b[0]);
}
function read(file, side) {
  const spec = JSON.parse(fs.readFileSync(file, "utf8")); spec.side = side;
  const { game: g } = loadPosition(spec);
  const v = { axis: 0, allies: 0 }, inc = { axis: 0, allies: 0 }, seen = new Set();
  for (const u of g.units) if (!UNITS[u.type].facility) { v[SIDES[u.power]] += UNITS[u.type].cost; seen.add(u.power); }
  for (const p of POWERS) if (g.capitalHeld(p)) inc[SIDES[p]] += spec.income && spec.income[p] != null ? spec.income[p] : g.production(p); // "income" in the file = the War Report's figure
  return { v, inc, complete: seen.size === POWERS.length };
}
function trend(rows, side) {
  const foe = side === "axis" ? "allies" : "axis";
  return rows.map((r, i) => {
    const p = rows[i - 1], o = { round: r.round, us: r.v[side], them: r.v[foe], incUs: r.inc[side], incThem: r.inc[foe], need: r.inc[foe] / Math.max(1, r.inc[side]) };
    if (p && r.round - p.round === 1) {
      o.lostUs = p.v[side] + p.inc[side] - r.v[side]; o.lostThem = p.v[foe] + p.inc[foe] - r.v[foe];
      if (o.lostUs > 0 && o.lostThem > 0) o.ratio = o.lostThem / o.lostUs;
    }
    return o;
  });
}
function text(t) {
  const L = ["| Round | Our units | Their units | Income us / them | We lost | They lost | They lose per 1 we lose | Need to break even |", "|--:|--:|--:|--:|--:|--:|--:|--:|"];
  const n = (x) => x == null ? "–" : Math.round(x);
  for (const r of t) L.push(`| ${r.round} | ${r.us} | ${r.them} | ${r.incUs} / ${r.incThem} | ${n(r.lostUs)} | ${n(r.lostThem)} | ${r.ratio ? r.ratio.toFixed(1) : "–"} | ${r.need.toFixed(1)} |`);
  const a = t[0], z = t[t.length - 1], k = z ? z.round - a.round : 0;
  if (k > 0) L.push("", `Per round since ${a.round}: our units ${((z.us - a.us) / k).toFixed(0)}, theirs ${((z.them - a.them) / k).toFixed(0)}. ` +
    (z.need > 1 ? `They out-earn us ${z.need.toFixed(1)} to 1: an even trade makes us weaker. Only income (taking or denying territory) or trades above ${z.need.toFixed(1)} to 1 turn this around.` : "We out-earn them: even trades are good for us."));
  return L.join("\n");
}
if (require.main === module) {
  const id = process.argv[2], k = process.argv.indexOf("--from"), from = k > 0 ? +process.argv[k + 1] : 0;
  if (!id) { console.error("usage: node tools/trend.js <game-id> [--from 16]"); process.exit(2); }
  const dir = path.join(DIR, id), side = JSON.parse(fs.readFileSync(path.join(dir, "game.json"), "utf8")).joe;
  const rows = [], skipped = [];
  for (const [round, f] of boards(dir, side === "axis" ? "germany" : "soviet")) {
    if (round < from) continue;
    const r = read(path.join(dir, f), side);
    if (r.complete) rows.push({ round, ...r }); else skipped.push(f);
  }
  console.log(`# ${id}: the war so far (Joe = ${side})\n\n` + text(trend(rows, side)));
  if (skipped.length) console.log(`\nSkipped (a power has no units in the file): ${skipped.join(", ")}`);
}
module.exports = { trend, boards, read, text };
