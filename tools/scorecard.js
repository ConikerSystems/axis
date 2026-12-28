#!/usr/bin/env node
/* What did each fight cost, by round, by front and by who attacked?
     node tools/scorecard.js <game> add <round> <power whose turn> <front> <us|them = who attacked> "<what>" <us>/<them> [--land N] [--about]
     node tools/scorecard.js <game> show [--from 7]
   us/them = IPC of units each side lost in that fight. --land = IPC a turn of territory we gained (minus: lost).
   --about = the count is an estimate. A walk-in with no fight is 0/0 with --land.
   Fronts: west (France, Berlin, Atlantic), russia (Caucasus, Ukraine, Moscow), india (India, Persia, Africa), pacific (Japan, China, Siberia).
   trend.js infers losses from income (a factory or unspent money looks like a loss); this one counts fights. Kept in
   games/<game>/battles.json (local). */
"use strict";
const fs = require("fs"), path = require("path");
const DIR = process.env.AA_GAMES_DIR || path.join(__dirname, "..", "games");
const FRONTS = ["west", "russia", "india", "pacific"], POWERS = ["soviet", "germany", "uk", "japan", "us"];

function make([round, power, front, by, what, loss], flags) {
  const m = /^(\d+)\/(\d+)$/.exec(loss || "");
  if (!(Number(round) > 0) || !POWERS.includes(power) || !FRONTS.includes(front) || !["us", "them"].includes(by) || !what || !m) throw new Error(`need: <round> <${POWERS.join("|")}> <${FRONTS.join("|")}> <us|them> "<what>" <us>/<them>`);
  const k = flags.indexOf("--land"), land = k >= 0 ? Number(flags[k + 1]) : 0;
  if (!Number.isFinite(land)) throw new Error("--land needs a number, e.g. --land -3");
  return { round: +round, power, front, by, what, us: +m[1], them: +m[2], land, ...(flags.includes("--about") ? { about: true } : {}) };
}
function group(rows, key, order) {
  const out = new Map((order || []).map(k => [k, null]));
  for (const r of rows) { const k = r[key], g = out.get(k) || { key: k, us: 0, them: 0, land: 0, n: 0, about: false }; g.us += r.us; g.them += r.them; g.land += r.land; g.n++; g.about = g.about || !!r.about; out.set(k, g); }
  return [...out.values()].filter(Boolean).map(g => ({ ...g, net: g.them - g.us, ratio: g.us ? g.them / g.us : null }));
}
const signed = (n) => (n > 0 ? "+" : "") + n;
function table(title, gs) {
  const L = [`| ${title} | We lost | They lost | Net | They lose per 1 we lose | Land, IPC a turn |`, "|---|--:|--:|--:|--:|--:|"];
  for (const g of gs) L.push(`| ${g.key} | ${g.us} | ${g.about ? "~" : ""}${g.them} | ${signed(g.net)} | ${g.ratio == null ? "–" : g.ratio.toFixed(1)} | ${signed(g.land)} |`);
  return L.join("\n");
}
function text(rows) {
  if (!rows.length) return "No fights recorded.";
  const name = rows.map(r => ({ ...r, who: r.by === "us" ? "We attacked" : "They attacked", all: "Total" }));
  const costly = rows.filter(r => r.us > r.them).sort((a, b) => (b.us - b.them) - (a.us - a.them)).slice(0, 5);
  return [table("Round", group(name, "round").sort((a, b) => a.key - b.key).concat(group(name, "all"))), table("Front", group(name, "front", FRONTS)), table("Who attacked", group(name, "who")),
    costly.length ? "Fights that cost us more than them:\n" + costly.map(r => `- R${r.round} ${r.what}: ${r.us}/${r.them}`).join("\n") : ""].filter(Boolean).join("\n\n");
}
function main([game, cmd, ...a]) {
  if (!game || !["add", "show"].includes(cmd)) { console.error('usage: node tools/scorecard.js <game> add <round> <power> <front> <us|them> "<what>" <us>/<them> [--land N] [--about] | show [--from N]'); process.exit(2); }
  const dir = path.join(DIR, game); if (!fs.existsSync(path.join(dir, "game.json"))) throw new Error(`no such game: ${game}`);
  const file = path.join(dir, "battles.json"), rows = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  if (cmd === "add") { const r = make(a.slice(0, 6), a.slice(6)); rows.push(r); fs.writeFileSync(file, JSON.stringify(rows, null, 1)); console.log(`R${r.round} ${r.what}: ${r.us}/${r.them}, land ${signed(r.land)}`); }
  else { const k = a.indexOf("--from"), from = k >= 0 ? +a[k + 1] : 0; console.log(text(rows.filter(r => r.round >= from))); }
}
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); } }
module.exports = { make, group, text, FRONTS };
