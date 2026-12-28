# HANDOFF — Axis 1942

_Updated: 2026-12-28: live game `robert-axis-3` (Joe = Axis), round 6, UK turn. Choke-point playbook for both sides added._

## 2026-12-28: `robert-axis-3` live, choke-point playbook

**Where it stands:** round 6, UK's purchase. Germany holds Caucasus and Persia, Japan holds India (2 artillery, likely to be retaken).
Last board: `games/robert-axis-3/r6-uk.json` (local). Predictions are in the game's ledger.

**Done:** `aa-turn/LEARNINGS.md` "Choke points" (how both gates fell, the Axis plan, the Allied counter), numbers from
`tools/studies/choke-points.js`; summary in SKILL.md section 5; Robert's new habits in ROBERT.md.

**Next:** Japan 6: retake or fill India, 4 infantry and 4 subs at Tokyo, carrier fighters to Caucasus, sz35 ships home.

## 2026-12-20: Axis team plan, the odds command, screenshot reading

**Where it stands:** no live game. Joe plays the **Axis** next against Robert (Allies later too). Tools and playbook are ready.

**Done**
- `tools/odds.js`: one row per battle: WIN/HOLD %, IPC lost each side ± spread, NET with a 10-90% range. Options side by
  side (`a / b`), `--sea`, `--land`, `--bombard`, `--then` (enemy counters in a row), `--follow` (Germany then Japan on one
  square), `--defend`, `--pos/--at` (other side from the board). Under a second. Now the answer format for every battle.
- `tools/shot.js` (screenshot into 12 zoomed tiles) and `tools/readcheck.js` (a read against the last board: changes,
  stacks to recount, an ASK list). Only the ASK list goes on a form.
- `tools/studies/axis-team.js`: the opening study. Results in `aa-turn/LEARNINGS.md`, "Axis as one team"; summary in SKILL.md section 5.
- Found: the sz44 sub reaches Pearl (87%, was 67%); game 2's Moscow was 7-11 infantry through R6 and Caucasus nearly empty.
- Tests: `tests/odds.test.js`, `tests/readcheck.test.js`, both in the gate (twelve suites).

**Next**
- Start the game: `node tools/game.js new <id> --side axis --opponent Robert`. Round 1 answer uses the team table.
- Joe to decide on J1 (after seeing UK1): Pearl with the sub, or India on J2.
- Not simulated yet: a whole-game race (Moscow against the UK/US landings); the income targets are from territory values.
- `shot.js` was tried on one old screenshot only. Check it on the first real one and adjust the grid if stacks are still small.

## 2026-12-14 — `robert-axis-2`: Berlin fell (Soviet R24), full postmortem

**Where it stands:** finished, lost (Joe confirmed 2026-12-14; `game.json` set). Last board saved: Japan 23 (`r23-j-end.json`).

**Done**
- Postmortem in `aa-turn/LEARNINGS.md` (last section); Robert's profile corrected (he stops turtling once his
  units are about 1.5x ours).
- New tools: `tools/siege.js` (capitals, all enemies in a row, two turns out), `tools/trend.js` (units, income, trade ratio),
  `tools/ledger.js` (predictions vs results). `analyze.js --exposed` prints the in-a-row number too. Tests: `tests/siege.test.js`.
- aa-turn skill section 1b: the war check, every turn, first lines of the answer.

**Next:** a new game, side not chosen yet (Allies or Axis). `tools/game.js new <id> --side ...`, then section 1b from round 1;
side-by-side lists for both are at the end of LEARNINGS.md.

## 2026-12-10 — `robert-axis-2` (Joe = Axis), rounds 17-18

**Where it stands:** round 18, Germany's purchase. Board confirmed by Joe on forms and saved as
`games/robert-axis-2/r18-g.json` (local, gitignored); running notes in that folder's `NEXT.md`.
No G18 moves planned yet — Joe asked for a combined Axis assessment first.

**Done this session**
- `tools/analyzer/reach.js`: fighters with no land in range land only on a carrier that can END the
  turn within their remaining range, 2 seats per carrier (was one pool across every carrier: 5
  Manchuria fighters "landed" after an sz36 strike, really 2). Test in `tests/analyzer.test.js`.
- aa-turn skill: carrier-seat rule; piece-counting rules (plane silhouettes, no Korea, edge icons,
  split fleets, crop with ffmpeg at x1.366). Memory: `aa-icon-reading`.
- J17 played: fleet to sz36, took Yunnan/FIC/Malaya; US did not attack, massed in sz62 instead.

**Open / next (R18)**
- Threats: Tokyo falls 67% to the US unless reinforced (+5 inf +7 Burma F -> 0%); sz36 fleet 100%
  lost to the sz62 armada (2BB 4CV 8F); Persia 100% lost to the Soviet stack in Caucasus
  (35i 13a 8t 9F); Moscow holds only US 2F + UK 2B but Kazakh's Soviet inf blocks the G18 blitz.
- Berlin long-term: the Soviet stack reaches Berlin ~R20-21 (earlier run: falls 97% vs the whole army).
- Need from Joe: G18 War Report (banks), decide Germany buy (repair 6 + inf) and the combined plan.

**Run/test:** the nine suites in CLAUDE.md, all green at 1686a0e.

## 2026-12-08 — `robert-axis-2` (Joe = Axis), round 15, Japan noncombat
- **Resume from `games/robert-axis-2/NEXT.md`**, last section ("J15 noncombat — START HERE").
  Current board: `games/robert-axis-2/r15-japan.json`.
- **New tools this session** (after the Baltic loss in UK R15, Germany lost 76 of 88 IPC on a
  "92.8% hold"):
  - `tools/battle.js` — battle cards: WIN %, IPC lost us / them (1-in-4 bad case), the max counter
    of every enemy power on what stays (HOLD %, IPC), other exposed stacks, NET IPC with 10-90%
    spread. Hold-only cards (no target). `tests/battle.test.js` (5).
  - `sim.js` `defenseVerdict()` (SAFE / COSTLY HOLD / AT RISK / LOST), `defLossBad`; analyze.js
    prints verdict, survivors and a "quarter more attackers" stress line.
  - `reach.js`: transports load at a second coast mid-move (UK sz5 -> sz6 -> sz5); walk-in
    units don't take transport seats; fighters land on a carrier that moves this turn.
- **Skill rules added**: battle-card format (2-3 options as a table, no move narration), board
  colors by owner (UK tan, US green, Soviet red, Germany grey on blue-grey land, Japan orange),
  read the icon not the conversation.
- **Architecture talk pending** (Joe, later): one live board per game + history, War Report
  unit-total check, render the read on the app's map for a picture check, one command per turn.
  No SQLite needed now.
- Open: Caucasus holds only 27.7% if the US softens it and the Soviets follow (72.5% vs Soviets
  alone). Germany G16 next.

## 2026-12-07 — `robert-axis-2` (Joe = Axis), round 10
- **Resume from `games/robert-axis-2/NEXT.md`** (local, gitignored). Its last sections hold the
  G10 final orders (done), the combined Germany+Japan plan and the J10 choice still open.
- **Plan:** Germany takes Caucasus in G11 from Ukraine (22 tanks, 9 inf, 2 art, up to 6
  fighters, 100%). Japan takes Persia in J10, buys 3 fighters at India, and lands 6 fighters and
  the bomber in Caucasus in J11. We then hold it against the Soviet R12 counter 91%.
  The alternative is Manchuria in J10: we win it and the fleet survives the US counter 66.6%
  with a 4-destroyer buy, but India falls. Japan can't do both.
- **Next:** Joe sends the board after UK R10, then a full J10 re-evaluation.
- Since 2026-12-03 the aa-turn skill and its LEARNINGS.md gained 12 commits: canals, sea
  lanes, landing spots, transports, and that allies never attack together.
- Sim notes: power ids are `soviet` and `us`. `attackerSurvivors[].units` is a string such as
  "24 tank, 7 infantry", and its probability field is `pct`.

## 2026-12-03 — live games vs Robert: aa-turn skill, two games, one per side
Since 2026-11-30 the work has been coaching Joe through real A&A 1942 Online games against his
brother Robert, plus the app changes that grew out of it (merged from `ai-odds-figures`):
- **v1.17.0:** the computer AI plays with real battle odds; units drawn as nation-coloured
  figures; board fixes (sz5 does not touch Norway; sz65 touches Western Canada and Alaska).
- **Analyzer:** unit-by-unit battle grid with additive totals; factory sea zones and
  new-factory options; optional per-trial hook in `simulate()`.
- **`aa-turn` skill** (`.claude/skills/aa-turn/`): SKILL.md is the method (grid + "Strength X vs
  Y" + win % + expected losses for every attack and every next-round defense; two turns ahead;
  confirm unclear reads with a form). **LEARNINGS.md** holds what the games taught: routes,
  turn-order timing, how Robert plays, how Joe plays, and mistakes not to repeat.
- **Several games at once:** `node tools/game.js list | new <id> --side axis|allies | show | set`.
  Each `games/<id>/game.json` holds Joe's side and the win rule (Joe's: **total conquest**).
  The analyzer takes the side from it and warns on a mismatch. `tests/games.test.js` (6).

**Live games (data in `games/`, gitignored, Mac only):**

| Game | Joe | Where it stands |
|---|---|---|
| `vs-brother` | Allies | **Finished (Joe, 2026-12-16).** Was: Soviet R13 being played. Newest position `r13-soviet.json`. Plan given: West Russia (4 inf, 1 art, 2 F, 98.7%) and Kazakh (2 Moscow inf + Sinkiang inf, 89%), tank stays home, buy 5 inf. US R12 grabbed SE Asia and the East Indies with the whole fleet massed in sz36. |
| `robert-axis` | Axis | **Finished (Joe, 2026-12-16).** Started 2026-12-03; Robert's Soviet R1 already played. Only `r1-soviet.json` (standard opening) so far. |

**Never act in the game** — advice only, never end a phase (Joe's rule).
**One session per game:** keep each game's screenshots in its own session, and confirm which
game a screenshot belongs to (`node tools/game.js list`).

## v1.16.3 (2026-11-30) — official rulebook check + Load a game position
Joe supplied the official 1942 Second Edition rulebook PDF (text extracted with macOS PDFKit
via `osascript -l JavaScript`; no poppler on this Mac). Rules fixed to match it:
- **Bombing raids:** the factory's own air defense rolls one die per bomber (hit on 1); AA
  guns do NOT fire at raids (p.14, p.24). v1.9.1 had made it AA-gun-only — that was wrong.
- **AA-only territory:** the guns fire at attacking planes, then are destroyed automatically,
  no combat rolls (p.16, p.25). Joe confirmed the AA fires first.
- **Defenseless transports** also when the remaining units can't hit each other (p.18).
- Confirmed already right: sub surprise strike timing, destroyers cancel it, sea units stop in
  hostile zones (subs pass unless a destroyer), bombardment limit, battleship 2 hits, carriers
  1 hit, victory 9 / 10 checked after the US turn.
- **New home button "📋 LOAD A GAME POSITION":** paste a position JSON to set the board up
  exactly like a real game (`static/js/position.js`, shared with the analyzer; all seats
  hotseat; optional `"names": {"axis": "...", "allies": "..."}`). Verified in the browser with
  Joe's round-4 position (VC 7/9 · 6/10, US 44 IPC).
- Joe's "tracking chart" PDF is the Global 1940 IPC sheet — not a 1942 rule.

## v1.16.2 (2026-11-30) — hits split across classes were wasted
When an attacker's hits came in more than one class (sub hits + normal hits, or air +
normal), the second batch could be assigned to a defender already on the casualty strip
from the first, wasting the hit. Mixed attacking fleets were under-rated (6 subs + 1 DD vs
7 DD came out 37% instead of ~49%) in the app's own battles and in the analyzer.
`_askCasualties` now drops dead / casualty-strip units from each pool as it comes up. New
analyzer test pins the mirror-battle odds. Found while analyzing Joe's live game (round 4,
US turn): position in `games/vs-brother/` (local only).

## v1.16.1 (2026-11-30) — analyze a real game (standard rules) + combat fixes
Joe is playing a live game on his iPad (A&A 1942 Online) as the **Allies** against his
brother (Axis). He sends screenshots; Claude transcribes them and the analyzer does the math.

**New: `tools/analyze.js` + `tools/analyzer/`** (node, no build, not shipped to the web app):
- `position.js` loads a transcribed board into the real engine, **standard rules forced on**
  (every house rule off). Accepts printed names and shorthand ("sz 17", "Karelia", "inf",
  "bb"); refuses impossible transcriptions (tank at sea, overloaded transport).
- `sim.js` runs the real `Battle` from `combat.js` thousands of times: win / capture / hold
  odds with 95% CI, expected IPC losses and swing, likely survivors, plus the by-hand
  arithmetic (each unit's value, expected hits = Σ value/6, hit points, AA shots,
  bombardment, sub/destroyer notes). Also strategic bombing raids.
- `reach.js` finds every space a power can hit next turn (engine movement rules, incl. air
  landing, blitz, canals, amphibious with an approximation stated in the report).
- Report: board summary → enemy max threats with "add N infantry to hold 80%" → on your
  turn, every attack with max force, the cheapest ≥90% force and the counterattack risk.
  `--battle b.json` evaluates exact attacks Joe is considering.
- Game files go in `games/` (gitignored — game data stays local).
- `RULES.md` is the standard-rules reference the engine and analyzer follow.
- Tests: new `tests/analyzer.test.js` (11) checks the odds against exactly computed battles
  (1 inf vs 1 inf = 1/4 · 1/8 · 5/8; battleship vs destroyer = 414/441; fighter vs lone AA
  = 5/6) and is in the autosave test gate.

**Two engine rules fixes found while building it (affect the app's own games too):**
1. Land units aboard a transport attacked at sea used to defend (infantry 2, tank 3) and
   soak hits. They are cargo: never fight at sea, lost with the transport.
2. A defending sub sunk by the attacker's surprise strike now still fires its own surprise
   strike (both sides fire in the same step).
- `tests/engine.test.js` 70 → 72. Version `1.16.0 → 1.16.1`; `sw.js` `axis-v58 → axis-v59`.

**Rules points not confirmed against the printed rulebook** (its PDF was too large to fetch
and no PDF tools are installed here): whether a lone AA gun fires before it is destroyed, and
the exact surprise-strike casualty timing — fix 2 follows forum quotes of the rulebook.


## v1.16.0 (2026-08-13) — AI amphibious invasions + mobilize/carrier fixes
Four things Joe hit playing the USA in a live game.

**1. The computer now invades by sea (`ai.js`).** The long-standing "v1 AI doesn't do
amphibious invasions" gap is closed. Three new pieces, all going through ordinary engine
APIs so the AI still can't make an illegal move:
- `loadTransports` — fills transports from adjacent friendly coasts, heaviest unit first
  (a tank plus an infantry is the strongest legal pair), and never strips a territory's
  last defender.
- `sailTransports` + `invasionSeaMap` — a BFS over sea zones where distance 0 means
  "borders an enemy-held coast"; loaded transports steer down that gradient, avoiding
  zones held by enemy warships (a transport is defenceless, and a contested zone repels
  the landing anyway).
- `amphibiousAssaults` — runs **first** in combat move, so the air support its estimate
  counted on is still uncommitted. Picks the best enemy coast reachable from an unblocked
  staging zone, declares via `offloadTransport`, then flies the supporting aircraft in.
  One transport per target, so estimates stay honest.
- Observed in AI-vs-AI runs: US → Italy / France / Northwestern Europe, Germany →
  Archangel / Caucasus, Japan → Manchuria / Alaska, UK → France. The Allies now hold their
  own in the smoke games where the Axis used to run away with it.

**2. Mobilize can no longer be ended with units unplaced (the vanishing-units bug).**
`endMobilize()` silently refunded unplaced purchases and cleared the list, so END PHASE —
or an accidental press of the big round HOLD button — made bought units disappear.
- `engine.js`: new `placementSpaces(unitType)` is now the **single source of truth** for
  where a unit may be placed (the board highlight and the guard both read it, so what the
  board offers and what `place()` accepts can't drift apart), plus `unplacedPlaceable()`.
- `ui.js`: END PHASE is **blocked** while any purchase still has a legal space, with a
  banner naming what's left — the same pattern noncombat already used for stranded
  aircraft. Genuinely unplaceable units (factories at capacity) still refund, but only
  behind an explicit confirm that names the IPC amount. A fighter left hovering at sea
  with no deck under it gets its own confirm before it's lost.

**3. A fighter can be placed at sea before its carrier (rulebook p.16).** `place()` used to
demand a carrier already sitting in the zone, so buying a carrier + fighter only worked if
you placed the carrier first — the old code comment admitted it was a workaround.
- `engine.js`: `_placementDeckRoom` counts open decks already in the zone **plus** two per
  carrier still waiting to be placed, minus fighters already parked there. `_icForSeaPlacement`
  makes sure the factory has room for the fighter *and* its carrier, so you can't strand a
  plane by filling the last slot. Placement order no longer matters either way.

**4. Carrier landings verified end to end**, two fighters per deck. Engine logic was already
right; confirmed in a real browser session that fighters fly out, seat on the deck, and
noncombat ends cleanly — and that a 3rd fighter is refused rather than silently drowned.

- **Tests:** `tests/engine.test.js` 61 → **70** (mobilize guard, placement order, deck
  reservation, IC-capacity trap). New **`tests/ai-amphib.test.js`** (12) covers loading,
  sailing, assault declaration, the blocked-zone and too-strong-to-take refusals, and a
  full AI-vs-AI run asserting no land unit is ever adrift. All suites green; smoke OK.
- **Browser-verified** (Playwright, hand-built save states): the mobilize block, fighter
  placed at sea before its carrier, two fighters landing on one deck, and a human USA
  amphibious assault declared on Finland.
- Version `1.15.6 → 1.16.0`; `sw.js` cache `axis-v57 → axis-v58`.

## Older sessions (v1.1–v1.15.6)
Moved verbatim to [HANDOFF_ARCHIVE.md](HANDOFF_ARCHIVE.md). None hold open items.

## Where things stand
A **complete, playable** digital edition of Axis & Allies 1942 Second Edition as an
installable PWA. Engine, combat resolver, AI opponent, SVG board, and full UI are built
and verified. **Current version: v1.17.0** (`static/js/version.js`; `sw.js` cache `axis-v62`),
live at https://conikersystems.github.io/axis/. As of v1.16.1 (2026-11-30): engine tests 74,
AI-amphib 12, super-bomber 16, analyzer 12 and AI-vs-AI smoke games all green.
Verified end-to-end in a browser: setup → purchase → drag-drop combat move → dice battle
board (with artillery support, casualties, capture) → noncombat with stranded-air rescue
→ mobilize/income → hotseat handoff → AI turns → round rollover and victory-city tracking.

## What we built
- **`tools/convert-triplea.js`** — converts the TripleA `world_war_ii_v5_1942` community
  map into `static/js/map-data.js`. Cross-checks incomes (24/41/31/30/42) and the 13
  victory cities against the official rulebook; fails loudly on mismatch. 96 land + 65 sea
  spaces, 403 adjacencies, canals (Panama/Suez), full starting setup, and simplified SVG
  polygon geometry for the faithful board.
- **`static/js/engine.js`** — six-phase turn state machine, movement legality (blitz, subs,
  transports, carriers, air range + landing demonstration, canals, Turkish Straits option),
  purchase/mobilize with IC capacity + damage, capture/liberation/capital looting, income,
  victory check. Seeded RNG + snapshot/restore. **Territory reassignment** for custom layouts.
- **`static/js/combat.js`** — decision-driven `Battle` (same code for human dialogs and AI):
  AA fire, sub surprise strike/submerge, shore bombardment, strategic bombing, class-based
  hit assignment (subs/air constraints, transports last), battleship two-hit, defenseless
  transports, retreat, capture. Plus air-landing helpers for noncombat.
- **`static/js/ai.js`** — rules-legal computer opponent: heuristic purchases, expected-value
  attack selection, capital defense, front-line reinforcement, safe air landing.
- **`static/js/board.js`** — SVG world map with pan/zoom (touch + wheel), unit stacks with
  counts/cargo badges, victory-city stars, IC + damage markers, drag-and-drop with
  legal-target highlighting.
- **`static/js/ui.js`** — setup screen (human/computer, names, optional-rule toggles,
  CUSTOMIZE TERRITORIES editor), top bar (round/phase/VC/IPC), purchase & mobilize panels,
  battle modal with dice, hotseat handoff, AI turn runner, autosave/continue, undo, game log.
- PWA shell: `index.html`, `about.html`, `manifest.webmanifest`, `sw.js` (network-first),
  icons, footer/version, Update button, Share/Feedback.

## Unfinished / future
- ✅ **Deployed** (since v1.1): public repo `ConikerSystems/axis`, GitHub Pages on `main`,
  live at `conikersystems.github.io/axis/`.
- ✅ **AI amphibious invasions — done in v1.16.0.** Strategic bombing raids are still the
  remaining AI gap (it fights on land and sea and now invades by sea, but never bombs).
- Larry Harris Gencon 3.0 alternate scenario (needs its alternate setup data).
- Low Luck dice mode.

## How to run / test
- Local preview: `python3 -m http.server 8642` in the repo root → open `localhost:8642`.
  (A `.claude/launch.json` "axis" config exists for the preview tool.)
- Tests: `node tests/engine.test.js`, `node tests/superbomber.test.js`,
  `node tests/ai-amphib.test.js`, `node tests/analyzer.test.js`, `node tests/ai-odds.test.js`,
  `node tests/games.test.js`, `node tests/smoke.test.js`. Run all seven before deploy
  (`tests/online.test.js` is manual; it needs a network token). Node 26.8.2 is installed on
  the Mac (Homebrew, 2026-09-15): all offline suites pass there (72 / 16 / 12 / 11 / smoke OK),
  and `.claude/source.json` `"test"` runs them as the autosave gate.
- Analyze a real game: `node tools/analyze.js games/<name>/position.json` (see
  `tools/analyzer/README.md` for the position and battle formats).
- Regenerate board data: clone `github.com/triplea-maps/world_war_ii_v5_1942`, then
  `node tools/convert-triplea.js <that repo>`.

## Next steps
0. **Joe's live games vs Robert:** load the `aa-turn` skill, run `node tools/game.js list`, ask which
   game a screenshot is from if unsure, transcribe into `games/<id>/`, analyze, answer with counts and
   odds. After each game (or a big lesson) add to `.claude/skills/aa-turn/LEARNINGS.md`.
1. Next AI gap: strategic bombing raids (the AI never bombs).
2. On iPad Safari: open the Pages URL → Share → Add to Home Screen. Use the in-app 🔄
   Update button after future deploys.
3. Playtest; gather feedback via the in-app button.
