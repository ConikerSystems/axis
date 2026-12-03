#!/usr/bin/env node
/* Live games Joe plays (A&A 1942 Online, iPad/iPhone) — one folder per game under games/
   (gitignored: game data stays on the Mac). Each folder holds game.json saying which side
   Joe plays in THAT game, who the opponent is and the win rule, plus its position files.

   Usage:
     node tools/game.js list                                   every game: side, opponent, newest position
     node tools/game.js new <id> --side axis|allies [--opponent Robert] [--win total-conquest]
                                                               start a game: folder + game.json + round-1 position
     node tools/game.js show <id>                              game.json and the newest position file
     node tools/game.js set <id> <key> <value>                 change status / opponent / win / notes

   game.json:
     { "id": "robert-2-axis", "opponent": "Robert", "joe": "axis", "joe_powers": ["germany","japan"],
       "win": "total-conquest", "status": "active", "started": "2026-12-02", "notes": "" }

   Win rules: "total-conquest" (Joe's usual: every enemy territory must be taken — capitals
   cut income but do not end the game), "capitals", "victory-cities" (the rulebook's 9/10).

   AA_GAMES_DIR overrides the games folder (tests use a temp folder). */
"use strict";
const fs = require("fs");
const path = require("path");

const SIDE_POWERS = { allies: ["soviet", "uk", "us"], axis: ["germany", "japan"] };
const WIN_RULES = {
  "total-conquest": "total conquest — every enemy territory must be taken; a capital cuts that power's income but does not end the game",
  "capitals": "capitals — the game ends when the enemy capitals fall",
  "victory-cities": "victory cities — Axis win at 9, Allies at 10 (rulebook)",
};
const STATUSES = ["active", "paused", "finished"];

const root = () => process.env.AA_GAMES_DIR || path.join(__dirname, "..", "games");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }; // local date

function readJSON(f) { return JSON.parse(fs.readFileSync(f, "utf8")); }
function writeJSON(f, o) { fs.writeFileSync(f, JSON.stringify(o, null, 2) + "\n"); }

function normSide(s) {
  const v = String(s || "").toLowerCase();
  if (v === "axis" || v === "allies") return v;
  if (v === "ally" || v === "allied") return "allies";
  throw new Error(`side must be "axis" or "allies" (got "${s}")`);
}
function normWin(w) {
  const v = String(w || "total-conquest").toLowerCase();
  if (!WIN_RULES[v]) throw new Error(`win must be one of ${Object.keys(WIN_RULES).join(", ")} (got "${w}")`);
  return v;
}

/** Newest position file (r<round>-*.json) in a game folder, by modification time. */
function latestPosition(dir) {
  const files = fs.readdirSync(dir).filter(f => /^r\d+.*\.json$/.test(f))
    .map(f => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
  return files.length ? path.join(dir, files[0].f) : null;
}

function newGame(id, opts = {}) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id || "")) throw new Error(`game id "${id}": use lower-case letters, digits and dashes, e.g. robert-2-axis`);
  const side = normSide(opts.side);
  const dir = path.join(root(), id);
  if (fs.existsSync(dir)) throw new Error(`game "${id}" already exists at ${dir}`);
  fs.mkdirSync(dir, { recursive: true });
  const game = {
    id, opponent: opts.opponent || "Robert", joe: side, joe_powers: SIDE_POWERS[side],
    win: normWin(opts.win), status: "active", started: opts.started || today(), notes: opts.notes || "",
  };
  writeJSON(path.join(dir, "game.json"), game);
  // Round 1 from the standard setup: no "units" key means the printed starting position.
  writeJSON(path.join(dir, "r1-soviet.json"), {
    side, toMove: "soviet", phase: "purchase", round: 1,
    notes: "Standard 1942 2nd Edition opening. Copy this file and change only what the screenshots show.",
  });
  return { dir, game };
}

/** game.json for the folder a position file sits in, or null. */
function gameFor(positionFile) {
  const f = path.join(path.dirname(path.resolve(positionFile)), "game.json");
  return fs.existsSync(f) ? readJSON(f) : null;
}

function listGames() {
  const r = root();
  if (!fs.existsSync(r)) return [];
  return fs.readdirSync(r, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => {
    const dir = path.join(r, d.name);
    const gf = path.join(dir, "game.json");
    const game = fs.existsSync(gf) ? readJSON(gf) : null;
    return { id: d.name, dir, game, latest: latestPosition(dir) };
  }).sort((a, b) => a.id.localeCompare(b.id));
}

function setField(id, key, value) {
  const gf = path.join(root(), id, "game.json");
  if (!fs.existsSync(gf)) throw new Error(`no game.json for "${id}"`);
  const g = readJSON(gf);
  if (key === "status" && !STATUSES.includes(value)) throw new Error(`status must be ${STATUSES.join(" / ")}`);
  if (key === "win") value = normWin(value);
  if (key === "joe" || key === "side") { g.joe = normSide(value); g.joe_powers = SIDE_POWERS[g.joe]; }
  else if (["status", "opponent", "win", "notes", "started"].includes(key)) g[key] = value;
  else throw new Error(`can set: status, opponent, win, notes, started, side`);
  writeJSON(gf, g);
  return g;
}

function describe(e) {
  const g = e.game;
  if (!g) return `${e.id}: ⚠️ no game.json — run "node tools/game.js new" or add one (side unknown)`;
  const latest = e.latest ? path.basename(e.latest) : "no position yet";
  return `${e.id}: Joe = ${g.joe.toUpperCase()} (${g.joe_powers.join(", ")}) vs ${g.opponent} · win: ${g.win} · ${g.status} · started ${g.started} · newest: ${latest}`;
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const flags = {}; const pos = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith("--")) flags[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : true;
    else pos.push(rest[i]);
  }
  if (cmd === "list" || !cmd) {
    const all = listGames();
    if (!all.length) return console.log("No games yet. Start one: node tools/game.js new <id> --side axis|allies");
    for (const e of all) console.log(describe(e));
    const active = all.filter(e => e.game && e.game.status === "active");
    if (active.length > 1) console.log(`\n${active.length} active games — confirm which one a screenshot belongs to before analyzing.`);
  } else if (cmd === "new") {
    const { dir, game } = newGame(pos[0], flags);
    console.log(`Started ${game.id}: Joe plays ${game.joe.toUpperCase()} (${game.joe_powers.join(", ")}) vs ${game.opponent}.`);
    console.log(`Win rule: ${WIN_RULES[game.win]}.`);
    console.log(`Folder: ${dir}  ·  round-1 position: r1-soviet.json`);
  } else if (cmd === "show") {
    const e = listGames().find(x => x.id === pos[0]);
    if (!e) throw new Error(`no game "${pos[0]}"`);
    console.log(describe(e));
    if (e.game) console.log(`Win rule: ${WIN_RULES[e.game.win] || e.game.win}`);
  } else if (cmd === "set") {
    console.log(describe({ id: pos[0], game: setField(pos[0], pos[1], pos.slice(2).join(" ")), latest: latestPosition(path.join(root(), pos[0])) }));
  } else {
    console.error("usage: node tools/game.js list | new <id> --side axis|allies [--opponent X] [--win total-conquest] | show <id> | set <id> <key> <value>");
    process.exit(2);
  }
}

module.exports = { SIDE_POWERS, WIN_RULES, newGame, listGames, gameFor, latestPosition, setField, normSide, normWin };
if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (e) { console.error("error: " + e.message); process.exit(1); }
}
