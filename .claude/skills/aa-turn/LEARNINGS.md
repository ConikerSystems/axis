# What the games vs Robert taught

Game 1 (`vs-brother`): Joe = Allies, Robert = Germany + Japan, last saved board round 20, finished: **Joe won as the Allies**.
Game 2 (`robert-axis-2`): Joe = Axis, Robert = Allies, started 2026-12-03; Berlin fell R24 (2026-12-14): **Robert won as the Allies**. So the Allies have won both games. Add its lessons here,
and say which game each lesson came from.
Game 3 (`robert-axis-3`): Joe = Axis, started 2026-12-26, in progress; the Axis held Caucasus and India at the end of G6.

Read this with `SKILL.md` before advising. It holds what one full game of screenshots, questions
and corrections showed: the board, the timing, how Robert plays, how Joe plays, and the mistakes
made here so they are not made again. No game positions are stored here (those stay in
`games/`, gitignored). Add to it after every game.

## 1. The board: routes that decided the game

All checked against `static/js/map-data.js` (BFS on `MAP_DATA.spaces[id].conn`) and Joe's iPad
board. Check the file again before relying on one that is not listed.

**UK to Russia (the shuttle).**
- United Kingdom touches sz6, sz7, sz8 (and Eire). UK ships are placed only there, never sz9.
- sz5 touches sz6, Baltic States, Finland, Germany, Karelia, NW Europe, Sweden. **Not Norway, not sz4.**
- One-turn shuttle: transports in sz5 move to sz6, load in London, return to sz5, unload in
  Karelia. 4 transports = 8 units a turn, so the UK buys up to 8 land units a turn and no more.
- Units bought in London this turn land in Karelia next turn and fight the turn after that.
- Karelia (2, factory) touches sz4, sz5, Archangel, Baltic States, Belorussia, Finland, West Russia.
- Archangel touches sz4, Evenki, Karelia, Russia, Vologda, West Russia: a safe step toward
  Moscow that Ukraine does not reach.
- Distances: London → sz5 is 2; sz5 → Moscow 3; London → Moscow 5 (London's fighters cannot
  reach Moscow in one move, the sz5 carrier's can).

**Germany's reach.**
- Germany → sz5 is 1, Karelia 2, West Russia and Archangel 3.
- German fighters staged in France reach sz8, sz9, sz13 and get home. They reach sz3 by landing
  in Iceland while Germany holds it.
- A German tank reaches Archangel only by blitzing through an **empty** West Russia. One unit in
  West Russia stops it (and that unit is usually lost).

**Southeast Asia and the islands (US, game 1 round 12).**
- sz36 touches Burma, French Indochina, Malaya, sz35, sz37, sz47, sz48, sz61. A fleet in sz36
  covers landings on all three and reaches Kwangtung/Kiangsu/Yunnan (via sz61) next turn.
- East Indies (4) is sz37 only: from sz49 go sz47 → sz37. sz37 and sz47 are 3 moves from sz62, so
  Japanese subs placed at Japan cannot reach them; sz36, sz48 and sz61 they can (2 moves).
- India touches Persia: Japanese tanks reach India from Caucasus only through Persia
  (Caucasus → Kazakh → Afghanistan → India is 3). Whoever holds Persia decides that route.
- Kazakh (2) touches Caucasus, Russia, Novosibirsk, Persia, Sinkiang, Szechwan, Afghanistan.
- Japan without transports cannot retake an island or a coastal territory with no land
  neighbour of its own: one infantry holds it (planes kill it but cannot capture).

**Russia's back country.** Vologda (2), Novosibirsk (1), Evenki, Kazakh (2) are worth taking
with single infantry or a tank when empty. Caucasus (4, factory) touches Russia and West Russia
directly: whoever holds it threatens Moscow every turn.

**The Pacific.**
- Islands touch one sea zone each: Philippines sz48, Borneo sz47, East Indies sz37, New Guinea
  sz49, Iwo Jima sz59. **An amphibious landing comes from that zone only** (Borneo is sz47, not sz48).
- sz48 touches sz36, sz47, sz49, sz50, sz51, sz60, sz61 and Philippines. From sz48: sz61 (Kiangsu,
  Kwangtung) is 1, sz35 (India) 2, sz37 2, sz62 (Manchuria) 2.
- Japan touches sz60 and sz62. Japan → sz47 is 3; Iwo Jima → Japan 3; Philippines → Japan 3.
- sz50 touches sz44, sz48, sz49, sz51, sz52, Caroline Islands. **sz50 -> sz53 (Pearl) is 2** (via sz52 or sz44):
  the sz50 carrier's fighter hits Pearl and flies back to the carrier in sz50 (Joe, game 2 J1). Japan's own
  fighter is 4 from sz53 and can only land if a carrier moves into sz53. Wake is also 2 from sz53.
- Western US bombers reach sz60 and land on Iwo Jima at exactly 6 moves.
- sz65 touches Western Canada and Alaska: a transport there loads Western US infantry that walk
  to Western Canada first.
- India touches sz35, Burma and Persia; India → West Russia is 3.

**Suez (game 2, J1).** sz34 touches sz17 through the canal; a fleet passes only if its side held Egypt and
Trans-Jordan at the start of its turn. Germany taking Egypt before the UK moves closes it, so a Japanese
fleet parked in sz34 to "block Suez" was not needed. Around the Cape instead: sz33 > 28 > 27 > 24 > 23 > 13 > 8
is 6 moves (3 turns) to the UK.

## 2. Timing: turn order decides who gets there first

Order of play: **Soviet Union → Germany → UK → Japan → US.**
- **Arrival vs the enemy's move.** A stack that has to be in Moscow before Germany's attack must
  move the turn before Germany moves. The plan "keep them in Karelia and move next turn" arrived
  one Germany turn too late; moving to Archangel at once was right.
- **The UK moves before Japan.** A territory the UK liberates (India) builds and holds through
  Japan's turn only if the UK places there first. The US moves last, so US gains face Russia's
  and Germany's moves before they can be reinforced again.
- **Liberated land goes back to its original owner.** Karelia, Archangel and the rest taken back
  by the UK pay Russia. A captured factory can be used only by a power that held it at the start
  of its turn.
- **Germany moves between the Soviets and the UK.** "Let the UK attack it" gives Germany a turn
  to stack the territory first. Game 1 R13: West Russia held 4 Japanese units; Soviets now 96%
  for ~2 infantry, UK after a German stack 72% risking the whole UK army.
- **The UK places in India before Japan moves.** India with 6 infantry fell 75% to Japan's
  Caucasus tanks and fighters; 3 more UK infantry placed on the UK turn made it 14%.
- **Count when a bought unit can fight**: placed at end of turn, moves next turn. Subs placed in
  sz56 do not reach sz60 next turn (3 moves).
- **Planes need a landing spot that was friendly at the start of the turn** (not one captured
  this turn). Carriers hold 2.
- **Japan opens Suez for Germany.** Germany needs Egypt and Trans-Jordan both held at the start
  of its turn. If Japan takes Egypt, only the US and the Soviets move before Germany, and the UK,
  which moves after Germany, is the only one with land units near. So the canal is open next turn.
  Fighters that wipe out a stack do not capture it, so a Soviet air strike on Trans-Jordan does
  not close it. Game 2 J3: Egypt (1 UK inf) by the sz35 transport's artillery + the East Indies
  bomber, 95%. The bomber can land only in Trans-Jordan, where Soviet fighters can catch it.
- **A German Mediterranean fleet does not last.** Game 2 R3: the US Atlantic fleet alone hit the
  German sz17 fleet 33%, and 99% after one more turn of US building. Send it through Suez to join
  Japan (Joe: "Germany can focus on land and air").

## 3. How Robert plays

As Germany and Japan (game 1). How he plays the Allies is not known yet.

Patterns seen over this game. Use them for "what will he do", but still show the low / usual /
all-in cases.
- **Japan drives on Moscow from the Caucasus.** He built a factory in Caucasus and attacked
  Moscow from it twice, losing both times (round 10: lost 1 fighter, 2 inf, 2 art, 2 tanks).
  Expect him to keep trying while Caucasus is Japanese.
- **He combines Germany and Japan in one territory.** Germany's Ukraine army moved into Caucasus
  to stand with Japan's. Count both powers' units in every Moscow threat.
- **He throws fighters at fleets.** Germany sent its fighters at the UK fleet in sz5 and lost
  them. Escort transports with carriers + fighters and he pays for it.
- **He snipes lone transports.** Any transport without escort within German or Japanese fighter
  or bomber range is a target. Check range including small islands.
- **He grabs anything left empty** (French West Africa, small territories on Africa's coast).
- **He stacks capitals when threatened.** Tokyo infantry went 6 → 7 → 9 once the US fleet sat
  next to it; Berlin kept about 15 infantry all game. A capital attack that is "59% now" rarely
  improves by waiting unless the attacker's build outgrows his.
- **He keeps his own planes.** Joe's read (2026-12-02): Robert won't trade his fighters for a
  minor territory like Archangel; he needs them defending at 4. Expect plane attacks only where
  the prize is big or the losses small.

- **After a fleet trade he bought submarines** (game 1 R12: 5 subs, no surface ships). Count
  them against every transport within 2 sea moves of Japan; destroyers are the answer.
- **He leaves the rear empty.** Japan's Southeast Asia, East Indies and China had no units at
  R12 while the army sat in Caucasus. List every empty enemy territory each Allied turn.
- **He shares territories between his powers.** Japanese infantry and artillery sat in
  German-owned West Russia; Japan's lone tank took Egypt.
- **As the Allies:** see [ROBERT.md](ROBERT.md) — the full profile from game 2 (defensive
  turtle, cheap grabs, skips expensive attacks) and how to forecast and beat him.

## 4. How Joe plays (match the advice to it)

- **Total conquest** (every territory, not just capitals), so he plays a long game. As Allies:
  hold Moscow as a fortress, let Russia build, cut Japan's IPC
  from the Pacific, surround Germany (Normandy and Karelia) instead of a long-shot Berlin attack.
- **Forward factories.** Built US industrial complexes on the Philippines and Borneo to place
  units near Japan. Check where those units can be next turn.
- **Cheap grabs.** A tank or single infantry takes an empty territory for the IPC and comes back.
  Look for these every Allied turn and list them.
- **Blocker logic.** He thinks about which empty territory lets an enemy tank through, and
  whether one unit there is worth losing.
- **Protect transports.** He asks about destroyers and fighters to cover transports before
  buying more bombers. Answer with the escort's odds against the planes in range.
- **He wants the numbers.** Every battle: the unit grid, "Strength X vs Y", win %, expected
  losses, and the counterattack. Read-aloud prose, short. Think two turns ahead.
- **He will not spend a tank on a minor grab** that the enemy retakes next turn: use infantry
  for grabs, keep tanks and artillery where they survive (game 1 R13, Kazakh).
- **He asks "why not X instead?"** Answer with the two options side by side: odds, losses,
  and what the enemy can do in between (turn order).
- **He likes submarines.** When subs are the wrong tool (no enemy surface fleet, transports to
  protect), say why and offer destroyers at the same cost.
- **The app's Defense Profile sets his defending casualties in advance** (Settings > Defense Profile, land and
  sea tabs, one profile per side unless he makes another). Recommended and simulated 2026-12-04 (game 2):
  land AA first with "destroy 2nd last" OFF (+5 points held in a close battle; AA is fodder after its one shot),
  bomber before tank (+2; bomber first +2 more but loses a bomber in every battle); sea sub first with
  "submerge with fleet" OFF (the sub is the cheapest hit-taker), destroyer kept when enemy subs are present,
  carrier before fighters (24.9% vs 21.7% held), battleship free hit first. Bombers never defend at sea.
- **He corrects reads fast.** When his count differs from the screenshot read, his count wins.

## 5. Mistakes made in this game (do not repeat)

| Mistake | What to do instead |
|---|---|
| Read a Japanese sub in sz44 that was 1 infantry on the Solomons | Ask with a form when an icon is small or stacked |
| Put Finland's tank in Karelia and Karelia's units in Finland | Repeat the per-territory read back to Joe before the plan |
| Counted London as 6 inf + 1 art; it was 6 inf | Same: confirm counts that change the buy |
| "Stay in Karelia, move next turn" arrived after Germany's attack | Check each move against the turn order (section 2) |
| Amphib to Borneo from sz48 | The island's one sea zone only (section 1) |
| Plan assumed the Japanese bomber could not reach sz49 | Find every enemy bomber and its range before calling a zone safe |
| Proposed a 59% Tokyo attack that risked every US plane | A capital attack is worth it near 90%+, or when losing the planes still leaves the Pacific won |
| Splitting a stack where air can hit both halves | One stack the air cannot crack beats two it can |
| Counted 8 Japanese fighters near Moscow; it was 1 fighter + 1 bomber | Artillery and AA icons look like planes: confirm aircraft counts |
| Missed the UK's 4 inf + 1 art in Archangel and planned without them | Read every territory touching the capital and list them back before the plan |
| Carried two big Pacific fleets forward in the position file after they were gone | Rebuild every fleet from the newest screenshot; never copy sea zones forward unread |
| Sent a tank on a grab the enemy would retake | Grab with infantry; check who can retake it and with what |
| Let one UK transport land 2 tanks in France (game 2, G1) | A transport carries 1 tank/artillery + 1 infantry, or 2 infantry: count the best legal load |
| Said "nothing can reach sz62"; the US fighter in Szechwan sank Japan's 2 lone transports there (game 2, J1 → US1). It went Szechwan → sz62 in 3 and landed in Soviet Buryatia. 14 IPC lost, including the transport bought that turn | Run `analyze.js <end-of-turn>.json --exposed` before every noncombat plan and show every line. The China fighter and the UK India fighters reach the whole Asian coast, and allied land (Soviet, UK) is a landing spot for each other's planes |
| Placed the UK Africa fleet in sz34; Joe: sz33 (game 2, J1) | Find the printed zone numbers on both sides of a fleet and the boundary lines between them; ask with a form when a fleet sits near a border |
| Called Kazakh Japanese and planned an attack on it (game 1 UK R13); Joe: it is Russian | Check owner by the territory colour AND the last position; ask before planning an attack on a territory whose owner changed |
| Landed the Philippines bomber in Manchuria after Buryatia; Joe landed it in Japan (Phil > sz48 > sz60 > sz63 > Buryatia = 4, then sz62 > Japan = 2, exactly 6) | BFS every friendly landing spot within the plane's remaining moves and pick the safest one, not just the nearest |
| Said Baltic "WE HOLD 92.8%" (game 2, UK R15) with the IPC loss (44 of 88) buried and the UK stack counted short by hand: the real attack was 10 inf, 2 art, 4 tanks, 5 fighters, 1 bomber. Germany held with 2 tanks left, losing 76 IPC (12 inf, 6 tanks, 1 art) | Lead every defence with the verdict and the IPC we lose of the stack (average and 1 in 4), plus what we keep; run the "quarter more attackers" stress line; count every enemy stack in reach from the board and confirm with Joe. A tank stack on the coast next to London + Karelia needs the stress line above 80% too |
| Baltic G15 plan (game 2): moved the 3 France tanks into the Baltic on a "92.8% hold" read that counted the UK counter by hand and missed units (real: 10 inf, 2 art, 4 tanks, 5 fighters, 1 bomber). Germany kept 2 of 8 tanks | Every attack is a battle card (tools/battle.js) on a CURRENT position file: the counter is the board's max threat per enemy power, transports loading at a second coast included. Joe's mission was to keep the tanks: show what the tanks face in the counter before moving them |
| Placed a transport in sz35 that was in sz36 (it loads straight from Burma there) | Read which side of the zone line a transport sits on; ask with a form when it is next to a coast |
| Said Manchuria's 3 US bombers could strafe 2 Japanese fighters on Okinawa and "fly home" (game 2, J14). Okinawa is 4 out and has no Allied land within 2, so they cannot land: Okinawa is as safe as the Caroline Islands | A strike needs out + back within range (bomber 6, fighter 4) to a real landing spot. BFS the landing spots within the moves LEFT after the target; outbound distance alone is not a threat. Small islands with no Allied land within 2 are safe bases from Manchuria |

## robert-axis-2 G6 (2026-12-06)
- **Never ask whether an enemy transport is loaded** (Joe: "You should know that rule"). It can load any land unit on an adjacent coast during its move. Count the worst case: each transport = 1 inf + 1 other unit from the territories it can reach. UK 4 tp in sz8 + the UK stack = 8 units into France, NW Europe, Germany or Karelia (sz8 -> sz6 -> sz5).
- **Allied powers never attack together.** German ships cannot bombard and German planes cannot join a Japanese attack on India; the German fleet only helps Japan by sharing a sea zone on defense or as bait. Check that before routing it through Suez "to help Japan".
- A big stack next to Moscow (West Russia) is a gift when the Soviets have 6+ fighters: Soviet R7 killed it 100% at 20 vs 55 IPC. Pressure Moscow only when the stack can survive the counter.

## robert-axis-2, round 7 (2026-12-06)
- **Threatening a capital pulls distant fighters home.** Fighters that attack a square must land within their remaining move, so Soviet India fighters that counter West Russia land in Russia/Caucasus, not India. Use a Moscow threat to strip India before Japan attacks it.
- **Fighters never sit alone.** 6 fighters alone in Ukraine: Soviets took it 84% (1 inf + 8 ftrs); with 4 tanks added 1.6%.
- **Clear the flank stack before advancing.** Leaving 15 Allied units in Finland meant any Karelia advance lost Karelia 100%.
- **Allies attack separately:** a UK landing that bleeds Berlin is followed by a US one against the leftovers — sim them in sequence, not combined (combined 15.7% vs sequential 0% at Berlin 13i 1a 7t).
- **Carriers as fodder:** in a carrier-vs-carrier strike, bring every carrier and lose fighters before carriers so survivors keep a deck (sz57 strike: 84.7% win, survivors sunk 23.6% vs 41.9%).
- Read checks: Finland's hidden US artillery (2) under overlapping icons changed odds 99%→93%; zoom on stacked icons before trusting a count.

- **Check the return trip before calling a stack exposed to planes** (robert-axis-2 G12): Moscow's fighters reach Poland in 3, but the nearest Soviet landing (West Russia) is 2 more, so they cannot attack Poland at all. Count out + back to a friendly territory held at the start of the turn.

## robert-axis-2, rounds 12-13 (2026-12-07)
- **Map: sz35 touches sz37** (sz37 → sz34 is 2 moves). A form answer earlier led me to remove that border, which was wrong. Before changing the map, ask Joe for the route in moves ("37 → 34 in how many, through which zone?"), not a yes/no about one border.
- **No suicide planes.** A fighter may only attack if it has a landing spot within its remaining move. You can't count on your own losses freeing carrier space. A newly bought carrier is placed in the factory's sea zone (India → sz35), not where the battle is. Ways to add planes to a strike: carriers that move into the battle zone (2 each), plus a friendly territory in reach (the sz34 fighters hit sz37 and land in India: 2 + 2). Tokyo → sz37 is exactly 4 moves, so the Tokyo fighters need those carriers to survive: take carrier hits late, or count the stranded ones.
- **The 10 US subs decide a strike on the US fleet.** sz37 strike, fleet + 6 F: 100% without the subs, 11% with them; with 11 F: 77%.
- **Bombers move the map.** The Anhwei bombers reached Egypt (land in Libya) and zone 34/35 (land in Sudan). Find every enemy bomber and its landing spot before sizing a landing or a fleet stand. They ended in Western Canada, out of range.
- **Defending an island you can't hold just feeds the enemy.** East Indies with 4 inf vs 2 inf + 2 BB + 5 carrier F: 0%.
- **Joe's Axis style (round 13):**
  - Buy only infantry at forward factories (Caucasus); fighters go to Berlin.
  - Grab empty or 1-unit territories with 1 cheap unit + returning fighters, for IPC.
  - Pull France's infantry home to defend at 2. Let the Allies take France with a small force and retake it next turn: trade cheap units, win the IPC count.
- **Side attacks that kill units next to your stack are nearly free.** Taking West Russia and Ukraine (1 Soviet inf each) with 1 inf + 2 returning F cost Caucasus only ~2 points (84→82%), because those 2 Soviet infantry would have joined the R14 attack. Kazakh's US inf wouldn't have, and taking it cost 7 points.
- **Check the counter on the captured square, not just the capture.** Baltic taken with 8 tanks held 0% vs the UK counter (Karelia walk-in + 8 by sea + 5 F): it would lose 51 IPC of tanks. Use infantry for squares you'll lose.

- **Grab with the neighbours, not the fortress** (robert-axis-2 G13): the plan drained Caucasus
  infantry for three 1-unit grabs and Caucasus fell to 75%. Poland touches Ukraine and
  Trans-Jordan touches Persia, so Poland's infantry and a Trans-Jordan tank (or one fewer Caucasus
  inf) take them with the returning Caucasus fighters, and Caucasus stays at 82-87%. Before
  spending a fortress unit on a grab, list every friendly stack next to the target. Joe sets the
  hold floors himself (here Caucasus 80%, Berlin 90%) and wants IPC lost on both sides per attack.
- **East Indies feeds the mainland by one-hop shuttle** (robert-axis-2 J14): the East Indies factory
  places only into sz37, but sz37 is 1 move from sz35 (India) and sz36 (Burma / French Indo-China),
  so a transport there lands 2 EI units on the mainland the turn after they are built. A transport
  based in sz36 can do sz36→sz37 (load)→sz36 (unload) every turn. The transport ends the turn where
  it unloaded, so it needs escort there: sz36 is 3 from Manchuria bombers and 2 from sz62. Joe wants
  this kept as long-term support for India and Burma; the India factory (3/turn) is the first feed.

- **A fleet can be gutted at "0% lost"** (game 2, J19): 10 US carrier fighters hit sz35 from sz62 (3 moves) and landed on
  carriers moved to sz36. With no destroyer they cannot hit the subs, so the zone read 0% lost and `--exposed` dropped the
  line, while we would have lost 91 IPC to 55. `--exposed` now also lists any stack losing 10+ IPC.

## Game 2 postmortem: how the Axis lost Berlin (rounds 1-24, written 2026-12-14)

**We won most battles and lost the war on income.** Unit value, ours vs theirs: R4 even (605 / 593),
R16 678 / 733, R20 824 / 1241, R23 613 / 1141. The Allies out-earned us all game (about 110 to 58 at
R16, 132 to 36 at R23).

1. **The income gap was never closed.** R1-R8 was the only window, with units level. From then on each
   round of "stay safe" made them relatively stronger. Joe said it at G16: *"He will keep stacking and win
   economically over time"*, and *"holding and fortifying is not working"*. He was right and the advice kept fortifying.
2. **The Caucasus fortress.** 24 tanks and ~19 infantry (200+ IPC) stood R12-R17, were never attacked, and
   left on G18 without a fight. Soviet units went from ~130 to ~390 IPC around them.
3. **Then the army was scattered** (Persia, India, Egypt, Sudan, Yunnan), 2-4 moves from Berlin, while
   London, Poland and Ukraine filled up next to it.
4. **R20-R23 trades were "good" and still lost.** They lost about 1.3 IPC per 1 of ours. With their income we
   needed 2.2 (R20) rising to 3.8 (R23). France on G22 (32 / 66) also cost Berlin 3 fighters and
   about 20 points of hold.
5. **The warning came too late.** Berlin's worst case went 95% (G22) → 73-75% (after France) → 5% (G23).
   Only next-door units were counted. Looking two enemy turns out, the new `siege.js` gives ALARM for Berlin
   on R16, R19, R20, R22 and R23, with Berlin 12-30 infantry short on top of a full buy.

**How good were the odds?** 15 battles scored: 13 went the way we said. At 95-100% we were right 9 of 11; the two misses
were both on G15 (Poland 98.9%, West Russia 97.3%) and the notes don't say whether the dice or the count
was at fault. Our own attack odds were usable. What was wrong:
- **enemy attacks**: undercounted (Baltic R15: 45 IPC predicted, 76 lost) and shown one power at a time;
- **Robert's intentions**: "he skips" held through R18 and failed from R20;
- **board reads**: hidden units under icons, planes missed, lone transports (sz62), the sz35-sz37 border.

**Next game: Joe may play either side** (2026-12-14). Ask which, start it with `tools/game.js new <id> --side ...`,
and use the matching list.

**As the Axis**
- Set income targets by round and check them: Axis 80+ by R4, level with the Allies by R6. If we're behind at
  R6, take the gamble then, while units are still level. Don't wait until R16.
- Tanks go where they fight within two turns. No stack waits as a fortress outside the two capitals.
- Berlin keeps enough for the in-a-row attack two turns out, before any outside adventure.
- Kill the UK shuttle (sz5 transports) early: it fed Karelia, Poland and finally France.
- These targets are a judgment from one lost game, not a simulated result. Re-test them after the next one.

**As the Allies** (what beat us, so do it to him)
- Time is on our side. The Allies out-earned the Axis every round of game 2, so early on don't take an even trade that
  risks a capital or the Moscow stack. Stay level on units through R6 and the income does the rest.
- Keep one Soviet stack together. Robert's was never attacked at Moscow, grew from ~130 to ~390 IPC, then took Berlin.
- Run the UK shuttle (sz5 / sz6, 4 transports, 8 land units a turn) without a break: Karelia, Baltic, Poland, then Berlin.
- Mass a US carrier deck near Japan. It froze our fleet and Tokyo's fighters without fighting.
- Once our units are about 1.4 times his, stop waiting: hit the capital in turn order, UK first, US planes, Soviets last.
  The first attack can lose, if the last one takes it. Check it with `chain()` in `tools/analyzer/siege.js`.
- `siege.js` and `trend.js` work for both sides: as the Allies they watch Moscow, London and Washington. Order there
  matters too: Germany and then Japan can hit Moscow before the Soviets move again.
- Robert as the Axis is aggressive (game 1: LEARNINGS section 3, ROBERT.md section 3). Don't expect the turtle from game 2.

## Joe's strategy for either side (2026-12-17, for review and consideration)

Use this as the starting plan for the next game and test it as we go. Joe's points first, then the review.

**Allies (Joe):** last long, win the IPC game, and increase national production.

**Axis (Joe):**
- Secure strength early, before the US is mobilized.
- Most likely way: Germany and Japan both press on Caucasus. Joe prefers that **Japan takes Caucasus**, likely after
  India, with German help, so Germany can focus on the US front.
- Japan has to deal with the US Pacific fleet. With a US fleet there, a complex in East Indies may not be optimal, but
  then Japan has to transport men from Japan.

**Review (map and cost facts; the judgments are marked):**
- The Allies plan matches both results: in game 2 the Allies out-earned us every round recorded, 101 to 67 at R1 and 133 to 35 at R23.
- India → Caucasus is 2 spaces through Persia: infantry 2 turns, a tank 1 turn if Persia is ours or empty.
  Persia is therefore part of the plan, not a side trip.
- **India's date decides it.** In game 2 the India attack was still being planned for J8-J9; infantry then reaches
  Caucasus about J11, long after the US is in. Simulated below: India J2-J3, Caucasus about J5.
- Japan → Burma (sz60 → sz48 → sz36) is 2 sea moves, so one turn there and one back. East Indies → sz36 or sz35 is 1.
- To land 4 units a turn: from Japan, 4 transports = 28 IPC. From East Indies, factory 15 + 2 transports 14 = 29 IPC. **Same cost.**
  Transports can be moved or withdrawn; the factory cannot and can be captured. Both need sz36 covered. Simulated
  below: East Indies wins early (J3); Joe's doubt is right once a US fleet can shut sz36/sz37.
- After India falls, its own factory adds 3 units a turn with no ships at all. That is the main feed for Caucasus.
- German help: Germany can take or thin Caucasus just before Japan moves (order: Soviet, Germany, UK, Japan). The UK
  moves in between, so check its counter. Germany must not hold it alone waiting for Japan.
- Risk: Japanese fighters were wanted in India, Manchuria and the fleet at once in game 2. Decide each round which one gets them.
- Caucasus is a step, not a place to sit. In game 2 200+ IPC stood there R12-R17 and did nothing. Go on to Moscow or leave.

**Check at the start of each Axis round:** India date on track? Persia open? US fleet distance to sz36 and sz60?
Income against the targets above (80+ by R4, level by R6)?

### Simulation of the India, then Caucasus opening (2026-12-17)

Scripts: `games/opening-india.js`, `opening-india2.js` (local). 3,000 battles per India line; Caucasus chains 300 India
results x 20 counters. India's garrison is what Robert really had at each Japan turn of game 2.
**Assumed, not simulated:** 5 of Japan's 6 starting fighters, the bomber and both battleships survive J1; Burma falls J1
for 1 infantry; no UK ship blocks sz36; Robert's garrison does not react unless the line says so; US threats to Tokyo.

**J1 setup:** both starting transports land 4 units in Burma beside the French Indochina 2 inf 1 art. Burma then has about
3 inf 2 art 1 tank. J2 adds 3 inf by sea (East Indies 2, Malaya 1), planes and 2 battleship bombards.

| Attack on India | Robert as in game 2 | he adds 3 inf + 2 fighters |
|---|--:|--:|
| J2, starting units only | 96% (35 / 59) | 23% |
| J3, J1 buys East Indies factory + 2 transports | 99% (44 / 100) | 48% |
| J3, J1 buys 3 transports + 3 inf | 90% (97% with 2 Kiangsu inf) | 19% (37%) |
| J3, J1 buys 3 fighters | 78% | 7% |

(IPC lost: Japan / UK+Soviet.) J2 by what he adds: +1 fighter 87%, +2 inf 81%, +2 fighters 70%, +3 inf 68%, +3 inf 1 fighter 44%.
- **Take India at J2 if the count allows, otherwise J3 with the East Indies factory.** In game 2 Burma held only 3 inf at J2.
- If a US fleet shuts sz36/sz37 before J3, the East Indies units don't arrive: 23%, against 47% for transports from Japan.
- A J2 capture leaves only about 2 land units. A UK counter of 1 inf 1 tank 1 fighter retakes it 66% of the time, so
  follow-up units in Burma at J2 matter (the new transports bring them).

**Caucasus, hold against the whole Soviet stack (game 2 size, 25% bigger in brackets), Japan's 4 fighters there:**

| Japan arrives | no Germans | + 4 German inf | + 8 German inf |
|---|--:|--:|--:|
| J4 (survivors + 3 tanks from India) | 1% | 15% | 55% (10%) |
| J5 (+ 6 inf via Burma, 6 tanks) | 37% | 77% (8%) | 94% (35%) |
| J6 (+ 3 more tanks, Soviets bigger) | 19% | 58% | 88% (27%) |

- Japan cannot hold Caucasus alone. **J5 with about 8 German infantry is the window**; a round later is worse.
- Planes are essential (without them J5 + 8 Germans is 60%), and they cannot land in land captured that turn. So Germany
  takes Caucasus first and holds through the UK, and Japan reinforces it in noncombat.

### US threat to Tokyo during that opening (2026-12-17)

Script: `games/opening-tokyo.js`, `opening-tokyo2.js` (local). Nothing can land on US1. US units bought on one turn at Western US
(sz56) land on Tokyo two turns later (sz56 to sz60 is 3 moves). "Max" = all 42 US IPC a turn into transports and land units,
existing ships, carrier planes from sz53 and Szechwan's fighter; assumes Japan left the Pearl Harbor fleet alone on J1 and
does not hit the US fleet on its way. Order: Japan sets its garrison, then the US lands.

| US lands | US force (max) | Infantry + AA for 90% | With 4 fighters home |
|---|---|--:|--:|
| US2 | 2 land, 3 fighters, bomber, battleship | 9 | 2 |
| US3 | 8 land, 4 fighters, bomber, 2 ships | 18 | 11 |
| US4 | 14 land, same air and ships | 25 | 18 |
| US5 | 18 land, 5 fighters, 2 bombers, 2 ships | 32 | 25 |

At game 2's real pace (2 land units by US4, 4 by US5) 6 and 11 infantry are enough.
- **Never empty Tokyo.** Shipping its 4 starting infantry to Burma on J2 and buying 6 leaves 54% against a US2 landing.
  Load the J2 transports from Kwangtung (1 inf 1 art, via sz61) and the Philippines (1 inf 1 art, via sz48), both on the
  way to sz36. (Not Manchuria/Kiangsu infantry: Joe needs those against the Soviets, see the next section.)
  Keep the 4 and buy 6: 10 inf hold 99%.
- **Count US transports in sz56 and in sz57/58/59/64 every US turn.** Two units each, landing 2 turns after purchase.
  3+ bought: 8 infantry a turn in Tokyo (24 IPC) from J3. 0-1 bought: the money goes to India and Caucasus.
- Against the max US, Japan cannot pay for both Tokyo (24 a turn) and tanks for Caucasus (18 a turn). Then hold Tokyo,
  bring fighters home, and let Germany use the empty Atlantic.

### Pearl Harbor on J1, and the Soviet threat to Manchuria (2026-12-17)

Scripts: `games/opening-pearl*.js` (local), standard setup, 4,000+ battles a line.

**Pearl (sz53: carrier, fighter, sub, destroyer).** Only these reach it: sz50 cruiser, carrier and fighter; Tokyo's fighter and
bomber (bomber lands on Wake; Tokyo's fighter needs the carrier alive). BBs and the sz37 group are 3-4 moves away.

| Attack | Win | IPC lost, us / them |
|---|--:|--:|
| Cruiser, carrier, 2 fighters, bomber | 67% | 31 / 35 |
| Cruiser, 2 fighters, bomber (carrier follows after) | 36% | 27 / 32 |
| Cruiser, 1 fighter, bomber (carrier stays in sz50) | 19% | 28 / 26 |

- After a win the US (battleship, destroyer, 2 fighters, bomber) sinks what stays in sz53 about every time: 22-27 IPC for ~6.
  Whole exchange: we lose about 50-55, they lose about 40.
- It takes 2 fighters and the bomber away from India. With Manchuria's fighter also staying home, India has 3 fighters:
  J2 falls 90% -> 52%, J3 falls 97% -> 80%. It saves Tokyo only 3-4 infantry per round.
- **Verdict: skip Pearl if the plan is India.** The sz35 UK fleet (battleship, carrier, 3 fighters) is the J1 sea fight:
  99%, 14 / 36.

**Manchuria (Joe: up to 7 Soviet infantry above it, wants at least 3 men and a fighter).** By the map file 5 can be in
Buryatia after Soviet R1 (2 there, 2 Soviet Far East, 1 Yakut) and attack R2; the 2 from Evenki arrive R2 and attack R3.
Hold %:

| Garrison | 5 inf | 5 inf + 1 fighter | 7 inf | 7 inf + 1 fighter |
|---|--:|--:|--:|--:|
| 3 inf + fighter | 84% | 40% | 46% | 11% |
| 4 inf + fighter | 96% | 69% | 74% | 30% |
| **5 inf + fighter** | 99% | 88% | 90% | 54% |

- **J1: walk 2 Kiangsu infantry into Manchuria = 5 inf + fighter.** (Kiangsu's other 2 go to Burma by the sz61 transport; Kiangsu is
  then empty and the US can walk in from Anhwei.) If a Soviet fighter is staged in reach, add more.
- India without Manchuria's fighter (4 fighters, bomber): J2 90%, J3 97% (with the Kwangtung and Philippines units).


## Axis as one team (2026-12-20, for the next game: Joe = Axis vs Robert)

Numbers: `node tools/studies/axis-team.js` (standard setup, committed, re-runnable) and the game 2 boards.
"Seen" = what Robert really had in game 2 at that round. "Turtle" = the most he can have (8 infantry a turn, none lost).

**What game 2's early boards show.** Robert opened all-in on West Russia and Ukraine, then left Caucasus and Karelia
almost empty and stood in Moscow: 11 inf 4 art at R2, 10 inf 4 art R3, 7 inf 4 art R4, 6 inf 3 art R5, 11 inf 6 art R6.
Caucasus held 1 UK inf (G2), 4 inf 1 art (G3), 2 inf 1 art (G4), 3 inf 1 art (G5), 1 inf (G6). Soviet fighters sat in India.
Germany meanwhile bought a Mediterranean fleet, kept 4-5 tanks in France and never had its tanks, infantry and planes in
one place. Moscow at R4-R6 needed 2-8 German tanks on top of 10 inf, 2 art and the air force. **The window was open
for four rounds and we did not use it.** India fell on J8.

**One target, in this order: Caucasus, then Moscow. Everything either power does is judged by that.**

| Round | Germany | Japan |
|---|---|---|
| 1 | Sink sz7 (BB, transport). Egypt with the bomber. Buy tanks first (they reach Ukraine G2, Caucasus G3) | Sink sz35. Stack Burma. Fighters end in FIC or on a carrier in sz35 (both reach Caucasus) |
| 2 | Everything east into Ukraine. Retake what the Soviets took. No Med fleet | India if the count allows; otherwise set it up for J3 |
| 3-4 | **Take Caucasus** with infantry, artillery and planes; tanks walk in after the battle | **Fly 4+ fighters into Caucasus** the same round. India by J3 |
| 4+ | Build 4 a turn at Caucasus. Take West Russia, Archangel, Karelia: Soviet income toward 8 | India factory: 3 tanks a turn through Persia. Siberia grabs with the Manchuria infantry |
| 6+ | **Moscow, Germany first, Japan second, same round** | attacks what Germany left |

**Why Japan's fighters are the key.** Order is Germany, UK, Japan, US, Soviets. Germany captures, Japan lands fighters
there before the Soviets can answer, and they defend at 4. Hold % against the Soviet counter:

| Soviet counter | 7 inf 5 tank | + 4 JP ftr | 10 inf 2 art 6 tank | + 4 JP ftr | 14 inf 2 art 10 tank | + 4 JP ftr | 18 inf 3 art 14 tank | + 4 JP ftr |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| R3 seen (10 inf 4 art 5 ftr) | 1% | 52% | 53% | 99% | 100% | 100% | 100% | 100% |
| R3 turtle (19 inf 4 art 3 ftr) | 0% | 6% | 6% | 76% | 94% | 100% | 100% | 100% |
| R4 turtle (27 inf 4 art 3 ftr) | 0% | 0% | 0% | 11% | 36% | 93% | 100% | 100% |
| R5 turtle (33 inf 6 art 3 ftr) | 0% | 0% | 0% | 0% | 1% | 28% | 67% | 98% |

- **G2 is too early** even though Caucasus is empty: what Germany can bring (7 inf 5 tank) dies to the Moscow stack.
- **G3 if Robert plays as in game 2**: take it 100% for 3 IPC, 12 tanks walk in, 4 Japanese fighters land: holds 100%,
  Soviets lose 83 IPC to our 25. Against a full turtle the same move is 17-55%.
- **G4 against a turtle**: 18 inf 3 art 14 tank + 4 fighters holds 98%.
- **The rule for the turn: count Soviet land units that reach Caucasus. Go when Germany can put the same number of land
  units there (half of them tanks or artillery) and Japan can land 4 fighters. Run `tools/odds.js --defend` on the real counts.**
- Fighters fly from FIC (4 moves), Burma or a carrier in sz35 (3), India (2). From Caucasus they still hit India (2 out,
  2 back), so basing them there costs Japan nothing against India.
- Tanks stay out of the capture and walk in during noncombat (land units may enter land captured that turn; planes may not).

**Moscow.** German tanks needed for 75%, with 10 inf, 2 art, 5 fighters and the bomber:

| Moscow holds | Germany alone | Germany, then Japan (4 tanks, 4 ftr, bomber) |
|---|--:|--:|
| R4 seen (7 inf 4 art 3 ftr 2 AA) | 2 | 0 |
| R6 seen (11 inf 6 art 3 ftr 2 AA) | 8 | 4 |
| R4 turtle (27 inf) | 18 | 16 |
| R5 turtle (33 inf) | 24 | 22 |
| R6 turtle (39 inf + 2 UK ftr) | 32 | 30 |

- **Count Moscow every round** (Russia + everything that can reach it, plus Allied fighters in range). If it is at game 2's
  size, go at once with what is there. A turtle cannot be rushed: it grows 8 a turn at 24 income, so cut the income first.
- Soviet land outside Moscow is worth 16 of their 24: Caucasus 4, Karelia 2, West Russia 2, Kazakh 2, Vologda 2, and one
  each for Archangel, Novosibirsk, Evenki, Yakut, Buryatia, Soviet Far East. Germany takes the west, Japan the east
  with single infantry. At 8 income he adds 2-3 infantry a turn and the turtle stops growing.
- The one-two punch (Germany attacks, Japan attacks what is left) is worth about 2-4 tanks. `odds.js --follow`.
  The UK moves between them and can fly fighters in: `--reinforce "2 ftr"`.
- Marked as judgment, not simulated: whether Moscow falls before the UK and US landings bite depends on how much Robert
  sends to Europe. Check the Atlantic table every round.

**G1.**

| Battle | WIN | IPC lost us / them |
|---|--:|--:|
| sz7 BB + transport: 2 subs, 2 fighters (bomber goes to Egypt) | 99% | 3 / 27 |
| sz7 with the bomber too | 100% | 3 / 27 |
| sz7: 1 sub, 2 fighters (other sub to sz10) | 94% | 5 / 25 |
| sz10 destroyer + transport: 1 sub | 60% | 2 / 9 |
| sz17 destroyer: battleship | 94% | 1 / 8 |
| Egypt: Libya inf + tank, landing inf + art, fighter, **bomber** | 92% | 13 / 22 |
| Egypt without the bomber | 65% | 16 / 19 |

- **Bomber to Egypt** (65% -> 92%); sz7 does not need it. Egypt closes Suez, kills the UK fighter and is +2.
- If a Soviet sub sits in sz7 (Robert did this), planes cannot hit it. Only our 2 subs can, so keep both on sz7.
- With sz7 sunk the UK cannot land in France on UK1 (it could at 87% with that battleship and transport alive).
- Buy for the east: tanks first on G1. No carrier, no Med fleet: the US alone sank it 99% by R4 in game 2.

**J1: Pearl Harbor, corrected.** The sz44 submarine touches sz53. The 2026-12-17 study left it out.

| Attack on sz53 | WIN | IPC lost us / them |
|---|--:|--:|
| Sub, cruiser, carrier, 2 fighters, bomber | 87% | 24 / 37 |
| Same, carrier held back | 53% | 26 / 33 |
| No sub (old study) | 66% | 30 / 36 |

- What stays in sz53 is sunk by the US counter (BB, DD, 2 ftr, bomber) 95-100%. Whole exchange: we lose 39 ±9, they lose
  43 ±13. Even trade, but the US has no carrier in the Pacific and needs about two rounds of income to threaten Tokyo.
- Cost is unchanged: 2 fighters and the bomber are out of place for India (J2 90% -> 52%, J3 97% -> 80%).
- **Decide on J1 from what the UK did on UK1, which Japan sees first.** India as in game 2 (3 inf, AA, 2 fighters):
  skip Pearl, India J2. India reinforced so that J2 is under 70%: Pearl with the sub, India J3.

**The US, both oceans.**
- Pacific: the Tokyo table above (US lands 2 turns after it buys at Western US). Count US transports every US turn.
  Never empty Tokyo. Fighters based in Caucasus are 2 turns from Tokyo, so Tokyo's defence is infantry.
- Atlantic: infantry France or Berlin needs for 90% against the UK and then the US in a row (on top of AA and 2 tanks;
  UK with 3 fighters, a bomber and a battleship shot, US with 2 fighters and a bomber):

| UK lands | US lands | Infantry | IPC |
|--:|--:|--:|--:|
| 2 | 0 | 7 | 21 |
| 4 | 0 | 9 | 27 |
| 4 | 4 | 14 | 42 |
| 8 | 4 | 17 | 51 |
| 8 | 8 | 20 | 60 |

- Units a transport fleet lands = 2 per transport. Count Allied transports in sz8, sz6, sz7, sz10, sz13 every round.
- **Berlin gets that number before anything goes east. France does not**: hold it only while it costs under ~27 IPC,
  then trade it (let a small force take it, retake from Germany). Every infantry in France is one not at Moscow.
- In game 2 the first landings were R4 (Finland, Norway, 4 UK + 4 US units), so R1-R3 Germany needs only Berlin's
  7 infantry at home.

**Income targets** (from territory values, not simulated). Germany: Egypt +2, Karelia +2 by G2, Caucasus +4 by G4,
Archangel and Trans-Jordan +2: about 51. Japan: Burma, three China territories, India 3, Persia, three Siberian
territories: about 41. **Axis about 90 by R4 against Allies about 78.** Behind that at R4: say so on line one.

**What each power must not do** (all from game 2): Germany buys ships; tanks sit in France; a stack waits in Caucasus
(go on to Moscow or leave); Japan's fighters are split three ways; India slips past J3; Tokyo is emptied.

## robert-axis-3, round 1: the setup is not the printed one (2026-12-26)

- After Soviet R1 (Joe confirmed the counts): **no German bomber, 1 sub in sz5 (not 2), a UK destroyer in sz7, India 5 inf (not 3).**
  Whether the bomber was missing from the start or lost in Ukraine is not known. Read the first board, don't assume the standard setup.
- **G1 tables above don't apply then.** No bomber: Egypt is 26%, and no German fighter can reach it and land (4 out from Germany,
  Poland is 5). sz7 with the destroyer: 3 subs + 2 fighters 73%, **+ the sz5 cruiser 96%**.

## Artillery, infantry or tanks (2026-12-27, Joe's question, `odds.js`)

- One artillery beside an infantry that has none adds +3 attack for 4 IPC (0.75 per IPC). A tank adds 3 for 6 (0.5),
  an infantry 1 for 3 (0.33). With no spare infantry an artillery adds only 2 for 4 (0.5).
- 84 IPC attacking 18 inf 2 art: 12 inf 12 art 91% (45 / 60), 20 inf 6 art 88%, 14 inf 7 tank 63%, 28 inf 47%, 14 tank 15%.
- 40 IPC added to 10 inf 3 art 10 tank 2 ftr against a stacked Caucasus (25 inf 1 art 5 ftr 2 AA): 8 inf 4 art 78%,
  4 inf 7 art 78%, 10 art 73%, 13 inf 71%, 4 tank 4 art 59%, 6 tank 1 art 48%, 4 ftr 9%.
- Defending, infantry wins: 24 IPC more in Ukraine against 13 inf 1 art 5 ftr held 86% as infantry, 63% as artillery, 42% as tanks.
- Transports: 1 inf + 1 art attacks as hard as 1 inf + 1 tank (4) for 2 IPC less. India J5: 95% against 96%, 6 IPC saved.
- Speed is what a tank buys: Berlin to Caucasus is 3 spaces, so foot units attack in the 3rd turn after placement, tanks in the 2nd.

## Choke points: Caucasus and India, for either side (game 3, rounds 1-6, written 2026-12-28)

Joe: *"we want to take one or the other or both and always maximize the IPC ... and to be able to protect the counter"*, and
*"apply it to the allies ... learn how to counter this from occurring."* What-if numbers: `node tools/studies/choke-points.js`.
**Status: game 3 is not won.** After G6 Allied units are 601 to 472 and income 93 to 75. The two gates are taken, not yet secured.

### What they are worth (map values)

| Area | IPC a turn | Note |
|---|--:|---|
| Caucasus 4 + India 3 | 7 | both have factories (4 and 3 units a turn, already at the front) |
| Behind them: Burma, Persia, Trans-Jordan, Kazakh | 5 | taken by single units |
| UK Africa (Egypt, South Africa 2 each; six others 1 each) | 10 | needs units walked or shipped there; not collected yet in game 3 |
| East Indies 4 + Borneo 4 + Philippines 3 | 11 | Japan's bank; **more income than the two gates** |
| Manchuria | 3 | |

So the islands are secondary as battlefields, not as money. The gates decide where armies can go; the islands pay for them. Hold both.
Every IPC taken from him counts twice in the income gap.

### How it was won

| Turn | What happened | IPC Axis / Allies |
|---|---|--:|
| G3 | 5 fighters sank the sz14 fleet, so the Med was quiet | 30 / 53 |
| J3 | Japan took Kazakh from China: a third threat, for nothing | 0 / 3 |
| UK4 | **UK spent its Persia, Trans-Jordan and India tanks on Kazakh**, not Caucasus | 13 / 3 |
| J4 | Japan took Kazakh back | 3 / 16 |
| G4 | Germany hit Caucasus with 7 tanks: **5 Soviet fighters died there** (their 2 AA guns had left) | 43 / 69 |
| R5 | Soviets retook it from the 2 tanks left; no Japanese planes were there | ~12 / ~4 |
| G5 | Second bite: Caucasus against 2 inf 1 art | 0 / 10 |
| UK5 | **India's garrison walked out to kill 3 inf 2 art in Burma** | 17 / 7 |
| J5 | India, now 4 inf 2 ftr AA, taken from the sea; all planes lived and landed in Caucasus | 12 / 37 |
| R6 | Soviets did not attack Caucasus | 0 / 0 |
| G6 | Persia, Baltic, Norway's bomber | small / ~24 |

About 1.5 IPC killed for each one lost up to J5, against the 1.2-1.3 needed.

**Four causes, in order of weight:**
1. **Two gates, one reserve.** The UK's reserve sits between them (India, Persia, Trans-Jordan). It could answer one threat and answered a bait.
2. **Baits worth less than the gate behind them.** Kazakh (2 IPC) and Burma (5 units) pulled the defenders out.
3. **Japan's planes do both jobs.** Hit India, land in Caucasus (2 moves). They defend at 4, and no Axis land unit had to walk there.
4. **Two bites.** The first attack kills the fighters, the second takes the ground cheaply.

### AXIS: how to do it again, cheaper

1. **Threaten both gates every turn from R3.** Take whichever the reserve leaves. Never announce one by stacking only there.
2. **Take a gate only when the holder arrives before the counter.** Order: Germany, UK, Japan, US, Soviets. After a German capture
   only the UK moves before Japan's planes land. Caucasus against the Soviets:

| Left in Caucasus | HOLD | IPC Axis / Allies |
|---|--:|--:|
| 2 tanks (R5, what we did) | <1% | 12 / 4 |
| 2 tanks + Japan's 3 ftr and bomber | 87% | 30 / 25 |
| 3 inf 1 art 3 tank | 47% | 24 / 26 |
| 3 inf 1 art 3 tank + 2 Japanese ftr and bomber (R6, what we did) | 98% | 19 / 35 |

   **Our main mistake: on J4 the planes did not land in Caucasus.** That cost the 2 tanks and a full round.
3. **Tanks do not lead.** G4 traded 43 for 69, a good trade only because of 5 fighters. Against 5 inf 1 art without them, 7 / 19 and 100%.
   Infantry and artillery first, tanks walk in, unless the target holds 30+ IPC of planes.
4. **Count AA and infantry right before attacking.** 2 more infantry or 2 AA guns turn G4 from 68% to 32-35%. Under 70%, wait.
5. **India needs a holder too.** 2 artillery hold <1% against Burma's 3 inf 2 art; 4 inf 2 art 78%; 6 inf 2 art 97%. So kill Burma's stack first,
   or treat India as a trade and keep the planes in range to retake it. It still pays: the UK cannot build there while it is ours at the start of its turn.
6. **Feed it from Japan by transport** (Joe's rule), carrier and 2 fighters with the transports. Tokyo keeps the infantry number.
7. **A bait must be cheap, and cost him more than us or move his reserve.** Burma cost us 17 for 7 and won India (12 / 37): worth it. As a plain battle it was not.
8. **After both fall:** Persia joins them, then cut Kazakh and West Russia, then Africa with 1-2 units. Don't sit (game 2, R12-R17).

### ALLIES: how to stop it

**The rule: the Axis needs both gates threatened and Japan's planes free. Break either one.**

1. **India never walks out.** Japan's sea force at J5 (4 inf 2 art, 3 ftr, bomber) against India:

| India holds | Japan wins | IPC Axis / Allies |
|---|--:|--:|
| 4 inf, AA, 2 ftr (after the walk to Burma) | 88% | 27 / 35 |
| 7 inf, AA, 2 ftr (UK also buys 3 there) | 39% | 51 / 32 |
| 6 inf 2 art, AA, 2 ftr (UK stays home) | 22% | 57 / 30 |
| 4 inf, AA, 5 ftr (3 US or Soviet ftr land) | 17% | 59 / 35 |
| 9 inf 2 art, AA, 2 ftr (stays home and buys 3) | 2% | 62 / 21 |

   If Japan also has 3 inf 2 art in Burma and 2 battleships, even the last row is 69%. So **buy 3 infantry in India every turn from UK1**, and hit
   Burma only with what can be spared above the number India needs, or when it kills the stack and India still holds.
2. **One destroyer in sz36** (8 IPC). The transports' only 2-move route from sz61 to sz35 goes through it; any other is 4. A blocker costs Japan that turn's landing.
   Place it from India into sz35 a turn ahead. It usually dies.
3. **Caucasus: infantry and AA guns, or nothing. Never fighters with thin infantry.**

| Caucasus holds | Germany (3 inf 1 art 7 tank 2 ftr) wins | IPC Axis / Allies |
|---|--:|--:|
| 5 inf 1 art 5 ftr (what he had) | 68% | 53 / 61 |
| same + the 2 AA guns | 35% | 66 / 55 |
| same + 2 inf | 32% | 67 / 50 |
| same + 4 inf | 9% | 73 / 37 |
| 1 inf (everything else in Moscow) | 100% | 1 / 3 |

   The last row is a real choice: Moscow's 7 inf 3 art 6 ftr then retake it from 3 inf 1 art 7 tanks **96%** (54 / 33 in our favour),
   but only 29% if Japan lands 3 fighters and a bomber first.
4. **The UK's turn is the window.** It is the only Allied turn between Germany's capture and Japan's planes. Keep 2 infantry and a tank in Persia or
   Trans-Jordan, with 4 fighters and a bomber in range: they retake Caucasus from 3 inf 1 art 3 tank **82%** (29 / 37). Planes alone cannot take it,
   and fought to the end they lose about 49 IPC to kill 17. It opens the Soviet attack (58% even with Japan's planes there), so only do it when the Soviets follow. **That reserve never goes to Kazakh.**
5. **Go after Japan's planes.** No planes, no Caucasus (98% falls to 47%). A US fleet near Tokyo from R3 pins them; US bombers in Moscow hit
   carriers left without fighters.
6. **If India falls to a thin stack, retake it the same round** (2 art: 99%, 8 / 3), then rebuild 3 a turn.
7. **Buy order while both gates are threatened:** India 3 inf, Persia reserve, then London. The US pays for the Pacific pin, Russia for infantry.

### Questions for every turn (either side)

- Which gate is weaker right now, and who can reach it before its holder arrives?
- Where is the UK reserve (India + Persia + Trans-Jordan), and what would move it?
- How many Japanese planes can end their turn in Caucasus?
- For each attack: IPC us / them, then the counter in a row, then both added together. Under 70% or under the trade ratio we need: skip it.

## Where the IPC goes: what is left behind (game 3, rounds 7-8, 2026-12-28)

- Our own attacks lost 43 and killed about 74. Their attacks on what we left behind cost us 22 and them about 6. The leak is
  the garrison, not the attack.
- France was even over two rounds (about 43 / 42 in the west) while round 8's attacks elsewhere were 6 / 32. In round 8 it was
  taken for 6 / 22, then the 4 infantry and 1 artillery left there died for about 6.
- France held by 2 infantry and 2 artillery, attack plus the UK counter: 7 inf 1 art 3 fighters 25 / 22, 4 inf 1 art 3 fighters
  16 / 17, both win over 99%. The smaller force also leaves 3 more men in Berlin.
- Manchuria the same way: send 2-3 men and planes, not the whole stack.
- An attack at 92% (India, round 7) still failed. Stopping after a bad first round held it to 16 / 6; it was retaken a round later for 3 / 20.

## Inside the 20: the edges (Joe, 2026-12-29, game 3 round 13)

Joe, from football and business school: everyone can move the ball between the 20s; games are won inside the 20, by inches.
Here the inches are the 1-IPC lands around Africa and Asia, and the two gates, Caucasus and India.

- **What was missed:** two German tanks stood in Africa beside empty UK land. The real G13 board: Italian East Africa (1) and French
  West Africa (1) empty. (I first said South Africa and Rhodesia too. Both were already German: the board file was out of date.
  **Check who OWNS an off-screen land, not only who stands there, before calling it an edge.**)
- **Why:** the turn checks ranked fights by size, so an empty 1-IPC land never reached the top. `tools/edges.js` lists them every turn.
- **Axis:** take the gates, then spread single units outward from them. **Allies:** hold the gates, and keep one infantry in
  each small land the Axis could drive through.

## Bait and insurance (Joe, 2026-12-30, game 3 round 13)

- **Bait.** Robert put 2 infantry and 1 artillery in Kazakh. Joe's read: he can't win the big fight there, so he wants our
  tanks to bleed. The numbers agree. Taking Kazakh with 5 inf 2 tanks wins >99% (5 / 10), but Caucasus then holds only 58%; leaving it
  alone and placing 4 infantry in Caucasus holds 95%. **Price a small stack beside a gate by what it does to the gate, not by its own row.**
- **Insurance.** Joe kept a second tank in Sudan to cover the one in French Equatorial Africa. The London bomber reaches that tank
  (5 moves) and can only land in French West Africa, where the Sudan tank hits it. Without cover the raid costs us about 5 and
  the UK 7; with cover about 6 and 11. The aim is that he never sends it.
- **My miss:** I called both tanks idle and planned to move them without asking what they were guarding.
- **Take the edge and keep the insurance:** a tank can drive into an empty enemy land and back to where it started. Sudan -> Italian
  East Africa -> Sudan, French Equatorial Africa -> French West Africa -> back: +2 IPC and both tanks still cover each other.
  French West Africa was also the bomber's only landing place, so taking it ends the raid.

## Retreating in the app (from the app's own Help, 2026-12-30, game 3 round 15)

- **A land attack can retreat, infantry and artillery included**, after any round, all together, to a territory next to the battle that
  units came from. Checked in play: 14 infantry and 7 artillery came back from France to Berlin. Troops landed from ships cannot.
- **Planes do not go back with the retreat.** They leave the battle but stay over it until the noncombat move, and each must be
  flown home then with the movement it has left. Always remind Joe before he ends noncombat.
- **Say the stop point before the battle, not after the bad round.** France was 80%, the AA gun took a fighter and round 1 went
  4 hits to 10: retreating cost 40 / 12 and kept Berlin at 100%; fighting to the end lost Berlin 45% of the time we did not win.
- **A factory builds only for the power that owned the land when its turn began.** Taking a land stops him building there next turn.

## Halfway check, game 3 round 16 (2026-12-30)

Joe: *"Remember the last game we lost to Robert, he played the long game and won on economics and I played defense and didn't get
territories to hold. Be sure we are improving here."*

- **Same income as the lost game at the same round: 69 / 99.** Unit gap is wider (188 behind, against 55). Trades are better:
  1.4 of his per 1 of ours, which is only break-even at his income.
- In the lost game income then fell 64, 53, 48, 38, 35 from R19 to R23. That slide is the thing to prevent.
- **Every Joe turn: show income us / them against the game's targets** (`games/<id>/strategy.json`, `income_targets`), and split new
  land into **holds** (nobody can take it back next turn) and **trades** (one round of income). A turn that adds no held land must say so.
- Empty transports are not part of the fleet's strength: warships stay together, transports can go take land.
