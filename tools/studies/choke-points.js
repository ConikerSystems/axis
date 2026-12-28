#!/usr/bin/env node
/* Caucasus and India as the two choke points, both sides. Run: node tools/studies/choke-points.js
   Stacks are those of game 3 (robert-axis-3, rounds 4-6), so each row answers "what if he had...".
   Every number in the "Choke points" section of aa-turn/LEARNINGS.md comes from here. */
"use strict";
const { odds } = require("../odds.js");
const T = Number(process.env.TRIALS) || 4000;
const pc = (x) => (x > 0.99 && x < 1 ? ">99" : x < 0.01 && x > 0 ? "<1" : Math.round(100 * x)) + "%";
const one = (s) => odds(Object.assign({ trials: T }, s))[0];
const head = (t, w = "WIN") => console.log(`\n### ${t}\n| Case | ${w} | IPC lost Axis / Allies |\n|---|--:|--:|`);
const atk = (n, attack, defense, o) => { const r = one(Object.assign({ attack, defense }, o)); console.log(`| ${n} | ${pc(r.win)} | ${Math.round(r.us.avg)} / ${Math.round(r.them.avg)} |`); };
const hold = (n, attack, defense, o) => atk(n, attack, defense, Object.assign({ defend: true }, o));

const G4 = "3 inf 1 art 7 tank 2 ftr";
head("Germany takes Caucasus (G4 force: 3 inf 1 art 7 tank 2 ftr)");
for (const d of ["5 inf 1 art 5 ftr", "7 inf 1 art 5 ftr", "5 inf 1 art 5 ftr 2 aa", "9 inf 1 art 5 ftr", "5 inf 1 art", "1 inf"]) atk("vs " + d, G4, d, { ipc: 4 });

head("Caucasus after the capture, Soviet counter", "HOLD");
hold("2 tanks alone vs 3 inf 2 art 1 ftr (what happened)", "3 inf 2 art 1 ftr", "2 tank");
hold("2 tanks + Japan's 3 ftr and bomber flown in", "3 inf 2 art 1 ftr", "2 tank 3 ftr 1 bomber");
hold("Allies leave it at 1 inf, keep all in Moscow: 7 inf 3 art 6 ftr vs 3 inf 1 art 7 tank", "7 inf 3 art 6 ftr", "3 inf 1 art 7 tank");
hold("same, Japan's 3 ftr and bomber there", "7 inf 3 art 6 ftr", "3 inf 1 art 7 tank 3 ftr 1 bomber");

head("The UK's turn, between Germany's capture and Japan's planes (G5: 3 inf 1 art 3 tank)", "HOLD");
hold("Soviets alone, no Japanese planes", "7 inf 1 art 1 ftr", "3 inf 1 art 3 tank");
hold("Soviets alone, 2 Japanese ftr and bomber", "7 inf 1 art 1 ftr", "3 inf 1 art 3 tank 2 ftr 1 bomber");
hold("UK 4 ftr and bomber first", "4 ftr 1 bomber", "3 inf 1 art 3 tank");
hold("UK 2 inf 1 tank 4 ftr and bomber (needs land units in Persia)", "2 inf 1 tank 4 ftr 1 bomber", "3 inf 1 art 3 tank");
{ // UK planes, then Japan lands 2 ftr + bomber, then the Soviets
  const G = "3 inf 1 art 3 tank", left = "3 tank";
  hold(`...the 3 tanks that usually survive ${G}, + 2 ftr and bomber, vs the Soviets`, "7 inf 1 art 1 ftr", left + " 2 ftr 1 bomber");
}

const SEA = "4 inf 2 art 3 ftr 1 bomber";
head("Japan takes India: 4 inf 2 art, 3 ftr, bomber, from the sea only");
for (const d of ["4 inf 1 aa 2 ftr", "7 inf 1 aa 2 ftr", "6 inf 2 art 1 aa 2 ftr", "4 inf 1 aa 5 ftr", "9 inf 2 art 1 aa 2 ftr"]) atk("vs " + d, SEA, d, { ipc: 3 });
head("Same, with 3 inf 2 art walking in from Burma and 2 battleships");
for (const d of ["7 inf 1 aa 2 ftr", "7 inf 1 aa 4 ftr", "9 inf 2 art 1 aa 2 ftr"]) atk("vs " + d, "3 inf 2 art 3 ftr 1 bomber", d, { land: "4 inf 2 art", bombard: "2 bb", ipc: 3 });
head("India after the capture vs Burma's 3 inf 2 art", "HOLD");
for (const g of ["2 art", "2 inf 2 art", "4 inf 2 art", "6 inf 2 art"]) { hold(g, "3 inf 2 art", g); hold(g + ", UK adds 2 ftr", "3 inf 2 art 2 ftr", g); }
