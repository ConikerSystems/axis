#!/usr/bin/env node
/* How are we progressing?   node tools/stats.js <game-id> [--from 10]
   Reads the saved boards in games/<id>/ (r<round>-<power>.json, one per turn) and prints:
     1. every power now against the start of the round: pieces, IPC value, production, cash, attack, defense
     2. bought and lost by piece, for each power whose purchases were recorded
     3. production by region, round by round: the small lands (Joe: "it's a game of inches")
     4. lands that changed hands since the last round
     5. the War Report check: attack power, production and territories against our own count
   No database: every board file already holds every piece on the map.

   Optional in a board file:
     "bought": {"germany": {"inf": 9, "art": 2}}      placed since the previous saved board
     "war_report": {"production": {"germany": 31}, "attack": {"germany": 93}, "ipc": {"germany": 37}, "territories": {"germany": 11}}
   Attack power in the War Report is the sum of every piece's attack value (checked 2026-12-31), so a
   difference there means a piece was misread or missed. */
"use strict";
const fs = require("fs"), path = require("path");
const { loadPosition, MAP, UNITS, POWERS, SIDES } = require("./analyzer/position.js");
const DIR = process.env.AA_GAMES_DIR || path.join(__dirname, "..", "games");
const NAME = { soviet: "Russia", germany: "Germany", uk: "UK", japan: "Japan", us: "US" };
const SHORT = { infantry: "inf", artillery: "art", tank: "tank", aaa: "AA", fighter: "ftr", bomber: "bomber", submarine: "sub", destroyer: "DD", cruiser: "cruiser", carrier: "CV", battleship: "BB", transport: "transport" };
const LONG = { inf: "infantry", art: "artillery", arm: "tank", armor: "tank", aa: "aaa", ftr: "fighter", bmb: "bomber", sub: "submarine", dd: "destroyer", ca: "cruiser", cv: "carrier", ac: "carrier", bb: "battleship", trn: "transport" };
const REGIONS = {
  Africa: "egypt libya algeria morocco french_west_africa french_equatorial_africa belgian_congo rhodesia italian_east_africa union_of_south_africa french_madagascar",
  "India and Middle East": "india burma persia trans_jordan",
  "China and SE Asia": "manchuria kiangsu kwangtung anhwei szechwan sinkiang yunnan french_indo_china_thailand malaya",
  Siberia: "buryatia_s_s_r soviet_far_east yakut_s_s_r evenki_national_okrug",
  Russia: "russia caucasus kazakh_s_s_r novosibirsk vologda archangel karelia_s_s_r west_russia",
  Europe: "germany italy france united_kingdom northwestern_europe norway finland baltic_states poland belorussia ukraine_s_s_r bulgaria_romania southern_europe",
  Pacific: "japan borneo east_indies philippine_islands new_guinea hawaiian_islands new_zealand eastern_australia western_australia",
  Americas: "eastern_united_states central_united_states western_united_states mexico brazil west_indies central_america alaska western_canada eastern_canada",
};
for (const r in REGIONS) REGIONS[r] = REGIONS[r].split(" ");

const sum = (o, ps) => ps.reduce((n, p) => n + o[p], 0);
const zero = () => Object.fromEntries(POWERS.map(p => [p, 0]));
const signed = (n) => (n > 0 ? "+" : "") + n;
const list = (u) => Object.keys(SHORT).filter(k => u[k]).map(k => `${u[k]} ${SHORT[k]}`).join(", ") || "none";
const cost = (u) => Object.entries(u).reduce((n, [k, v]) => n + v * UNITS[k].cost, 0);

/* Plain start-of-turn boards only (no "-end", "-plan"), in the order they were played. */
function boards(dir) {
  const out = [];
  for (const f of fs.readdirSync(dir)) {
    const m = /^r(\d+)-([a-z]+)\.json$/.exec(f), i = m ? POWERS.findIndex(p => p === m[2] || p[0] === m[2]) : -1;
    if (i >= 0) out.push({ file: f, round: +m[1], power: POWERS[i], order: +m[1] * 10 + i });
  }
  return out.sort((a, b) => a.order - b.order);
}
function tally(spec, side) {
  const { game: g } = loadPosition({ ...spec, side });
  const t = { pieces: zero(), value: zero(), attack: zero(), defense: zero(), production: zero(), lands: zero(), units: Object.fromEntries(POWERS.map(p => [p, {}])), owner: g.owner, spec };
  for (const u of g.units) {
    const d = UNITS[u.type]; if (d.facility) continue;
    t.pieces[u.power]++; t.value[u.power] += d.cost; t.attack[u.power] += d.attack; t.defense[u.power] += d.defense;
    t.units[u.power][u.type] = (t.units[u.power][u.type] || 0) + 1;
  }
  for (const p of POWERS) t.production[p] = g.production(p);
  t.complete = POWERS.every(p => t.pieces[p]);
  return t;
}
function normal(u) {
  const o = {};
  for (const k in u) { const n = LONG[k] || k; if (!UNITS[n] || !(u[k] >= 0)) throw new Error(`"bought" has an unknown piece or count: ${k} ${u[k]}`); o[n] = (o[n] || 0) + u[k]; }
  return o;
}
/* before + bought - now, piece by piece. Negative means the board or the purchase is wrong: reported, never hidden. */
function losses(before, now, bought) {
  const lost = {}, wrong = {};
  for (const k in SHORT) { const n = (before[k] || 0) + (bought[k] || 0) - (now[k] || 0); if (n > 0) lost[k] = n; else if (n < 0) wrong[k] = -n; }
  return { lost, wrong };
}
function regions(t, ours) {
  const o = {};
  for (const r in REGIONS) { o[r] = [0, 0]; for (const s of REGIONS[r]) { const v = MAP.spaces[s].ipc || 0, w = t.owner[s]; if (SIDES[w]) o[r][ours.includes(w) ? 0 : 1] += v; } }
  return o;
}
function check(t) {
  const w = t.spec.war_report, out = []; if (!w) return null;
  for (const [key, label] of [["attack", "attack power"], ["production", "production"]])
    for (const p of POWERS) if (w[key] && w[key][p] != null && w[key][p] !== t[key][p]) out.push(`${NAME[p]} ${label}: War Report ${w[key][p]}, our board ${t[key][p]}`);
  return out;
}
function report(all, side, from = 0) {
  const ours = POWERS.filter(p => SIDES[p] === side), theirs = POWERS.filter(p => SIDES[p] !== side), L = [];
  const last = all[all.length - 1], first = all.find(b => b.round === last.round), starter = ours.includes("germany") ? "germany" : "soviet";
  const cash = last.t.spec.war_report && last.t.spec.war_report.ipc;
  L.push(`Now: round ${last.round}, ${NAME[last.power]} to move. Change is since the first board saved this round (${NAME[first.power]}).`, "");
  L.push("| Power | Pieces | IPC value | Production | Cash | Attack | Defense |", "|---|--:|--:|--:|--:|--:|--:|");
  const cell = (k, ps) => { const a = sum(last.t[k], ps), d = a - sum(first.t[k], ps); return first === last || !d ? `${a}` : `${a} (${signed(d)})`; };
  const line = (n, ps) => L.push(`| ${n} | ${["pieces", "value", "production"].map(k => cell(k, ps)).join(" | ")} | ${cash && ps.every(p => cash[p] != null) ? sum(cash, ps) : "–"} | ${cell("attack", ps)} | ${cell("defense", ps)} |`);
  for (const p of ours) line(NAME[p], [p]); line("**Us**", ours);
  for (const p of theirs) line(NAME[p], [p]); line("**Them**", theirs);

  // Purchases, added up over the round's boards after the first.
  const got = {};
  for (const b of all) if (b.round === last.round && b !== first) for (const p in b.t.spec.bought || {}) { const u = normal(b.t.spec.bought[p]); got[p] = got[p] || {}; for (const k in u) got[p][k] = (got[p][k] || 0) + u[k]; }
  if (Object.keys(got).length) {
    L.push("", "| Power | Bought this round | IPC | Lost this round | IPC |", "|---|---|--:|---|--:|");
    const bad = [];
    for (const p of POWERS) if (got[p]) { const { lost, wrong } = losses(first.t.units[p], last.t.units[p], got[p]); L.push(`| ${NAME[p]} | ${list(got[p])} | ${cost(got[p])} | ${list(lost)} | ${cost(lost)} |`); if (Object.keys(wrong).length) bad.push(`${NAME[p]}: ${list(wrong)} more on the board than it could have`); }
    for (const b of bad) L.push("", `CHECK: ${b}.`);
  }

  // One row per round, from the board where our side starts.
  const rows = all.filter(b => b.power === starter && b.round >= from && b.t.complete); if (rows[rows.length - 1] !== last) rows.push(last);
  const tag = (b) => b === last && b.power !== starter ? `${b.round} now` : `${b.round}`;
  L.push("", "| Round | Army value us / them | Ours as % of theirs | Production us / them | Attack us / them | Defense us / them |", "|--:|--:|--:|--:|--:|--:|");
  for (const b of rows) { const x = (k) => `${sum(b.t[k], ours)} / ${sum(b.t[k], theirs)}`; L.push(`| ${tag(b)} | ${x("value")} | ${Math.round(100 * sum(b.t.value, ours) / Math.max(1, sum(b.t.value, theirs)))}% | ${x("production")} | ${x("attack")} | ${x("defense")} |`); }

  if (last.power !== starter) L.push("", "The \"now\" row is mid-round: it leaves out what the powers still to move will buy and place, so compare full rounds only.");

  const names = Object.keys(REGIONS), reg = rows.map(b => regions(b.t, ours));
  L.push("", "Our production by region (the whole region is worth the number in the header):", "", `| Round | ${names.map(n => `${n} (${REGIONS[n].reduce((a, s) => a + (MAP.spaces[s].ipc || 0), 0)})`).join(" | ")} |`, `|--:|${names.map(() => "--:").join("|")}|`);
  rows.forEach((b, i) => L.push(`| ${tag(b)} | ${names.map(n => reg[i][n][0]).join(" | ")} |`));

  const prev = rows[rows.length - 2];
  if (prev) {
    const won = [], gone = [], label = (s) => `${MAP.spaces[s].name || s} ${MAP.spaces[s].ipc}`;
    for (const s of names.flatMap(n => REGIONS[n])) { const a = ours.includes(prev.t.owner[s]), z = ours.includes(last.t.owner[s]); if (a !== z) (z ? won : gone).push(s); }
    const v = (x) => x.reduce((n, s) => n + (MAP.spaces[s].ipc || 0), 0);
    L.push("", `Lands since the start of round ${prev.round}: won ${won.map(label).join(", ") || "none"} (+${v(won)}); lost ${gone.map(label).join(", ") || "none"} (-${v(gone)}).`);
  }
  const c = check(last.t);
  L.push("", c === null ? "War Report check: none saved for this board." : c.length ? "War Report check, these do not match:\n" + c.map(x => "- " + x).join("\n") : "War Report check: our board matches.");
  return L.join("\n");
}
function load(id) {
  const dir = path.join(DIR, id), side = JSON.parse(fs.readFileSync(path.join(dir, "game.json"), "utf8")).joe;
  return { side, all: boards(dir).map(b => ({ ...b, t: tally(JSON.parse(fs.readFileSync(path.join(dir, b.file), "utf8")), side) })) };
}
if (require.main === module) {
  const id = process.argv[2], k = process.argv.indexOf("--from"), from = k > 0 ? Number(process.argv[k + 1]) : 0;
  if (!id || id.startsWith("--") || !Number.isFinite(from)) { console.error("usage: node tools/stats.js <game-id> [--from 10]"); process.exit(2); }
  const { side, all } = load(id);
  if (!all.length) { console.error(`no saved boards in ${id}`); process.exit(1); }
  console.log(`# ${id}: progress (Joe = ${side})\n\n` + report(all, side, from));
}
module.exports = { boards, tally, losses, normal, regions, check, report, load, REGIONS };
