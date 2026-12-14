#!/usr/bin/env node
/* Prediction ledger — what we told Joe, what happened, and whether the odds were any good.
     node tools/ledger.js <game> add <round> <battle|move> "<what>" <chance 0-100> [<us>/<them>]   prints an id
     node tools/ledger.js <game> result <id> yes|no|skipped [<us>/<them>] ["note"]
     node tools/ledger.js <game> score
   battle = dice we fought or faced ("we win France", "we hold Baltic"): tests the simulator.
   move   = what Robert will do ("UK hits Poland"): tests the read of the opponent.
   "skipped" = the battle never happened; it is listed, never scored. Kept in games/<game>/ledger.json (local). */
"use strict";
const fs = require("fs"), path = require("path");
const DIR = process.env.AA_GAMES_DIR || path.join(__dirname, "..", "games");
const ipc = (s) => { if (!s) return null; const m = /^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(s); if (!m) throw new Error(`IPC must look like 18/54 (us/them), got "${s}"`); return { us: +m[1], them: +m[2] }; };

function score(rows) {
  const out = {};
  for (const kind of ["battle", "move"]) {
    const done = rows.filter(r => r.kind === kind && (r.result === "yes" || r.result === "no"));
    if (!done.length) continue;
    const hit = (r) => r.result === "yes" ? 1 : 0;
    const bins = [[0, 50], [50, 80], [80, 95], [95, 101]].map(([a, b]) => {
      const x = done.filter(r => r.p >= a && r.p < b);
      return { label: b > 100 ? "95-100%" : `${a}-${b}%`, n: x.length, said: x.reduce((s, r) => s + r.p, 0) / (x.length || 1), got: 100 * x.reduce((s, r) => s + hit(r), 0) / (x.length || 1) };
    }).filter(b => b.n);
    const i = done.filter(r => r.ipc && r.actual);
    const sum = (f) => i.reduce((s, r) => s + f(r), 0);
    out[kind] = { n: done.length, brier: done.reduce((s, r) => s + (r.p / 100 - hit(r)) ** 2, 0) / done.length, bins,
      misses: done.filter(r => Math.abs(r.p / 100 - hit(r)) > 0.5),
      ipc: i.length ? { n: i.length, saidUs: sum(r => r.ipc.us), gotUs: sum(r => r.actual.us), saidThem: sum(r => r.ipc.them), gotThem: sum(r => r.actual.them) } : null };
  }
  out.skipped = rows.filter(r => r.result === "skipped").length;
  out.open = rows.filter(r => !r.result);
  return out;
}
function text(s) {
  const L = [];
  for (const [k, title] of [["battle", "Battles (is the simulator right?)"], ["move", "Robert's moves (do we read him right?)"]]) {
    const x = s[k]; if (!x) continue;
    L.push(`## ${title}: ${x.n} scored, Brier ${x.brier.toFixed(3)} (0 = perfect, 0.25 = coin flip)`, "", "| We said | Times | Average we said | Happened |", "|---|--:|--:|--:|");
    for (const b of x.bins) L.push(`| ${b.label} | ${b.n} | ${b.said.toFixed(0)}% | ${b.got.toFixed(0)}% |`);
    if (x.ipc) L.push("", `IPC in ${x.ipc.n} of them, us / them: we said ${x.ipc.saidUs.toFixed(0)} / ${x.ipc.saidThem.toFixed(0)}, it was ${x.ipc.gotUs.toFixed(0)} / ${x.ipc.gotThem.toFixed(0)}.`);
    if (x.misses.length) L.push("", "Wrong side of 50%:", ...x.misses.map(r => `- R${r.round} ${r.what}: said ${r.p}%, ${r.result}${r.note ? " (" + r.note + ")" : ""}`));
    L.push("");
  }
  L.push(`Never happened (not scored): ${s.skipped}. Still open: ${s.open.length}${s.open.length ? " — " + s.open.map(r => "#" + r.id + " " + r.what).join("; ") : ""}`);
  return L.join("\n");
}
function main([game, cmd, ...a]) {
  if (!game || !["add", "result", "score"].includes(cmd)) { console.error('usage: node tools/ledger.js <game> add <round> <battle|move> "<what>" <chance> [us/them] | result <id> yes|no|skipped [us/them] ["note"] | score'); process.exit(2); }
  const dir = path.join(DIR, game); if (!fs.existsSync(path.join(dir, "game.json"))) throw new Error(`no such game: ${game}`);
  const file = path.join(dir, "ledger.json"), rows = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  const save = () => fs.writeFileSync(file, JSON.stringify(rows, null, 1));
  if (cmd === "add") {
    const [round, kind, what, p, x] = a, n = Number(p);
    if (!["battle", "move"].includes(kind)) throw new Error("kind is battle or move");
    if (!(n >= 0 && n <= 100) || !(Number(round) > 0) || !what) throw new Error("need a round, what it is, and a chance 0-100");
    const id = rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    rows.push({ id, round: +round, kind, what, p: n, ipc: ipc(x) }); save(); console.log(`#${id} ${what}: ${n}%`);
  } else if (cmd === "result") {
    const r = rows.find(q => q.id === +a[0]); if (!r) throw new Error(`no prediction #${a[0]}`);
    if (!["yes", "no", "skipped"].includes(a[1])) throw new Error("result is yes, no or skipped");
    const hasIpc = a[2] && /^[\d.]+\/[\d.]+$/.test(a[2]);
    r.result = a[1]; if (hasIpc) r.actual = ipc(a[2]); const note = hasIpc ? a[3] : a[2]; if (note) r.note = note;
    save(); console.log(`#${r.id} ${r.what}: ${r.result}`);
  } else console.log(text(score(rows)));
}
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); } }
module.exports = { score, text };
