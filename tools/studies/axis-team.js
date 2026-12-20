#!/usr/bin/env node
/* Axis team opening study — standard setup, standard rules. Run: node tools/studies/axis-team.js
   Every number in the "Axis as one team" section of aa-turn/LEARNINGS.md comes from here.
   Soviet sizes: "seen" = what Robert really had in game 2 at that round; "turtle" = he buys
   8 infantry every turn from R2 and loses none (the most he can have). */
"use strict";
const { odds } = require("../odds.js");
const T = Number(process.env.TRIALS) || 3000;
const pc = (x) => Math.round(100 * x) + "%";
const one = (spec) => odds(Object.assign({ trials: T }, spec))[0];
const line = (name, r) => console.log(`| ${name} | ${pc(r.win)} | ${Math.round(r.us.avg)} ±${Math.round(r.us.sd)} | ${Math.round(r.them.avg)} ±${Math.round(r.them.sd)} | ${r.net.avg >= 0 ? "+" : ""}${Math.round(r.net.avg)} (${Math.round(r.net.p10)} to ${Math.round(r.net.p90)}) |`);
const head = (t) => console.log(`\n### ${t}\n| Battle | WIN | IPC lost us | them | NET (10-90%) |\n|---|--:|--:|--:|--:|`);
/** Smallest n (0..max) for which fn(n) >= goal; null if none. */
const need = (fn, goal, max = 40, step = 1) => { for (let n = 0; n <= max; n += step) if (fn(n) >= goal) return n; return null; };
const f = (base, add) => base + (add ? " " + add : "");

head("G1 (Soviets opened on West Russia and Ukraine, sub to sz7, as Robert did)");
line("sz7 BB + trn: 2 sub, 2 ftr, bomber", one({ attack: "2 sub 2 ftr 1 bomber", defense: "1 bb 1 trn", sea: true }));
line("sz7: 2 sub, 2 ftr (bomber to Egypt)", one({ attack: "2 sub 2 ftr", defense: "1 bb 1 trn", sea: true }));
line("sz7: 1 sub, 2 ftr, bomber (1 sub to sz10)", one({ attack: "1 sub 2 ftr 1 bomber", defense: "1 bb 1 trn", sea: true }));
line("sz7: 1 sub, 2 ftr (sub to sz10, bomber to Egypt)", one({ attack: "1 sub 2 ftr", defense: "1 bb 1 trn", sea: true }));
// a Soviet sub parked in sz7 (Robert, game 2) cannot be hit by planes: only our subs can sink it
line("sz7 with a Soviet sub there: 2 sub, 2 ftr, bomber (WIN = sub sunk too)", one({ attack: "2 sub 2 ftr 1 bomber", defense: "1 bb 1 sub 1 trn", sea: true }));
line("sz10 DD + trn: 1 sub", one({ attack: "1 sub", defense: "1 dd 1 trn", sea: true }));
line("sz17 DD: BB", one({ attack: "1 bb", defense: "1 dd", sea: true }));
line("sz14 cruiser: BB", one({ attack: "1 bb", defense: "1 ca", sea: true }));
line("Egypt: Libya inf + tank, landing inf + art, ftr, bomber", one({ attack: "1 inf 1 tank 1 ftr 1 bomber", land: "1 inf 1 art", defense: "1 inf 1 art 1 tank 1 ftr", ipc: 2 }));
line("Egypt: same, no bomber", one({ attack: "1 inf 1 tank 1 ftr", land: "1 inf 1 art", defense: "1 inf 1 art 1 tank 1 ftr", ipc: 2 }));
line("Egypt: same, landing inf + tank, no bomber", one({ attack: "1 inf 1 tank 1 ftr", land: "1 inf 1 tank", defense: "1 inf 1 art 1 tank 1 ftr", ipc: 2 }));

head("J1 Pearl Harbor (sz53) with the sz44 submarine, which touches sz53");
const pearl = "1 cv 1 ftr 1 sub 1 dd";
line("Sub, cruiser, carrier, 2 ftr, bomber", one({ attack: "1 sub 1 ca 1 cv 2 ftr 1 bomber", defense: pearl, sea: true, as: "japan", vs: "us" }));
line("Same without the carrier (it waits in sz52: 1 ftr lands)", one({ attack: "1 sub 1 ca 1 ftr 1 bomber", defense: pearl, sea: true, as: "japan", vs: "us" }));
line("No sub (the 2026-12-17 study)", one({ attack: "1 ca 1 cv 2 ftr 1 bomber", defense: pearl, sea: true, as: "japan", vs: "us" }));
const usCounter = "1 bb 1 dd 2 ftr 1 bomber";
for (const left of ["1 cv 2 ftr 1 ca", "1 cv 2 ftr", "1 cv 1 ftr", "1 sub 1 cv 2 ftr 1 ca"])
  line(`US counter on what stays in sz53: ${left}`, one({ attack: usCounter, defense: left, sea: true, defend: true, as: "japan", vs: "us" }));
line("Pearl + the US counter, whole exchange", (() => { const r = one({ attack: "1 sub 1 ca 1 cv 2 ftr 1 bomber", defense: pearl, sea: true, as: "japan", vs: "us", then: [usCounter] }); return { win: r.then.hold, us: r.total.us, them: r.total.them, net: r.total.net }; })());

console.log("\n### Caucasus: can Germany hold it against the Moscow stack? (HOLD %)");
console.log("German stack there after capture, plus Japanese fighters flown in on Japan's turn (FIC and a carrier in sz35 both reach).");
const SOV = { "R3 seen (10 inf 4 art 5 ftr)": "10 inf 4 art 5 ftr", "R3 turtle (19 inf 4 art 3 ftr)": "19 inf 4 art 3 ftr", "R4 turtle (27 inf 4 art 3 ftr)": "27 inf 4 art 3 ftr", "R5 turtle (33 inf 6 art 3 ftr)": "33 inf 6 art 3 ftr" };
const GER = ["7 inf 5 tank", "10 inf 2 art 6 tank", "14 inf 2 art 10 tank", "18 inf 3 art 14 tank"];
console.log("| Soviet counter | " + GER.flatMap(g => [g, g + " + 4 JP ftr"]).join(" | ") + " |\n|---|" + GER.map(() => "--:|--:|").join(""));
for (const [nm, s] of Object.entries(SOV)) console.log(`| ${nm} | ` + GER.flatMap(g => [one({ attack: s, defense: g, defend: true }).win, one({ attack: s, defense: g + " 4 ftr", defend: true }).win]).map(pc).join(" | ") + " |");

head("G3 Caucasus by Germany, then the Soviet R4 counter with 4 Japanese fighters flown in (HOLD in the WIN column)");
for (const [nm, garrison] of [["seen (2 inf 1 art)", "2 inf 1 art"], ["defended (6 inf 1 art 1 tank 1 AA)", "6 inf 1 art 1 tank 1 aa"]]) {
  line(`Take it: 8 inf 2 art 4 ftr 1 bomber vs ${nm}`, one({ attack: "8 inf 2 art 4 ftr 1 bomber", defense: garrison, ipc: 4 }));
  for (const [sn, sov] of [["R4 seen", "9 inf 4 art 3 ftr"], ["R4 turtle", "27 inf 4 art 3 ftr"]]) {
    const r = one({ attack: "8 inf 2 art 4 ftr 1 bomber", defense: garrison, ipc: 4, stay: "12 tank 4 ftr", then: [sov] });
    line(`... then 12 tanks walk in + 4 JP ftr, ${sn} counter (${sov})`, { win: r.then.hold, us: r.total.us, them: r.total.them, net: r.total.net });
  }
}

console.log("\n### Moscow: German tanks needed for 75%, on top of 10 inf 2 art 5 ftr 1 bomber");
console.log("Second column: Japan attacks the leftovers the same round (one-two punch) with 4 ftr, 1 bomber and 4 tanks from Caucasus.");
const MOS = { "R4 seen (7 inf 4 art 3 ftr 2 AA)": "7 inf 4 art 3 ftr 2 aa", "R6 seen (11 inf 6 art 3 ftr 2 AA)": "11 inf 6 art 3 ftr 2 aa",
  "R4 turtle (27 inf 4 art 3 ftr 2 AA)": "27 inf 4 art 3 ftr 2 aa", "R5 turtle (33 inf 4 art 3 ftr 2 AA)": "33 inf 4 art 3 ftr 2 aa", "R6 turtle (39 inf 4 art 3 ftr 2 AA + 2 UK ftr)": "39 inf 4 art 5 ftr 2 aa" };
console.log("| Moscow holds | Germany alone | Germany, then Japan |\n|---|--:|--:|");
for (const [nm, d] of Object.entries(MOS)) {
  const a = need(n => one({ attack: `10 inf 2 art ${n} tank 5 ftr 1 bomber`, defense: d, trials: 800 }).win, 0.75, 60, 2);
  const b = need(n => one({ attack: `10 inf 2 art ${n} tank 5 ftr 1 bomber`, defense: d, follow: ["4 tank 4 ftr 1 bomber"], trials: 800 }).follow.win, 0.75, 60, 2);
  console.log(`| ${nm} | ${a == null ? "60+" : a} tanks | ${b == null ? "60+" : b} tanks |`);
}

console.log("\n### Atlantic: infantry needed to hold 90% against the UK and then the US (in a row)");
console.log("On top of the AA gun and 2 tanks. UK lands first with 3 ftr, 1 bomber and a battleship shot; the US follows with 2 ftr and 1 bomber.");
const LAND = [[2, 0], [4, 0], [4, 4], [8, 4], [8, 8]];
console.log("| UK lands | US lands | Infantry needed | IPC |\n|--:|--:|--:|--:|");
const half = (n) => `${Math.ceil(n / 2)} inf ${Math.floor(n / 2)} art`;
for (const [uk, us] of LAND) {
  const n = need(k => { const r = one({ attack: "3 ftr 1 bomber", land: half(uk), bombard: "1 bb", defense: `${k} inf 2 tank 1 aa`, defend: true, then: us ? [f(half(us), "2 ftr 1 bomber")] : [], trials: 800 }); return r.then ? r.then.hold : r.win; }, 0.9, 40);
  console.log(`| ${uk} | ${us} | ${n} | ${n * 3} |`);
}
