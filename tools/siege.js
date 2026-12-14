#!/usr/bin/env node
/* Capital watch: node tools/siege.js <position.json> [--at berlin,tokyo] [--windows 2] [--trials 300] [--floor 0.8] [--add 7]
   Default spaces: every capital Joe's side still holds. --add N = N more infantry there (a buy to test).
   See tools/analyzer/siege.js for what each window counts. */
"use strict";
const fs = require("fs");
const { loadPosition, resolveSpace, SIDES } = require("./analyzer/position.js");
const { siege, report } = require("./analyzer/siege.js");
const Games = require("./game.js");

function main(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) argv[i].startsWith("--") ? a[argv[i].slice(2)] = argv[++i] : a._.push(argv[i]);
  if (!a._[0]) { console.error("usage: node tools/siege.js <position.json> [--at germany,japan] [--windows 2] [--trials 300] [--floor 0.8] [--add N]"); process.exit(2); }
  const spec = JSON.parse(fs.readFileSync(a._[0], "utf8"));
  const meta = Games.gameFor(a._[0]);
  if (meta && !spec.side) spec.side = meta.joe;
  const { game: g, side } = loadPosition(spec);
  const CAPS = { berlin: "germany", tokyo: "japan", london: "united_kingdom", moscow: "russia", washington: "eastern_united_states" };
  const spaces = a.at ? a.at.split(",").map(s => CAPS[s.trim().toLowerCase()] || resolveSpace(s.trim()))
    : ["soviet", "germany", "uk", "japan", "us"].filter(p => SIDES[p] === side && g.capitalHeld(p)).map(p => g.capitalOf(p));
  console.log(`# Capital watch — round ${g.round}, ${g.current} to move`);
  for (const s of spaces) console.log("\n" + report(g, siege(g, side, s, { windows: +a.windows || 2, trials: +a.trials || 300, floor: +a.floor || 0.8, add: a.add ? { infantry: +a.add } : {} })));
}
if (require.main === module) main(process.argv.slice(2));
