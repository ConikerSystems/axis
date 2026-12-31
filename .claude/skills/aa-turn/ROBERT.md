# How Robert plays — and how to beat him

Read before every Robert turn forecast and every Joe buy. Built 2026-12-11 from game 2
(`robert-axis-2`, Robert = Soviet/UK/US, rounds 1-18), game 1 (`vs-brother`, Robert = Germany +
Japan) and Joe's own reads. Update it after every round: what he bought, what he hit, what he
skipped, and whether our prediction was right.

## 1. The one-line model

**Robert plays the best DEFENSIVE answer to whatever Joe threatens, and attacks only when the
battle is lopsided and cheap.** As the Allies he is an economic turtle: he trusts the income gap
(Allies ~110 vs Axis ~58 at R16) to win, so he will not trade units at even IPC. Joe: *"he does
not want to take IPC losses that are heavy"*; *"Robert will rebuild India every turn"*.

Consequence for analysis: **our sims over-predicted his attacks almost every round** (Caucasus,
Belorussia, Tokyo, the sz34/sz36 fleets, Burma, Berlin, France — all simulated as threats, all
skipped). We **under-predicted once**: the UK R15 Baltic counter, larger than we counted. So:
- A threat the sim calls 50-90% but that costs him more IPC than us → **expect him to skip it and
  build defence instead.** Still show it (he can surprise), but lead with his likely move.
- A threat that is 95%+ AND cheap for him (lone units, transports, near-empty squares) → **expect
  it every time.**
- Count his attackers generously: when he does attack, he brings more than our hand count.

**Correction from the end of game 2 (R20-24): he skips only while he is building.** Once his units were
about 1.4-1.5 times ours (R19 1119 vs 801, R20 1241 vs 824) he went on the attack, at a loss when needed (Poland, UK R20:
lost 99 to kill 45), and the Soviets took Berlin on R24. So: our units ahead or level → expect the turtle.
His units 1.4x ours or more → plan for the all-in row (UK → US → Soviets) on the capital every turn.
Check the ratio with `tools/trend.js`.

## 2. What he does, by power (game 2, Allies)

**Soviet Union** (income ~22-24)
- One growing Moscow/Caucasus stack: infantry + artillery, tanks from R12, fighters fixed at 9.
  Moscow 27i 11a 3t (R13) → 34i 15a 8t (R17).
- Never attacked our Caucasus fortress in six rounds, even at 50%+ odds. Walked in the turn
  Germany left it (R18: 35i 13a 8t 9F).
- Detachments of ONE unit retake Persia, Kazakh, West Russia, Ukraine every round. Expect it.
- Pulls fighters home the moment Moscow is threatened (R8: India's fighters went to Moscow —
  bait that let Japan take India).
- Will move units into an ally's territory to stiffen it (R10: 4 inf into US Manchuria).

- **His opening (R1-R6), from the saved boards:** all-in on West Russia and Ukraine on R1, then Caucasus and Karelia
  left nearly empty (Caucasus 1-4 infantry through R6) and everything in Moscow, which stayed at 7-11 infantry and
  4-6 artillery until R6. He bought fighters and sent them to India. So early on Moscow is small and Caucasus is
  open: count both every round and use the window (LEARNINGS, "Axis as one team").

**UK** (income ~34, saves a bank: 42 at G16)
- London → sz5 shuttle, 4 transports, ~8 land units a turn: Finland → Karelia → Baltic → Poland.
- (Through R18) never attacked Berlin; France only by walk-in. Attacks a German stack only when it can bring an
  overwhelming counter (R15 Baltic: 10i 2a 4t 5F 1B, cost him ~82 IPC to take 76 of ours).
- India: +3 infantry every turn while he held it; fighters early.
- Late game: bombers (1 at R16, 2 more by R17) — strategic bombing and fleet strikes.
- Joins the US fleet before risking a sea battle; entered the Med only with 2 UK carriers + 1 US.

**US** (income ~54-55, the main Pacific spender)
- Navy-heavy: 4 subs R1, 10 subs by R9, 3-4 carriers twice. **R17: bought 3 carriers at
  Manchuria (sz62) and moved the sz57 carrier in → 4 carriers, 8 fighters** — a defensive deck
  against our fleet, not an attack.
- Builds a forward factory (Manchuria, places 3) and lands 1-2 infantry at a time.
- Bombers: strategic bombing on Tokyo every few rounds (damage 3 at R16, 2 at R18) — budget the
  repair.
- Snipes every unescorted transport in range (R1 sz62, from Szechwan).
- Did NOT attack Tokyo at 2-14% or our fleet at 91-99% predicted — the 99% skip was because his
  fleet would lose too much. **One exception:** R12 all-in into sz37 (East Indies + Borneo) — his
  only big exposure; Japan hit it at ~78% and won. He overreaches when an IPC prize sits next to
  his fleet.

## 3. As the Axis (game 1, briefly)

Opposite temperament: aggressive. Japan struck the US fleet in sz48 and took Manila by R5, built a
Caucasus factory and attacked Moscow twice (lost both), threw German fighters at UK fleets, bought
5 subs after a fleet trade, left his rear empty. See LEARNINGS §3.

## 4. How to forecast his turn (do this every enemy turn)

For each Allied power that moves before Joe's next turn, write **three scenarios** and simulate
Joe's threatened stacks against each:

1. **Defend (his usual)** — he buys to blunt Joe's biggest threat: carriers + fighters next to a
   fleet Joe can hit, infantry into the capital/forward factory Joe can reach, fighters home.
   Ask: "if I were Robert and saw Joe's strike options, what purchase makes them all bad?" Then
   re-run Joe's next-turn attacks against THAT board. This is the scenario that decides Joe's buy.
2. **Cheap grabs (always)** — every 1-unit or empty Axis square adjacent to his units, every
   unescorted transport in plane range, strategic bombing on Tokyo/Berlin factories. Count these
   as certain IPC losses.
3. **All-in (the surprise)** — his max attack on the biggest prize in reach, with his whole
   income spent on attackers and a quarter more units than counted. Joe's floors apply here.

Report: most-likely (1+2), and the all-in risk. **Never stop at "he can take X 60%" — add "but it
costs him N IPC vs our M, so he probably skips it."**

## 5. How to beat him

- **Make his defence expensive, not his attack.** He answers every threat with a buy. A credible
  threat on two fronts (Tokyo-area fleet AND Moscow/India) forces him to buy defence twice while
  Joe's income grows. Threats are cheap for us; his carriers and infantry aren't.
- **Bait works.** He pulls units toward whatever is threatened (India fell when Moscow was
  threatened). Threaten one place, take the other.
- **Don't leave him lopsided battles.** No lone transports, no 1-unit squares we care about, no
  fighters alone. Every cheap kill he gets is the only kind he takes.
- **Trade IPC, not armies.** He won't attack a stack whose counter is expensive, so our
  fortresses (Berlin, Caucasus when held, India, Yunnan) hold without being huge — size them to
  make his attack cost 2x ours, not to be 100% safe.
- **Watch for the overreach.** When his fleet moves next to an IPC prize (islands, factories) he
  can commit all of it (sz37, R12). Keep a strike ready for that turn.
- **Income race is the real game.** He wins if the gap stays. Every round: list his cheap grabs
  we can deny and the empty Allied squares we can take with one unit.

## 6. Prediction log (add a row each round)

| Round/power | We predicted | He did | Lesson |
|---|---|---|---|
| R11 Soviet | Belorussia 85% | skipped | expensive for him → skip |
| R12-17 Soviet | Caucasus 7-50% | skipped every round | turtle; walked in when empty (R18) |
| UK R15 | Baltic counter, our count 7i 1a 4t 4F 1B | 10i 2a 4t 5F 1B | count generously |
| US R12 | — | all-in sz37 | overreach next to an IPC prize |
| US R17 | strike on sz36 fleet 91-99% | bought 3 carriers, 4th moved in: defensive deck | defence first |
| UK R20 | skips attacks that cost him more IPC (Poland 4%, 51 / 128) | hit Poland anyway: 9i 1a 4t 5F 2B into 20i 4a 7t, lost 99 for our 45, retreated 3F | he DOES make losing attacks next to Berlin; plan for the attack, not the skip |
| Soviet R24 | Berlin: safe vs each power alone, 25-29% vs UK then Soviets, 5% vs all three | took Berlin | the in-a-row number is the real one; the turtle ends when he is far enough ahead |


(Joe, 2026-12-27) Robert attacks only when he sees 70%+ odds. Rate his likely moves by that line; below it, treat the spot as safe from him.

(Game 3, R1-R6, 2026-12-28) Three habits that opened Caucasus and India: he sends the UK reserve at the nearest cheap stack (Kazakh UK4, Burma UK5)
even when a gate is behind it; he parks fighters in the threatened square (5 in Caucasus, lost G4) after moving the AA guns to Moscow; the Soviets
wait in Moscow and retake only thin captures (R5 yes, R6 no against 98%). Expect him to fix the first one once he sees it.
- **Game 3, UK16: he attacked Berlin at about 12%, then retreated** (us 50 / him 90 IPC). He wasn't trying to take it: he fired while our infantry were
  the losses and stopped when his ran out. Expect strafes on a stack he can't win against; price the first rounds, not only the full battle.
