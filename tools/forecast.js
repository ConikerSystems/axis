#!/usr/bin/env node
/* Look 3-4 rounds ahead: income for every power, what each buys, and whether the key
   stacks (Berlin, Caucasus, the fleet...) still hold when the enemy that can reach them moves.
     node tools/forecast.js games/<id>/forecast.json [--rounds 4] [--trials 2000] [--json]
   Scenario format: tools/analyzer/forecast.js (header). */
"use strict";
const fs = require("fs");
const { forecast, report } = require("./analyzer/forecast.js");
const args = process.argv.slice(2);
const file = args.find(a => !a.startsWith("--"));
if (!file) { console.error("usage: node tools/forecast.js <scenario.json> [--rounds N] [--trials N] [--json]"); process.exit(2); }
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? +args[i + 1] : d; };
const sc = JSON.parse(fs.readFileSync(file, "utf8"));
if (args.includes("--rounds")) sc.rounds = opt("rounds", sc.rounds);
const out = forecast(sc, { trials: opt("trials", 2000), seed: opt("seed", 7) });
if (args.includes("--json")) console.log(JSON.stringify({ incomeRows: out.incomeRows, threatRows: out.threatRows }, null, 1));
else console.log(report(sc, out));
