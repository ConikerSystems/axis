---
name: aa-turn
description: Live Axis & Allies 1942 2nd Edition game-time analysis from Joe's iPad screenshots (A&A 1942 Online, usually vs his brother Robert). Joe may have several games going at once and picks Axis or Allies per game. For every turn — his or the enemy's — give purchase, combat, casualty, noncombat and placement recommendations with the unit-by-unit count grid and the odds, under the standard rules. Use whenever Joe sends a game screenshot, says whose turn it is ("UK turn", "Japan's turn"), or asks what to buy, attack, take as a casualty, where to land or place, or whether a position will hold.
---

# Axis & Allies turn analysis (live game)

**Which game, which side.** Joe can run several games at once, Axis in one and Allies in
another. Run `node tools/game.js list` first. Each game folder (`games/<id>/`) has a `game.json`
with Joe's side, his powers, the opponent and the win rule. If more than one game is active and
the screenshot or message does not make it obvious (e.g. "Germany's turn" is Joe's move in an
Axis game and Robert's in an Allies game), ask with a form which game it is. Start a new one with
`node tools/game.js new <id> --side axis|allies --opponent Robert` (it writes a round-1 position
from the standard setup). "Joe's turn" below means a power on his side in THAT game.

**Read [LEARNINGS.md](LEARNINGS.md) first**: the routes that decided the first game, turn-order
timing, how Robert plays Germany and Japan, how Joe plays, and the mistakes made so far.

Joe is mid-game and moves when he's ready. **Speed first:** a recommendation within a few tool
calls, then refine. He has already moved without waiting once when the analysis ran long.

## 0. Ground rules

- **Standard 1942 2nd Edition rules only** (`RULES.md`, checked against Joe's rulebook). The
  analyzer forces every house rule off. Never apply Super Bomber/Fighter or closed straits.
- **Never present a guess as a fact.** If a stack or count is hidden or unclear on the screenshot,
  ask Joe with an AskUserQuestion **form** (options he can tap), before building on it.
- **Colors on Joe's board (iPad, A&A 1942 Online):** territory and unit colors are the owner.
  UK tan/khaki, US olive green, Soviet red/maroon, Germany dark grey units on blue-grey land,
  Japan orange. A green unit on tan land = a US unit in a UK territory (Persia, game 2 J15: UK
  land, 1 US artillery). Read the icon's shape for the type and say the color-owner pair; don't
  take a type from conversation over the icon ("that infantry" was an artillery).
- **Reading a screenshot: tiles, then the check** (Joe, 2026-12-20: "improve your ability to read screenshots").
  1. `node tools/shot.js <screenshot>` cuts it into 12 overlapping tiles at double size. Read EVERY tile and write the
     counts per territory and sea zone, with the owner's colour. `--at x,y,w,h --zoom 3` for one crowded stack
     (image pixels: a 2732x2048 screenshot is shown at x1.366 smaller).
  2. Save the position file, then `node tools/readcheck.js games/<id>/<new>.json`. It compares the read with the last
     board: what changed, stacks to zoom again, and an **ASK list** (a stack that grew for a power that has not moved,
     more units than he could buy, planes at sea with no deck, a fleet standing unchanged after its owner moved, a
     War Report total that disagrees: put `"report": {"germany": 63}` in the file when Joe sends the report).
  3. **Only the ASK list and the stacks that decide this turn's odds go on a form.** Everything else is not asked.
  Then:
  - **Plane type from the silhouette**: fighter = short (US twin-boom "H"); bomber = long straight wings on a long
    fuselage (B-17). Misread at R18: UK 2 bombers in Moscow, US 2 bombers in Manchuria, both called fighters.
  - **No Korea**: the peninsula is Manchuria. **Edge icons** can belong to the neighbour (Kazakh inf at its north
    edge; Karelia's 5 UK inf drawn far north): ask.
  - **One sea zone can be drawn spread out** (sz36 fleet on both sides of Malaya, the carrier's fighters as a
    separate plane icon). Ship letters: B BB, A carrier, C cruiser, D DD, S sub, T transport.
  - Artillery = horizontal barrel on wheels; AA = barrel angled up. Factory damage shows only on the purchase panel.
- **Aircraft counts decide threats — confirm them.** On the iPad map, artillery and AA icons can
  look like planes at a glance. The first US round-5 Moscow check counted 8 Japanese fighters in
  range; Joe corrected it to 1 fighter + 1 bomber. (Lesson: "Germany holds Gibraltar" was a guess, and it was Iceland.)
- **A carrier bought this turn can take fighters** (Joe, 2026-12-01): in noncombat, existing
  fighters may land in a sea zone next to a factory where the new carrier will be placed, and a
  newly bought fighter may be placed on a new or existing carrier there. Count those fighters in
  the defense. Carrier capacity is 2.
- **One warship blocks a sea lane** (Joe, 2026-12-05): an enemy surface warship (a single destroyer is enough) in a sea
  zone stops a fleet and its transports there, so they cannot pass through that turn. A blocker in sz14 keeps a US fleet in
  sz13 from reaching sz15 (Italy, Southern Europe). It usually dies, so count it as a cost. Submarines do not block.
- **Don't send the whole stack into a square the enemy will retake** (Germany R3, Caucasus): attackers cannot move
  afterwards. Win it with infantry, artillery and planes (the planes fly home), and keep the tanks back. All-in Caucasus
  lost 46 IPC to the Soviet counterattack against 13 IPC for infantry only, at the same 100% to take it.
- **Enemy transports are always loadable**: never ask if they carry units. Count 1 inf + 1 other unit per transport from any coast it can reach (Joe, G6 2026-12-06).
- **Ship cover decides Atlantic convoys.** Germany's fighters staged in France reach sz8, sz9 and
  sz13 and can get home; Robert adds 1-2 fighters when he sees a target. Check the escort against
  3-5 German fighters before sending transports, and don't buy transports the convoy can't protect.
- **Joe's iPad board is the reference map.** Where it differs from the TripleA-derived map data,
  fix `tools/convert-triplea.js` (`BOARD_FIXES_REMOVE`) and `static/js/map-data.js` together, and
  add a test. Known: sea zone 5 does NOT touch Norway (only Finland, Karelia, Baltic States, plus
  Germany, NW Europe, Sweden, sz6).
  Sea zone 35 DOES touch sea zone 37 (Joe, 2026-12-07, confirmed by form): sz37 → sz35 → sz34 is 2 moves; sz36 does
  not touch sz34. (An earlier answer led to removing the 35-37 border; that was wrong and is reverted.)
  When a route decides a move, ask Joe to confirm the sea-zone borders it uses before giving odds.
- **Canals need both sides** (Joe, 2026-12-04; `RULES.md`, `engine.js _canalBlocked`): ships pass Suez
  (sz17 <-> sz34) only if their side held **Egypt AND Trans-Jordan** at the start of the turn; Panama
  (sz18 <-> sz19) needs Central America. One side taken closes it to the other side. Check this before
  calling a fleet a Suez threat or planning a block.
- **Check every coast a sea zone touches before saying a transport can't load.** US round 8:
  I said a transport in sz65 couldn't pick up the Western US infantry. It can: they walk to
  Western Canada, which touches sz65, as does Alaska. Read `MAP_DATA.spaces[sz].conn` and don't
  go from memory.
- **Liberation returns land to its original owner.** Karelia, Archangel etc. taken back from
  Germany by the UK go to Russia: Russia collects the IPC and gets the factory, not the UK.
- **Never say "nothing can reach X" from memory. Run `--exposed` on the end-of-turn board.**
  Game 2, J1: I said nothing could reach sz62, and Japan's 2 transports there, left alone,
  were sunk by the **US fighter in Szechwan** (Szechwan → sz62 is 3 moves; it lands in
  **Soviet Buryatia**, an allied landing spot). Before ANY noncombat or placement
  recommendation, write the board as it will stand after Joe's moves and placement
  (`r<round>-<power>-end.json`) and run
  `node tools/analyze.js games/<id>/<file> --exposed`. It lists every stack of Joe's that any
  enemy can hit before his next turn, sea zones first, with no cutoff. Every line goes to Joe:
  move it, guard it, or say plainly that it is a risk he is taking. Lone transports, carriers
  with fighters, and stacks next to China, India and Soviet land come first. Allied planes
  land on ANY ally's territory (US fighters on Soviet or UK land), so their range is wider
  than the owner's own land suggests.
- **Fighter range counts every friendly landing spot, including small islands.** German fighters
  reach sz3 by landing in Iceland (German-held). Check Iceland, Wake, Iwo Jima-type islands before
  calling a sea zone safe for a lone transport.
- **A plane is a threat only if it can attack AND land.** Count out + back (bomber 6, fighter 4)
  to a friendly landing spot within the moves left after the target. Okinawa is 4 from Manchuria
  with no Allied land within 2, so Manchuria's bombers cannot strafe it and survive (Joe, J14).
- **Carrier landings are per carrier, 2 seats each** (Joe, game 2 J17): a fighter that attacks a sea zone and cannot reach land may land only on a carrier that can END the turn within its remaining range, 2 per carrier. Hitting sz36, only the sz62 carrier qualifies, so 2 Manchuria fighters (not 5). Taking FIC and Malaya removes the land spots and cuts the US strike from 10 fighters to 4. `reach.js` counts this per carrier since 2026-12-10.
- **Fighters on a carrier count in that sea zone.** The first UK-turn plan said "85%" because the
  4 German fighters on the sz5 carriers were missed; the real figure without planes was 0.3%.
- Game data stays local in `games/<id>/` (gitignored). Never commit it.

## 1. Update the position (fast)

Reuse the newest position file in the game's folder (`node tools/game.js show <id>` names it)
and change **only what the screenshots show changed**: losses, moves, purchases placed, captures
(`control` holds only territories whose owner differs from the printed start), banks, `toMove`,
`phase`, `round`. Save as `r<round>-<power>[-note].json` in that folder. `"side"` can be left out: the
analyzer takes it from `game.json` (and warns if a file says otherwise). Format: header of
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

## 1b. The war check — before any move (game 2 was lost for want of it)

Run these on the CURRENT board, every turn, and put the result in the first lines of the answer:

```bash
node tools/trend.js <id> --from <round-5>          # are we winning the WAR: units, income, trade ratio
node tools/siege.js games/<id>/<pos>.json          # Berlin / Tokyo (or the Allied capitals), this enemy turn and the next
node tools/ledger.js <id> score                    # how good our odds and our reads of Robert have been
```

1. **Enemies attack one after another. Quote the in-a-row number, never the single-power one.**
   "UK alone 100%, Soviets alone 100%" was Berlin on G23, and it fell. `--exposed` and
   `siege.js` both print the row. A capital's floor (80%) applies to that number.
2. **ALARM** goes on line one, with the plan for it. **WATCH** means nothing leaves that space this turn.
   These are worst cases (every enemy all-in on one space): say so, but don't soften the plan.
3. **The trade ratio we need is their income / our income.** If they earn 3 to our 1, a 33 / 81
   battle is only break-even for the war. Say which attacks beat the ratio. If the trend shows us falling behind, the
   answer must name the income swing (territory, a factory, a convoy), not just safe holds.
4. **A stack worth 80+ IPC that has neither fought nor been attacked for 2 rounds is a problem.** Name
   its job for the next two turns or move it. 24 tanks sat in Caucasus for six rounds.
5. **Log every prediction** with `ledger.js add` when you give it and `ledger.js result` when the next
   screenshot shows the outcome: battles, and Robert's moves ("UK hits Poland 30%").
6. **Scorecard: what each fight cost** (Joe, 2026-12-28: "reduce my losses and increase the opponent's losses and bake that
   into the strategy"). When a fight's result is known, record it with its front and who attacked, and the land that changed
   hands: `node tools/scorecard.js <id> add 8 uk west them "UK retakes France" 16/6 --land -6`. At the end of each round show
   `scorecard.js <id> show` to Joe: by round, by front, by who attacked. `trend.js` only infers losses from income, so a factory
   or saved money looks like a loss there. Judge a round on BOTH units (they lose per 1 we lose) and land (IPC a turn).
7. **Count the whole trade, not just our attack.** For a territory they will retake, pick the size with the best NET TOTAL from
   `odds.js --then "<their counter>"`, not the highest win %: the smallest force that still wins 95%+. Every extra man
   who survives there is one more they kill. Planes do the work and fly home.
8. Put the War Report's production in the position file as `"income": {"germany": 19, ...}`.
   Save one start-of-round board per round (`r<round>-germany.json` or `r<round>-g.json`), or the trend has holes.
9. **Progress summary at the start of every Germany turn** (Joe, 2026-12-31: "I can evaluate how I'm doing every turn").
   He sends the War Report with the board. Save it in the board file as `"war_report": {"production", "attack", "ipc",
   "territories"}` (each by power), save one board per power's turn, and put what was placed since the previous board in
   `"bought": {"germany": {"inf": 9, "art": 2}}`. Then run `node tools/stats.js <id> --from <round-5>`. Its last lines check
   our count: attack power in the War Report is the sum of every piece's attack value, so a difference means a misread or
   missed piece. Find it before giving odds on that power. Show Joe the Us / Them rows, bought and lost, and the
   production by region: the small lands (Africa, Siberia, Asia) pay for the big ones.

## 1c. Inside the 20: the edges (Joe, 2026-12-29)

Joe: *"the game is played inside the 20 ... The game is on the edges ... it's a game of inches ... the edges is the one points
around Africa in Asia."* The basics are the 80% both players already know. The game is won in the last 20%.

**The 80% is done silently.** Basic defense, IPC won and lost, counterattacks, capitals, legal landings: run them every turn,
show the numbers an attack needs, and speak up only when something is wrong or changes the move. Don't teach it back to him.

**The 20% is the answer.** Every turn, both sides' powers, run:

```bash
node tools/edges.js games/<id>/<pos>.json        # TAKE, LEAK, and who holds the two gates
```

1. **One IPC is worth two.** Taking a 1-IPC land moves the gap by 2 every round it stays ours. An infantry (3 IPC) sent to
   hold one has paid for itself in the gap after two rounds.
2. **Free land first**: empty, nobody can take it back. A tank that drives through two empty lands takes both. Then lands he must
   spend a real unit to retake. Then trades of 1 infantry. Size any fight with `odds.js`.
3. **Plug the leaks** that one infantry or a lone tank could walk into, if the plug costs less than the leak. Don't plug all.
4. **Never pay for an edge from the middle.** No edge takes a unit that drops Caucasus, Berlin or Tokyo under Joe's floor.
5. **Know which side we are.** Caucasus and India are the gates. **Axis: take them, then hold them. Allies: hold them, and
   take them back at once if lost.** Axis takes Africa and Asia's small lands to close the income gap. Allies deny them: one
   infantry in each empty land costs the Axis a turn and a unit.
6. **Before calling a unit idle, ask what it insures** (Joe, 2026-12-30). A unit standing near another may be there to hit back at
   whoever takes the first. Say what the cover is worth (his loss with it and without it) and whether the move still needs it.
   A small enemy stack beside a gate may be bait: show what taking it does to the gate's hold.
7. **End with the edge line:** income before and after, us and him, e.g. "edges this turn: us +4, him -4".

The tool shows reach, not odds, and trusts the board file: confirm "empty" lands that are off the screenshots.

## 2. Run the numbers

```bash
node tools/analyze.js games/<id>/<pos>.json                                  # whole board: threats + attacks
node tools/analyze.js games/<id>/<pos>.json --battle games/<id>/b-<x>.json --trials 10000
```

Battle file: `{"battles":[{"attacker":"uk","target":"sz5","from":{"sz8":{"cruiser":3},"united_kingdom":{"fighter":3}},"amphib":{"sz8":{"inf":3,"tank":2}},"bombard":{"sz8":{"cruiser":3}},"add_defenders":{"inf":2}}]}`.
Put several options in one file and compare them in one run. For a mid-battle question (after
round 1), write a small position with only the survivors and simulate the rest.

**`tools/odds.js` is the answer format for every battle** (Joe, 2026-12-20: "the odds needs to be a command that shows
probability of win loss, and ipc win loss with a variance. be statistical and simple. hide the complexity"). It runs in
under a second, needs no file, and prints one row per option:

```bash
node tools/odds.js "6 inf 2 art 4 tank 3 ftr" "5 inf 1 art 1 aa 2 ftr" --ipc 4              # attack
node tools/odds.js "3 inf 3 tank / 3 inf 3 tank 2 ftr" "4 inf 1 ftr"                          # options side by side
node tools/odds.js "2 sub 2 ftr" "1 bb 1 trn" --sea                                          # sea
node tools/odds.js "1 inf 1 tank 1 ftr" "3 inf" --land "1 inf 1 art" --bombard "1 bb"        # from transports
node tools/odds.js "8 inf 2 art 4 ftr" "2 inf 1 art" --stay "12 tank 4 ftr" --then "27 inf 4 art 3 ftr"   # + the counter
node tools/odds.js "10 inf 8 tank 5 ftr" "14 inf 4 art 3 ftr 2 aa" --follow "4 tank 4 ftr" --reinforce "2 ftr"  # Germany, then Japan
node tools/odds.js "10 inf 3 art 5 ftr" "12 inf 2 tank 4 ftr" --defend --then "4 inf 4 ftr"   # we defend, enemies in a row
node tools/odds.js "6 inf 4 tank 3 ftr" --pos games/<id>/<pos>.json --at caucasus --as germany   # other side from the board
```

| WIN | IPC lost: us | them | NET (10–90%) | We usually keep |
|--:|--:|--:|--:|---|
| **87%** | 23 ±12 | 44 ±1 | **+25** (+12 to +36) | 2 art 4 tank 3 ftr |

- **Show that table and nothing else for a battle**: no unit grid, no hits per round, no outcome lists. `--grid` adds
  the unit values only when Joe asks for the arithmetic.
- **When a move is made, by Joe or by Robert, post its row at once**, then one line on what it changes. Robert's attack on
  us: `--defend` (HOLD, what we lose, what he loses).
- Every attack on land we mean to keep gets `--then` with each enemy power that moves before our next turn, in order,
  and `--stay` for what we move in. Read NET total, not the first NET.
- `--ipc` is the territory's value. ± is one standard deviation; the range holds 8 battles in 10.
- Counts come from the confirmed board. `battle.js` (2c) still finds the enemy's max counter from the board by itself;
  use it when the counter's size is the question, and `odds.js` for everything else.

If the iPad's own label ("UNLIKELY", "LIKELY") disagrees with the simulation, say so plainly
and trust the simulation once the unit counts match the battle screen. The sz5 attack the iPad
called UNLIKELY was 75% and won.

## 2b. Look 3-4 rounds ahead (once a round)

Joe (2026-12-08): *"run these simulations at least 3 turns ahead, maybe 4, estimating what each
would buy based off their national production ... put ourselves in maximum flexibility and
protection at the areas like Berlin and Caucasus."* Each game keeps `games/<id>/forecast.json`:
stacks, incomes and banks (from the War Report), each power's buy profile, Joe's planned moves
and captures, and the threats with Joe's floors. Format: header of `tools/analyzer/forecast.js`.

```bash
node tools/forecast.js games/<id>/forecast.json --trials 1500
```

It prints the income for every power after every turn and, for each key position, WE HOLD
under low / usual / max enemy buys, flagging anything under its floor. Stacks only grow (a fight
that happens isn't subtracted), so each row reads "if this were the first battle"; `carry` caps a
sea landing at what its transports hold.

**Once a round** (when Joe sends the War Report, which he will do every round): update incomes,
banks and any stack that changed, then hand the search to the `aa-forecast` subagent (it tries
alternative buys and moves for Joe's side and reports the plan that keeps the most floors).
Put its result into the turn answer: which front the money goes to, and what it costs later.

## 2a. Strategy search: ideas and idle units (Joe, 2026-12-30)

Joe: *"come up with potential strategies like this and be able to optimize assets to create higher economic benefit and or
better IPC grabs."* **Run it at the start of every turn of Joe's, on the confirmed board:**

```bash
node tools/strategy.js games/<id>/<pos>.json --rounds 4 --ideas 5     # --keep "alaska" · --free "sz64"
```

It tries every spare stack and transport over the next rounds and prints the best combined plan (odds, IPC, income added),
other ideas, and **units with no job**. Joe's priorities live in `games/<id>/strategy.json` (weights, planes reserved);
update it when he changes them. It prices land and IPC only, so check by hand what it cannot see: enemy stacks moving,
planes needed on defense in Berlin and Caucasus, traps (let him walk in, then hit him), and one campaign feeding another.
Give Joe the plan after that check, never the raw output.

## 2c. Battle cards — the format for every combat option (Joe, 2026-12-08)

`node tools/battle.js games/<id>/<pos>.json cards.json` gives one row per option: **WIN %, IPC
lost us / them (bad case 1 in 4), counter HOLD %, counter IPC us / them (bad case), other stacks
(e.g. the transport left in sz46) HOLD %, and NET IPC with the 10%-90% spread.** The counter is
the max of every enemy power moving before our next turn, from the board (transports that sail,
load at another coast and sail on are counted: the UK shuttle sz5 -> sz6 -> sz5). The position
file must be the CURRENT board: update it from the screenshots first, every turn.

Answer Joe with **2-3 options as that table**, then one line each on what we keep and what
counters. **No narration of how pieces move between zones**: Joe knows the board; give the
numbers. Joe's words: "I need a simple set of metrics: probability of winning with IPC losses on
both parties, and then probability of holding with IPC losses."

## 2d. The counter-strike list: what can we destroy after his attack (Joe, 2026-12-26)

Joe: *"if he attacks Manchuria and lands above Manchuria with his plane, I can take out his plane with my transport and
landmen. So incorporate that as an option where I can inflict the maximum IPC losses to the opponent."*

- **On an enemy turn**, for each attack he is likely to make: where do his planes LAND (fighter 4, bomber 6, less the
  moves used), what stands guard there, and what of ours reaches it next turn (land, transports, planes, bombard)? Give
  that strike as an `odds.js` row beside the threat. An attack that looks cheap for him may cost him the plane.
- **On Joe's turn**, look for lightly guarded value first: planes with 0-2 infantry, lone transports and carriers, tanks
  left in front after an attack. Rank the options by **NET IPC**, not by territory value, and show the top 2-3.
- **Every strike row carries its counterattack** (Joe, 2026-12-26): one `--then` per enemy power that moves before our
  next turn, in turn order. Columns: strike net, WE HOLD after the counter, total IPC lost us / them, **final net**.
  Rank by the final net. Planes fly home (no landing in land taken this turn), so never `--stay` planes there. Count the
  ships and transports left beside the strike too. Say what it delays (transports sent north are not in Burma).
- A strike needs NET above zero AND a trade ratio better than their income / ours (section 1b). A small net gain that
  slips India or a capital's defense is not worth it: say so.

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
   **Artillery check on every offensive buy, both powers** (Joe, 2026-12-27: "do the cost-benefit analysis that all
   the time"). Always run one option with artillery beside the tank and infantry options, at equal IPC, on the real
   battle and at the round each unit can arrive. Buy artillery up to one per infantry in the attacking stack; count the
   infantry that have no artillery yet. Tanks when the 2-space move wins a round; infantry when the stack must defend
   first. Numbers: `LEARNINGS.md`, "Artillery, infantry or tanks".
3. **Combat**, each attack as an `odds.js` row with `--then` for the counterattack it invites.
4. **Casualties.** When Joe DEFENDS, the app follows his defense profile and he cannot choose: before he ends a turn that
   leaves a fleet in reach, run `node tools/profile.js "<their attack>" "<his fleet>"` and tell him any setting to change
   ([DEFENSE_PROFILE.md](DEFENSE_PROFILE.md) has every switch). When he ATTACKS, default order: cheapest attack value first (carrier 1, then destroyer 2,
   then cruiser/fighter 3, bomber 4), with these exceptions:
   - a plane that **cannot reach a landing spot** (fuel 1/4 with no carrier) dies anyway: take
     it first;
   - keep **one destroyer** while enemy subs live, or your planes can't hit them;
   - sub hits go only on ships; a battleship's first hit is free;
   - enemy transports sink only when no enemy combat unit is left (killing carriers does not
     sink them);
   - a cruiser that fought a sea battle cannot also bombard, and ships that fought cannot move
     in noncombat.
5. **Noncombat and landing.** First run `--exposed` on the end-of-turn board (rule in 0),
   and show its table. Every plane needs a legal landing (no territory captured this
   turn; carriers hold 2). Then the **defensive grid for each exposed stack** against everything
   that can reach it before Joe's next turn, with "add N infantry to hold".
   Move transports under the fleet's cover when they can reach it.
6. **Placement**: exactly where each purchased unit goes and why.

## 4. Enemy's turn (the opponent's powers in that game)

**Robert first: read [ROBERT.md](ROBERT.md).** He plays the best defensive answer and attacks only
when it is lopsided and cheap for him. Every enemy turn gets three scenarios (defensive buy, cheap
grabs, all-in) and each threat says what it costs HIM, so Joe sees which attacks Robert will
really make. Add a row to its prediction log each round.

**A hold is not enough** (Joe, game 2, UK R15: "your analysis of holding did not include IPC
losses"). Baltic read "WE HOLD 92.8%", held, and Germany lost 12 infantry, 6 tanks and 1
artillery (76 of 88 IPC). Every defensive line gives, with `defenseVerdict(r)` from `sim.js`:
the verdict (SAFE / COSTLY HOLD / AT RISK / LOST), WE HOLD %, **IPC we lose of the stack's
total and the 1-in-4 bad case**, IPC they lose, and what we most likely keep (tanks!). A hold whose
1-in-4 bad case eats past the infantry into tanks or planes, or that loses as much IPC as the
attacker, is **COSTLY HOLD**: say so and offer how to thin or reinforce it. An infantry screen
that dies while the enemy loses far more is a good trade, not a costly hold. Then the **stress line**: the same attack with a quarter more
of each enemy land and air type (`analyze.js` prints it). The Baltic count was 3 infantry,
1 artillery and 1 fighter short; the real attack was a 35% hold losing 78 IPC.
**Count the attackers from the board, not from memory**: list every enemy stack within reach
(each territory and transport), have Joe confirm the counts on a form, then simulate.

Joe sends the board before or during Robert's turn. Show what Robert can hit, with the grid and
odds for each threat Joe cares about (Joe's capitals and factories first: as Allies Moscow,
London, Washington, Honolulu, San Francisco; as Axis Berlin, Tokyo, Rome, plus forward factories),
and his most likely purchase and attacks. Then say what Joe should prepare
on his next power's turn. Order of play: Soviet Union → Germany → UK → Japan → US.

## 5. Strategy anchor

**Win rule: total conquest** (Joe, 2026-12-02: "all territories have to be conquered, not just the
winning capitals"). Each `game.json` records it (`"win": "total-conquest"`). The game does not end
at 9 or 10 victory cities, and not when one capital falls: a power that loses its capital stops
collecting income and cannot buy, but its units keep fighting until every territory is taken.
So:
- **Capitals are the economic kill**: taking one turns off that power's income for good unless
  it is liberated. Still the top target.
- **The game is long.** Trading units at a loss to grab a city early is worse than it looks;
  income over many rounds wins. Never treat a victory-city count as a threat in itself.
- **Every territory must fall in the end**, so leftover enemy islands, Africa and Siberia matter
  late. Plan transports and forward factories for the mop-up, not only the main front.

**When Joe plays the Allies**: kill Germany first (Berlin), hold Moscow as the fortress, squeeze
Japan's income from the Pacific (island factories, cut the money islands), surround Germany
through Karelia and Normandy rather than a long-shot Berlin attack. Every Allied turn checks
Moscow's defense, counting what Russia can build, the Vologda fighters, and UK fighters on the
sz5 carrier (3 moves to Moscow; London's are 5 and cannot).

**When Joe plays the Axis**: the Axis start poorer (71 vs 97 IPC) but stronger on the board, so
they must win income early before the US arrives.
- **Germany**: knock out the UK's Atlantic fleet and fighters in round 1 if the odds are good,
  build land units for the push on Moscow, and keep enough at home and in France against UK/US
  landings. Hold Karelia and the Baltic coast; take Africa's income when it is cheap.
- **Japan**: destroy the US and UK ships in reach in round 1 (Pearl Harbor sz53, sz35 / sz37 near
  India), then take China, India and the money islands with transports. Build a factory on the
  Asian coast (Manchuria, Kiangsu or French Indochina) so land units reach the front, and drive on
  India and Moscow from the east.
- **Together**: converge on Moscow (Germany from the west, Japan from India/Caucasus/Kazakh)
  while the US is still building up. Moscow falling turns off Russia's income; then London.
- **Defend the capitals**: watch the US+UK shuck into France/Germany and US pressure on Tokyo.
  Every Axis turn checks Berlin's and Tokyo's defense against everything that can reach.
- **The team plan (2026-12-20; numbers and tables in `LEARNINGS.md`, "Axis as one team").** One target for both
  powers: Caucasus, then Moscow.
  - Germany takes Caucasus (G3 if the Moscow stack is game 2's size, G4 against a turtle) with infantry, artillery and
    planes; tanks walk in after. **Japan flies 4+ fighters in the same round** (from FIC, Burma, sz35 or India). Without
    them it does not hold; with them it holds 93-100%.
  - Go when Germany's land units in Caucasus match the Soviet land units that can reach it. Check with `odds.js --defend`.
  - Japan: sz35 on J1, India by J2-J3 (East Indies factory if J3), then 3 tanks a turn from India through Persia, and
    single infantry into Siberia. Fighters based in Caucasus still reach India and back.
  - Moscow: count it every round. At game 2's size (7-11 inf) go at once; a turtle is starved first (Soviet land outside
    Moscow is 16 of 24 income). Germany attacks, then Japan attacks what is left: `odds.js --follow`.
  - Germany buys no ships. G1: sz7 with 2 subs + 2 fighters (99%), bomber to Egypt (92%), tanks first.
  - US: Berlin gets the in-a-row infantry number (Atlantic table) before anything goes east; France is traded, not
    held, past ~27 IPC. Tokyo keeps its infantry; count US transports every US turn (Tokyo table).
  - Pearl on J1 is 87% with the sz44 sub. Decide after UK1: India weak -> skip, India J2; India reinforced -> Pearl, India J3.
  - Targets: Axis ~90 IPC by R4. Line one of every Axis turn: Caucasus date, Moscow count, Berlin and Tokyo numbers, income.
- **The two gates, either side (game 3, 2026-12-28; `LEARNINGS.md`, "Choke points"; `tools/studies/choke-points.js`).** Every turn answer its
  four questions. Axis: threaten Caucasus and India together, take the one the UK reserve leaves, and land Japan's planes in Caucasus the same
  round. Allies: India stays home and buys 3 infantry a turn; AA and infantry in Caucasus, never fighters with thin cover; the Persia and
  Trans-Jordan reserve is kept for retaking Caucasus on the UK's turn; one destroyer in sz36 blocks Japan's transports.
- **As the Allies** (Joe, 2026-12-17): last long and win on production. Details: end of `LEARNINGS.md`.

## 6. Keep it improving

When Joe corrects a rule or a read, fix it here (and in the analyzer if it's a rule), then
commit the skill and tool change. Game files stay local.

After each game (or when Joe asks to "learn from it"), go back through his messages and
screenshots and add to `LEARNINGS.md`: new routes and distances (checked in `map-data.js`),
timing lessons, what Robert did and how it turned out, Joe's preferences, and any mistake made.
