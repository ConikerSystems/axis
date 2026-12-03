---
name: aa-turn
description: Live Axis & Allies 1942 2nd Edition game-time analysis from Joe's iPad screenshots (A&A 1942 Online vs his brother Robert; Joe plays all Allies). For every turn — his or the enemy's — give purchase, combat, casualty, noncombat and placement recommendations with the unit-by-unit count grid and the odds, under the standard rules. Use whenever Joe sends a game screenshot, says whose turn it is ("UK turn", "Japan's turn"), or asks what to buy, attack, take as a casualty, where to land or place, or whether a position will hold.
---

# Axis & Allies turn analysis (live game)

**Read [LEARNINGS.md](LEARNINGS.md) first**: the routes that decided the first game, turn-order
timing, how Robert plays Germany and Japan, how Joe plays, and the mistakes made so far.

Joe is mid-game and moves when he's ready. **Speed first:** a recommendation within a few tool
calls, then refine. He has already moved without waiting once when the analysis ran long.

## 0. Ground rules

- **Standard 1942 2nd Edition rules only** (`RULES.md`, checked against Joe's rulebook). The
  analyzer forces every house rule off. Never apply Super Bomber/Fighter or closed straits.
- **Never present a guess as a fact.** If a stack or count is hidden or unclear on the screenshot,
  ask Joe with an AskUserQuestion **form** (options he can tap), before building on it.
- **Aircraft counts decide threats — confirm them.** On the iPad map, artillery and AA icons can
  look like planes at a glance. The first US round-5 Moscow check counted 8 Japanese fighters in
  range; Joe corrected it to 1 fighter + 1 bomber. (Lesson: "Germany holds Gibraltar" was a guess, and it was Iceland.)
- **A carrier bought this turn can take fighters** (Joe, 2026-12-01): in noncombat, existing
  fighters may land in a sea zone next to a factory where the new carrier will be placed, and a
  newly bought fighter may be placed on a new or existing carrier there. Count those fighters in
  the defense. Carrier capacity is 2.
- **Ship cover decides Atlantic convoys.** Germany's fighters staged in France reach sz8, sz9 and
  sz13 and can get home; Robert adds 1-2 fighters when he sees a target. Check the escort against
  3-5 German fighters before sending transports, and don't buy transports the convoy can't protect.
- **Joe's iPad board is the reference map.** Where it differs from the TripleA-derived map data,
  fix `tools/convert-triplea.js` (`BOARD_FIXES_REMOVE`) and `static/js/map-data.js` together, and
  add a test. Known: sea zone 5 does NOT touch Norway (only Finland, Karelia, Baltic States, plus
  Germany, NW Europe, Sweden, sz6).
- **Check every coast a sea zone touches before saying a transport can't load.** US round 8:
  I said a transport in sz65 couldn't pick up the Western US infantry. It can: they walk to
  Western Canada, which touches sz65, as does Alaska. Read `MAP_DATA.spaces[sz].conn` and don't
  go from memory.
- **Liberation returns land to its original owner.** Karelia, Archangel etc. taken back from
  Germany by the UK go to Russia: Russia collects the IPC and gets the factory, not the UK.
- **Fighter range counts every friendly landing spot, including small islands.** German fighters
  reach sz3 by landing in Iceland (German-held). Check Iceland, Wake, Iwo Jima-type islands before
  calling a sea zone safe for a lone transport.
- **Fighters on a carrier count in that sea zone.** The first UK-turn plan said "85%" because the
  4 German fighters on the sz5 carriers were missed; the real figure without planes was 0.3%.
- Game data stays local in `games/vs-brother/` (gitignored). Never commit it.

## 1. Update the position (fast)

Reuse the newest position file in `games/vs-brother/` (`ls -t games/vs-brother/r*.json | head`)
and change **only what the screenshots show changed**: losses, moves, purchases placed, captures
(`control` holds only territories whose owner differs from the printed start), banks, `toMove`,
`phase`, `round`. Save as `r<round>-<power>[-note].json`. Format: header of
`tools/analyzer/position.js`.

Battle screens are exact: read each row (value 1 to 4, attacker left, defender right, `xN`
counts, the fuel stack `1/4` / `2/4` on fighters) and use those numbers over the map.

**Reading the board yourself — iPhone Mirroring** (tested 2026-12-02): Joe runs the game on his
iPhone and mirrors it to the Mac (app `com.apple.ScreenContinuity`). `app_screenshot` +
`app_zoom` read stacks clearly; `app_drag` pans the map (it has momentum: drag ~100-200 px);
the ☰ menu (top right) opens War Diary / War Report. Needs: Mac unlocked, the Claude window NOT
in full screen (a full-screen Space refuses every click and drag), and the iPhone locked
("iPhone in Use" otherwise). Scrolling inside the War Report did not work. "Follow Player"
snaps the camera to the moving power. **Never end a phase, buy, move or commit anything** —
read only (Joe's rule). Joe's iPad screenshots are still sharper for small counts.

## 2. Run the numbers

```bash
node tools/analyze.js games/vs-brother/<pos>.json                                  # whole board: threats + attacks
node tools/analyze.js games/vs-brother/<pos>.json --battle games/vs-brother/b-<x>.json --trials 10000
```

Battle file: `{"battles":[{"attacker":"uk","target":"sz5","from":{"sz8":{"cruiser":3},"united_kingdom":{"fighter":3}},"amphib":{"sz8":{"inf":3,"tank":2}},"bombard":{"sz8":{"cruiser":3}},"add_defenders":{"inf":2}}]}`.
Put several options in one file and compare them in one run. For a mid-battle question (after
round 1), write a small position with only the survivors and simulate the rest.

**Every battle shown to Joe gets the grid** (the analyzer prints it):

| Side | Unit | # | Value | # × value | Hits to kill |
|---|---|--:|--:|--:|--:|

plus totals: **Strength X vs Y** (sum of attack values vs sum of defense values), X/6 vs Y/6
expected hits per round, hit points each side, then **win %**, expected IPC lost each side, and
the casualty order. Joe asked for this for every attack AND every defensive position
("fighter attacks at 3, defends at 4 — so it is 3 vs 4").

If the iPad's own label ("UNLIKELY", "LIKELY") disagrees with the simulation, say so plainly
and trust the simulation once the unit counts match the battle screen. The sz5 attack the iPad
called UNLIKELY was 75% and won.

## 3. Answer in this order (Joe's turn)

1. **The move, one line**, with the odds.
2. **Purchase.** Options with costs and what each buys toward the plan; check the placement
   limit (factory IPC value − damage) and the sea zones listed under "Factories" in the
   analyzer output — **ships go only there** (a UK destroyer cannot go to sz9). Consider the
   whole board, including a new factory (15 IPC, territory held since the start of the turn,
   income ≥ 1, usable from next turn, places up to its IPC value). The analyzer lists the
   candidates. Say why one is or isn't worth it (e.g. UK in South Africa: 2 units a turn, far
   from the fight).
   **Think at least two turns ahead** (Joe, 2026-12-02): for every option, work out the turn
   its units can actually fight. New units are placed at end of turn in the factory zone, so
   measure the distance from there (BFS on `map-data.js`). Then simulate that battle against
   Robert's likely builds for every enemy turn before it: low, usual (what he bought last turn,
   e.g. Japan +1 carrier +2 fighters) and all-in. Prefer units that keep options open.
   Lessons from US round 8:
   - A transport and 2 infantry left the Pacific short when Japan grew its navy.
   - Subs placed in sz56 cannot hit sz60 next turn, because it is 3 moves away. Bombers from
     Western US can, then land on Iwo Jima at exactly 6 moves.
3. **Combat**, each attack with its grid and odds, plus the counterattack it invites.
4. **Casualties.** Default order: cheapest attack value first (carrier 1, then destroyer 2,
   then cruiser/fighter 3, bomber 4), with these exceptions:
   - a plane that **cannot reach a landing spot** (fuel 1/4 with no carrier) dies anyway: take
     it first;
   - keep **one destroyer** while enemy subs live, or your planes can't hit them;
   - sub hits go only on ships; a battleship's first hit is free;
   - enemy transports sink only when no enemy combat unit is left (killing carriers does not
     sink them);
   - a cruiser that fought a sea battle cannot also bombard, and ships that fought cannot move
     in noncombat.
5. **Noncombat and landing.** Every plane needs a legal landing (no territory captured this
   turn; carriers hold 2). Then the **defensive grid for each exposed stack** against everything
   that can reach it before Joe's next turn, with "add N infantry to hold".
   Move transports under the fleet's cover when they can reach it.
6. **Placement**: exactly where each purchased unit goes and why.

## 4. Enemy's turn (Robert: Germany or Japan)

Joe sends the board before or during Robert's turn. Show what Robert can hit, with the grid and
odds for each threat Joe cares about (capitals: Moscow, London, Washington, plus Honolulu, San
Francisco, Paris), and his most likely purchase and attacks. Then say what Joe should prepare
on his next power's turn. Order of play: Soviet Union → Germany → UK → Japan → US.

## 5. Strategy anchor

**Joe and Robert play for capitals, not victory-city counts** (Joe, 2026-12-01: "we are playing
for total capital wins, not wins at 9"). The game ends when capitals fall: Washington, London,
Moscow for the Allies; Berlin and Tokyo for the Axis. A victory city like Honolulu or Manila is
worth its income and position only — never treat "Axis at 8/13" as a threat in itself (the first
US round-5 plan did, and recommended a Pacific buy that the real rule does not justify).

Kill Germany first: Berlin is the target. Moscow is the capital most at risk (Japan's land stacks
and fighters border it): every Allied turn checks Moscow's defense, counting what Russia can
build, the Vologda fighters, and the UK fighters on the sz5 carrier (3 moves to Moscow; London's
fighters are 5 and cannot).

## 6. Keep it improving

When Joe corrects a rule or a read, fix it here (and in the analyzer if it's a rule), then
commit the skill and tool change. Game files stay local.

After each game (or when Joe asks to "learn from it"), go back through his messages and
screenshots and add to `LEARNINGS.md`: new routes and distances (checked in `map-data.js`),
timing lessons, what Robert did and how it turned out, Joe's preferences, and any mistake made.
