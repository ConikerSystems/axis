#!/usr/bin/env node
/* strategy: what could we do with what we have? (Joe, 2026-12-30)
     node tools/strategy.js games/<id>/<position>.json [--rounds 4] [--ideas 5] [--win 85]
                            [--keep "alaska,sz62"] [--free "sz64"]
   Prints the best combined plan round by round (land, odds, IPC both sides), what it adds to our income, other ideas it
   beat, and the units and ships with no job. --keep: nothing leaves there. --free: ignore the guard on that place.
   Joe's priorities for a game: games/<id>/strategy.json (weights, reserve, keep, priorities).
   How it prices things, and what it cannot see: header of tools/analyzer/strategy.js. */
"use strict";
const fs = require("fs");
const { loadPosition, resolveSpace, MAP, POWERS } = require("./analyzer/position.js");
const { strategy, fork } = require("./analyzer/strategy.js");
const { odds, text: show } = require("./odds.js");
const S = MAP.spaces, NAME = { soviet: "Russia", germany: "Germany", uk: "UK", japan: "Japan", us: "US" };
const place = (id) => (S[id].sea ? id : S[id].name), pc = (x) => (x > 0.995 && x < 1 ? ">99" : Math.round(100 * x)) + "%";

/** Every fight again with the real battle rules, as it stands and with 2 more infantry. */
function check(st, power, trials) {
  const def = { ...st.def }; if (!Object.keys(def).length) { const r = odds({ attack: [{ ...st.force, fighter: st.fly || 0 }], defense: [{ infantry: 2 }], trials })[0]; return { win: 1, us: 0, them: 0, more: r.win, empty: true }; }
  const f = (d) => { const land = st.zone ? st.force : null; const air = { fighter: st.fly || 0 };
    // a landing with no planes still needs an attacker list, so it is run as a land attack (same dice without bombardment)
    return odds({ attack: [land && st.fly ? air : { ...st.force, ...air }], land: land && st.fly ? land : {}, defense: [d], trials })[0]; };
  const a = f(def), b = f({ ...def, infantry: (def.infantry || 0) + 2 });
  return { win: a.win, us: a.us.avg, them: a.them.avg, more: b.win };
}
function rows(c, r0, trials) {
  return c.steps.map(st => {
    const R = r0 + st.turn - 1, load = (l) => l ? `load ${show(l.units)} at ${place(l.from)}${l.buy ? " (bought the turn before)" : ""}, ` : "";
    if (st.kind === "move") return { R, turn: st.turn, text: `walk to ${place(st.id)}` };
    if (st.kind === "sail") return { R, turn: st.turn, text: `${load(st.load)}sail to ${st.id}`, zone: st.id };
    const x = check(st, c.power, trials);
    return { R, turn: st.turn, id: st.id, v: st.v, x, keep: st.retaken ? "he takes it back" : st.keepRounds <= 2 && (st.later || st.movedOn) ? "about 2 rounds" : "ours",
      text: `${load(st.via)}**${place(st.id)}** with ${show(st.force)}${st.fly ? ` + ${st.fly} planes` : ""}${st.movedOn && st.left && st.left.infantry ? ", leave 1 inf" : ""}` };
  });
}
function head(c) { return `${NAME[c.power]} from ${place(c.src.space)}` + (c.src.ships ? `: ${c.src.ships} transport${c.src.ships > 1 ? "s" : ""}${Object.keys(c.escort).length ? " with " + show(c.escort) : ", no escort needed"}` : `: ${show(c.use)}${c.src.buy ? " (new)" : ""}`); }
const TOP = ["| Round | Move | Win | IPC us / him | If he adds 2 inf | Land | Keep it? |", "|--:|---|--:|--:|--:|--:|---|"];
const line = (r) => r.id ? `| ${r.R} | ${r.text} | ${r.x.empty ? "empty" : pc(r.x.win)} | ${Math.round(r.x.us)} / ${Math.round(r.x.them)} | ${pc(r.x.more)} | +${r.v} | ${r.keep} |` : `| ${r.R} | ${r.text} | | | | | |`;

function report(res, r0, trials = 1500) {
  const { B, o } = res, L = [], gain = Array(o.rounds + 1).fill(0); let us = 0, him = 0;
  L.push(`## Best plan, rounds ${r0}-${r0 + o.rounds - 1}`, "");
  for (const c of res.plan) { const rs = rows(c, r0, trials); L.push(`### ${head(c)}`, ...TOP, ...rs.map(line));
    for (const r of rs) { if (r.id) { us += r.x.us; him += r.x.them; const n = r.keep === "ours" ? 99 : r.keep === "about 2 rounds" ? 2 : 1; for (let t = r.turn; t <= o.rounds && t < r.turn + n; t++) gain[t] += r.v; } }
    const loaded = rs.find(r => r.zone); if (loaded) { const f = fork(B, c.power, loaded.zone); if (f.length > 1) L.push("", `From ${loaded.zone} it can also land next turn on: ${f.map(place).join(", ")}.`); }
    L.push(""); }
  if (!res.plan.length) L.push("Nothing worth doing with the spare units.", "");
  L.push("### What it adds", "| Round | " + gain.slice(1).map((_, i) => r0 + i).join(" | ") + " |", "|---|" + "--:|".repeat(o.rounds), "| Our income up, his down by | " + gain.slice(1).map(x => "+" + x).join(" | ") + " |", "", `Units over the whole plan: we lose about ${Math.round(us)} IPC, he loses about ${Math.round(him)}.`, "");
  if (res.ideas.length) { L.push("## Other ideas (they use the same units, or pay less)"); for (const c of res.ideas) { const rs = rows(c, r0, trials).filter(r => r.id); L.push(`- **${head(c)}**: ` + rs.map(r => `R${r.R} ${place(r.id)} ${r.x.empty ? "empty" : pc(r.x.win)} +${r.v}${r.keep === "ours" ? "" : ` (${r.keep})`}`).join(", ")); } L.push(""); }
  L.push("## No job in this plan"); for (const x of res.idle.slice(0, 8)) L.push(`- ${NAME[x.power]}, ${place(x.space)}: ${show(x.units)} (${x.ipc} IPC)`); if (!res.idle.length) L.push("- nothing");
  L.push("", "## Staying put"); for (const x of res.pins) L.push(`- ${NAME[x.power]}, ${place(x.space)}: ${x.stay ? show(x.stay) + ", " : ""}${x.why}`);
  L.push("", `Enemy stacks are taken as they stand now; run it again after each enemy turn. ${res.searched} campaigns compared.`);
  return L.join("\n");
}
module.exports = { report, check };
if (require.main === module) {
  const a = process.argv.slice(2), f = {}; for (let i = a.length - 1; i >= 0; i--) if (a[i].startsWith("--")) { const [k, v] = a.splice(i, 2); f[k.slice(2)] = v; }
  if (!a[0]) { console.error(fs.readFileSync(__filename, "utf8").split("*/")[0].replace(/^#!.*\n\/\* ?/, "")); process.exit(2); }
  const spec = JSON.parse(fs.readFileSync(a[0], "utf8")), meta = require("./game.js").gameFor(a[0]); if (meta && !spec.side) spec.side = meta.joe;
  const { game, side } = loadPosition(spec), ids = (s) => (s ? s.split(",").map(x => resolveSpace(x.trim())) : []);
  const cfgFile = require("path").join(require("path").dirname(a[0]), "strategy.json"), cfg = fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, "utf8")) : {};
  const res = strategy(game, side, { weights: cfg.weights, reserve: cfg.reserve, rounds: Number(f.rounds) || 4, ideas: f.ideas ? Number(f.ideas) : 5, win: (Number(f.win) || 85) / 100, keep: ids(f.keep).concat(cfg.keep || []), free: ids(f.free) });
  if (cfg.priorities) console.log("Priorities: " + cfg.priorities.map((x, i) => `${i + 1}. ${x}`).join(" ") + "\n");
  console.log(report(res, (spec.round || 1) + (POWERS.indexOf(spec.toMove) > POWERS.indexOf(res.B.mine[0]) ? 1 : 0)));
}
