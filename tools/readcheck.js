#!/usr/bin/env node
/* readcheck — test a board read against the board before it, before any odds are given.

     node tools/readcheck.js <new.json> [<previous.json>]      # previous defaults to the newest older file in the folder

   A screenshot read goes wrong in a few known ways (aa-turn/LEARNINGS.md, section 5): a fleet
   copied forward unread, a stack that grew by more than its owner could buy, planes at sea
   with no deck, a count that changed for a power that has not moved. This prints what changed
   and an ASK list: only those go on a form to Joe. Optional in the position file:
     "report": { "germany": 63, "japan": 48 }   // unit totals from the War Report
   Exit code 1 if anything is on the ASK list. */
"use strict";
const fs = require("fs"), path = require("path");
const { loadPosition, UNITS, POWERS, SIDES, MAP } = require("./analyzer/position.js");
const { gameFor } = require("./game.js");

function load(file) {
  const spec = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!spec.side) { const g = gameFor(file); spec.side = (g && g.joe) || "axis"; }
  return { spec, game: loadPosition(spec).game };
}
/** { space: { power: { type: n } } } and totals per power. */
function census(g) {
  const by = {}, tot = {};
  for (const p of POWERS) tot[p] = { units: 0, ipc: 0, types: {} };
  for (const u of g.units) {
    if (u.dead || UNITS[u.type].facility) continue;
    const s = (by[u.space] = by[u.space] || {}), c = (s[u.power] = s[u.power] || {});
    c[u.type] = (c[u.type] || 0) + 1;
    tot[u.power].units++; tot[u.power].ipc += UNITS[u.type].cost; tot[u.power].types[u.type] = (tot[u.power].types[u.type] || 0) + 1;
  }
  return { by, tot };
}
const SH = { infantry: "inf", artillery: "art", tank: "tank", aaa: "AA", fighter: "ftr", bomber: "bmb", submarine: "sub", transport: "trn", destroyer: "DD", cruiser: "CA", carrier: "CV", battleship: "BB" };
const txt = (c) => Object.keys(SH).filter(t => c && c[t]).map(t => `${c[t]} ${SH[t]}`).join(" ") || "—";
const same = (a, b) => txt(a) === txt(b);
const name = (id) => MAP.spaces[id].sea ? id : MAP.spaces[id].name;
/** Powers that have taken a turn between two positions (turn order, wrapping by round). */
function movedBetween(a, b) {
  const ia = POWERS.indexOf(a.game.current), ib = POWERS.indexOf(b.game.current);
  const steps = (b.game.round - a.game.round) * POWERS.length + (ib - ia);
  if (steps <= 0) return new Set(steps === 0 ? [a.game.current] : POWERS);
  const out = new Set();
  for (let k = 0; k < Math.min(steps, POWERS.length); k++) out.add(POWERS[(ia + k) % POWERS.length]);
  out.add(b.game.current); // the power to move may be mid-turn in the screenshot
  return out;
}

function check(cur, prev) {
  const ask = [], notes = [], changes = [];
  const C = census(cur.game);
  // 1. planes at sea need a deck (2 per carrier, allied carriers count)
  for (const [sp, pw] of Object.entries(C.by)) {
    if (!MAP.spaces[sp].sea) continue;
    for (const side of ["axis", "allies"]) {
      let ftr = 0, cv = 0, bmb = 0;
      for (const [p, c] of Object.entries(pw)) if (SIDES[p] === side) { ftr += c.fighter || 0; cv += c.carrier || 0; bmb += c.bomber || 0; }
      if (ftr > 2 * cv) ask.push(`${sp}: ${ftr} fighters on ${cv} carrier(s) (${side}) — 2 per carrier`);
      if (bmb) ask.push(`${sp}: a bomber at sea (${side}) — bombers never stay in a sea zone`);
    }
  }
  // 2. War Report totals
  for (const [p, n] of Object.entries(cur.spec.report || {})) {
    const got = C.tot[p] && C.tot[p].units;
    if (got !== undefined && got !== Number(n)) ask.push(`${p}: the read has ${got} units, the War Report says ${n} (${got > n ? "+" : ""}${got - n}) — a stack is miscounted or missing`);
  }
  // 3. big or mixed stacks: the ones a scaled-down screenshot gets wrong
  for (const [sp, pw] of Object.entries(C.by)) {
    const n = Object.values(pw).reduce((s, c) => s + Object.values(c).reduce((x, y) => x + y, 0), 0);
    const kinds = Object.values(pw).reduce((s, c) => s + Object.keys(c).length, 0);
    if (n >= 10 || (Object.keys(pw).length >= 2 && kinds >= 4)) notes.push(`${name(sp)}: ${Object.entries(pw).map(([p, c]) => `${p} ${txt(c)}`).join(" | ")}`);
  }
  if (prev) {
    const P = census(prev.game), moved = movedBetween(prev, cur);
    for (const sp of new Set([...Object.keys(C.by), ...Object.keys(P.by)])) {
      for (const p of POWERS) {
        const a = (P.by[sp] || {})[p], b = (C.by[sp] || {})[p];
        if (same(a, b)) continue;
        changes.push(`${name(sp)} · ${p}: ${txt(a)} → ${txt(b)}`);
        if (!moved.has(p)) {
          // a power that has not moved can only LOSE units (to an attack), never gain or swap them
          const grew = Object.keys(SH).some(t => ((b || {})[t] || 0) > ((a || {})[t] || 0));
          if (grew) ask.push(`${name(sp)}: ${p} ${txt(a)} → ${txt(b)}, but ${p} has not moved since ${path.basename(prev.file)}`);
        }
      }
    }
    for (const p of POWERS) {
      const d = C.tot[p].ipc - P.tot[p].ipc;
      // the most a power can add: its bank then plus one collection for each turn it took (about 1.5x income covers both)
      const budget = (prev.game.ipc[p] || 0) + (prev.spec.income && prev.spec.income[p] || 60);
      if (d > 0 && !moved.has(p)) ask.push(`${p}: +${d} IPC of units without a turn`);
      else if (d > budget) ask.push(`${p}: +${d} IPC of units since ${path.basename(prev.file)}, more than it could buy (${budget})`);
      const gained = Object.keys(SH).filter(t => (C.tot[p].types[t] || 0) > (P.tot[p].types[t] || 0)).map(t => `+${(C.tot[p].types[t] || 0) - (P.tot[p].types[t] || 0)} ${SH[t]}`);
      const lost = Object.keys(SH).filter(t => (C.tot[p].types[t] || 0) < (P.tot[p].types[t] || 0)).map(t => `${(C.tot[p].types[t] || 0) - (P.tot[p].types[t] || 0)} ${SH[t]}`);
      if (gained.length || lost.length) notes.push(`${p} total ${P.tot[p].units} → ${C.tot[p].units} units (${P.tot[p].ipc} → ${C.tot[p].ipc} IPC): ${gained.concat(lost).join(", ")}`);
    }
    // 4. fleets of a power that moved, standing exactly where they were: read again or copied forward?
    for (const [sp, pw] of Object.entries(C.by)) {
      if (!MAP.spaces[sp].sea) continue;
      for (const [p, c] of Object.entries(pw)) {
        const n = Object.values(c).reduce((x, y) => x + y, 0);
        if (moved.has(p) && p !== cur.game.current && n >= 3 && same(c, (P.by[sp] || {})[p])) ask.push(`${sp}: ${p} ${txt(c)} is unchanged although ${p} moved — read again from this screenshot, not copied forward`);
      }
    }
    for (const id of Object.keys(MAP.spaces)) if (!MAP.spaces[id].sea && prev.game.owner[id] !== cur.game.owner[id]) changes.push(`${name(id)}: ${prev.game.owner[id]} → ${cur.game.owner[id]} (owner)`);
  }
  return { ask, notes, changes, totals: C.tot };
}

function main(argv) {
  const files = argv.filter(a => !a.startsWith("--"));
  if (!files.length) { console.error("usage: node tools/readcheck.js <new.json> [<previous.json>]"); process.exit(2); }
  const cur = Object.assign(load(files[0]), { file: files[0] });
  let prevFile = files[1];
  if (!prevFile) {
    const dir = path.dirname(path.resolve(files[0])), me = path.resolve(files[0]), t = fs.statSync(me).mtimeMs;
    const older = fs.readdirSync(dir).filter(f => /^r\d+.*\.json$/.test(f)).map(f => path.join(dir, f)).filter(f => f !== me && fs.statSync(f).mtimeMs <= t)
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    prevFile = older[0];
  }
  const prev = prevFile ? Object.assign(load(prevFile), { file: prevFile }) : null;
  const r = check(cur, prev);
  console.log(`Read check: ${path.basename(files[0])}${prev ? " against " + path.basename(prevFile) : " (no earlier board)"}`);
  console.log("Units: " + POWERS.map(p => `${p} ${r.totals[p].units}`).join(" · "));
  if (r.changes.length) console.log(`\nChanged (${r.changes.length}):\n` + r.changes.map(x => "  " + x).join("\n"));
  if (r.notes.length) console.log("\nZoom and recount (big or mixed stacks, totals):\n" + r.notes.map(x => "  " + x).join("\n"));
  console.log(r.ask.length ? `\nASK JOE (${r.ask.length}):\n` + r.ask.map(x => "  ⚠ " + x).join("\n") : "\nNothing to ask: the read is consistent with the last board.");
  process.exit(r.ask.length ? 1 : 0);
}
module.exports = { check, census, movedBetween };
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error("error: " + e.message); process.exit(2); } }
