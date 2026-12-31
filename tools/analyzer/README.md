# Position analyzer — a real game, standard rules

For a game played elsewhere (A&A 1942 Online on the iPad, or a physical board). Joe sends
screenshots, Claude transcribes them into a position file, and the analyzer does the math
with the app's own rules code. It runs on standard 1942 Second Edition rules only
([RULES.md](../../RULES.md)); the house rules are forced off.

```bash
node tools/analyze.js games/<name>/position.json               # full report
node tools/analyze.js games/<name>/position.json --battle b.json  # specific battles, 10,000 runs each
```

Options: `--trials N`, `--hold 0.8` (target hold chance for "defense needed"), `--top N`,
`--json out.json`.

## What the report gives

1. **Board**: bank, income, territories, unit value per power and side, victory cities, and
   your factories with how much each can build.
2. **Enemy threats**: for every space of yours, the most each enemy power could throw at it
   next turn, the arithmetic for both sides, and the odds over 2,000 simulated battles. Under
   each threatened territory, the number of extra infantry needed to hold it (default 80%).
   That feeds purchase and reinforcement advice.
3. **Your attacks** (when it is your side's turn): every target you can reach, with
   - the odds with everything that can get there,
   - the cheapest force that still wins at least 90%,
   - the chance the enemy takes it back next turn from your likely survivors.

## Position file

See the header of [position.js](position.js). In short:

```json
{
  "side": "allies", "toMove": "uk", "round": 5, "phase": "purchase",
  "ipc": { "uk": 12 },
  "control": { "egypt": "germany", "karelia": "germany" },
  "units": {
    "united_kingdom": { "uk": { "inf": 4, "fighter": 2, "aa": 1 } },
    "sz6":            { "uk": { "carrier": 1, "fighter": 2, "transport": [["inf", "tank"]] } },
    "egypt":          { "germany": { "inf": 2, "tank": 3 } }
  },
  "icDamage": { "germany": 3 }
}
```

- `control` lists only territories whose controller differs from the starting map.
- `units` lists every unit on the board. Leaving `units` out uses the opening setup.
- Fighters in a sea zone with a carrier are seated automatically, 2 per carrier.
- Factories default to the starting ones, owned by whoever holds the territory. Add
  `"factory": 1` for a new one, or give `"factories": [...]` as the full list.

## Battle file

```json
{ "battles": [
  { "attacker": "uk", "target": "norway",
    "from":    { "united_kingdom": { "fighter": 2 }, "karelia": { "inf": 3, "tank": 1 } },
    "amphib":  { "sz6": { "inf": 1, "art": 1 } },
    "bombard": { "sz6": { "bb": 1 } } },
  { "attacker": "us", "target": "sz5", "from": { "sz6": { "dd": 2, "bb": 1 } } },
  { "attacker": "germany", "target": "russia", "from": { "west_russia": { "inf": 6, "tank": 4 } },
    "add_defenders": { "inf": 3 } },
  { "attacker": "uk", "target": "germany", "from": { "united_kingdom": { "bomber": 2 } }, "sbr": true }
] }
```

`amphib` cargo comes from transports in that zone, or from a coast bordering it when the
troops still have to load. `add_defenders` tests a hypothetical reinforcement or purchase.

## Method and limits

- Every battle is the real `Battle` from `static/js/combat.js`, run thousands of times with
  independent dice. ± figures are 95% confidence intervals.
- **Order of loss:**
  - Attacker: infantry → artillery → tank → sub → destroyer → carrier → cruiser → fighter → bomber → battleship.
  - Defender: the same, except bombers go early (they defend at 1).
  - A battleship's free first hit is always taken first.
  - An attacker keeps its last land unit until last, so it can capture.
- No retreats are simulated. The odds are for fighting to the end.
- "Max threat" counts every unit that could reach a space, as if all went there. One unit can
  appear under several targets.
- Amphibious reach counts troops already aboard, plus troops bordering the transport's current
  zone. It does not count troops picked up from a coast further along the transport's path.

## Forecast: 3-4 rounds ahead (`tools/forecast.js`)

`node tools/forecast.js games/<id>/forecast.json` projects every power's income and buys
round by round and re-runs the hold odds of the key positions (Berlin, Caucasus, France, a
fleet...) each time the enemy that can reach them moves, under low / usual / max enemy
spending. Scenario format and assumptions: header of `tools/analyzer/forecast.js`. The
`aa-forecast` subagent (`.claude/agents/`) uses it to compare plans for Joe's side.
Tests: `node tests/forecast.test.js`.

## The war check: `siege.js`, `trend.js`, `ledger.js`

Built after game 2, where every single-power threat on Berlin read "100% hold" until it fell.

- `node tools/siege.js <pos.json> [--at berlin,tokyo] [--windows 2] [--floor 0.8] [--add N]`: capital watch.
  Every enemy power attacks in turn order with survivors carried over, before our next turn (exact reach) and the
  turn after (estimate: units within two moves, sea lift, purchases). `--add N` tests N more infantry.
  **ALARM** = below the floor next turn, or more than 10 infantry short two turns out. **WATCH** = a smaller hole.
  It's the worst case: it assumes everyone goes for that one space, and it ignores blockers from the second turn on.
- `analyze.js --exposed` now adds the same in-a-row line for every stack two or more enemies reach, plus the capital watch.
- `node tools/trend.js <game> [--from N]`: unit value, income, implied losses and the trade ratio needed to
  break even, from the saved start-of-round boards. An optional `"income"` object in a position file overrides
  the income worked out from territories.
- `node tools/stats.js <game> [--from N]`: progress. Pieces, value, production, cash, attack and defense per power against the
  start of the round; bought and lost by piece; production by region round by round; lands won and lost; and a check of
  our count against the War Report. Reads the saved boards, no database. Tests: `node tests/stats.test.js`.
- `node tools/ledger.js <game> add|result|score`: what we predicted, what happened, how good the odds were.
  Stored in `games/<game>/ledger.json` (local).

Tests: `node tests/siege.test.js`.
