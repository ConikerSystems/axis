# HANDOFF — Axis 1942

_Updated: 2026-11-30 (v1.16.3 — checked against the official rulebook; Load a game position)_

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

## v1.15.6 (2026-08-04) — security hardening + relay repo de-hardcoded
- **Online play is OFF by default** and gated: the two 🌐 home buttons are grayed/locked
  (solo & hotseat unaffected); a tap explains what it needs (a **private** relay repo — not
  public — + a scoped token) and the risk. Admin has an enable toggle; accepting an invite
  opts in automatically. Runs on **free GitHub** — the app site stays a public GitHub Pages
  repo (Pages needs public on free; nothing secret is committed), and online play uses a
  **separate private** relay repo.
- **No relay account is hardcoded anymore.** `DEFAULT_REPO` in `online.js` is now empty; the
  host enters their own **`owner/repo`** in Online Setup (stored in config, shared via the
  invite `&r=`). This keeps any specific relay account out of the public source. Earlier notes
  below mention a specific account — that is no longer baked into the code.
- **XSS hardening + CSP:** all user/opponent-controlled strings (titles, names, ids, summary,
  log) are HTML-escaped before `innerHTML`; a Content-Security-Policy meta blocks inline-script
  execution and limits network to self + `api.github.com`; invite-link params (id/repo/token)
  are validated at the entry point. See `LEARNINGS.md` for the reusable write-up.

## v1.15.5 (2026-08-04) — enforce carrier deck limit (2 fighters)
Stops a carrier from being offered to more fighters than its two-fighter deck holds.
- **`combat.js`**: new `_seaLandingRoom(power, zone, excludeId)` = open deck slots minus
  fighters already waiting (unseated) in the zone. `airLandingSpots` and `strandedAir` use it,
  so a 3rd fighter isn't offered a slot two others already claimed.
- **`combat.js`**: `airCanLandAfter` now requires an **open** deck (`carrierFighters < 2`) —
  fixes a latent bug where `if (unitsAt(...))` on an array was always truthy, letting a fighter
  attack when its only "landing" was a full (or nonexistent) carrier.
- **`engine.js`**: carrier placement seats only up to remaining deck room.
- **Tests:** `tests/engine.test.js` (+4) — 3rd-fighter-lost, room accounting, no-offer of a full
  deck, airCanLandAfter full-carrier.

## v1.15.4 (2026-08-04) — fighters land on a carrier bought this round
Any power's fighter may now end noncombat over a sea zone where a **just-purchased carrier**
will be placed, and land on it when it mobilizes (rulebook p.16). Applies to super fighters too
(they're the `fighter` type). Combat-move eligibility (`airCanLandAfter`) already allowed the
attack; this fills in the landing resolution:
- **`engine.js`**: `_pendingCarrierZone(power, zone)` — bought a carrier + zone borders an owned
  factory. `place()` seats waiting friendly fighters when a carrier is placed. `endMobilize()`
  sweeps any fighter left with no deck (lost at sea).
- **`combat.js`**: `endNoncombatMove` lets a fighter wait over a pending-carrier zone instead of
  crashing; `strandedAir` no longer false-warns for it.
- **Tests:** `tests/engine.test.js` (+4) — waits-and-lands, super-fighter variant, no-carrier
  still-lost, bought-but-not-placed lost.

## v1.15.3 (2026-08-04) — Super Fighter upgrade + AI awareness
Makes the fighter buff a proper **upgrade** (parity with the Super Bomber) and teaches the AI.
- **Super Fighter** (`engine.js`): US fighters now carry a `u.super` flag. Set on spawn (so
  starting + newly built US fighters are super immediately) **and** at the US turn start,
  where the existing fleet is upgraded uniformly — every US bomber → super bomber (type swap)
  and every US fighter → super fighter — so a pre-existing air arm all becomes super at once.
- **Stats** (`combat.js`): `pip()` now keys off `u.super` (self-describing) instead of an
  option lookup — a super fighter attacks *and* defends at 6.
- **AI awareness** (`ai.js`): the battle estimator `punch()` counts a super fighter as 6/6,
  so the AI values, attacks, and defends with buffed US fighters correctly.
- **Board** (`board.js`): super fighters are grouped/labelled **"Super Fighter"** (same way
  the Super Bomber surfaces its name; both share their base silhouette).
- **Tests:** `tests/superbomber.test.js` (16) — +upgrade-at-turn, +super-on-spawn/never-allied.

## v1.15.2 (2026-08-04) — USA Super Bomber mode buffs
When the **USA Super Bomber** option is on, the whole US air arm is stronger:
- **Super Bomber** (`engine.js`): **move 24** (reaches anywhere on the map), **cost 12**
  with its carried infantry (man) included — same price as a plain bomber, so the
  bomber→super-bomber upgrade is now free. Strike/immunity behavior unchanged.
- **US fighters** (`combat.js`): attack **and** defense of **6** (a guaranteed d6 hit) via
  a `pip()` override — only US fighters, only while the option is on. All other powers'
  fighters, and US fighters with the option off, are unchanged (still 3/4).
- **Tests:** `tests/superbomber.test.js` (14) — updated stats/upgrade assertions + two new
  fighter cases (buffed hit on a 6 with the option on; ordinary miss with it off).

## v1.10.1 (2026-08-03) — modal scroll fix + delete local games
- **Modal scroll fix** (`style.css`): `.modal-body` now `flex:1 1 auto; min-height:0` so tall
  modals (e.g. Admin) scroll instead of clipping — the Admin Super Bomber toggle was
  unreachable on short screens.
- **Delete local games**: in-game **⚙ Menu → 🗑 DELETE GAME** (non-online) and a home-screen
  **🗑 DELETE SAVED GAME** button (shown when an autosave exists) clear the local save.
  Online games unchanged (🌐 MY ONLINE GAMES → DELETE, or in-game CANCEL GAME for both).

## v1.10.0 (2026-08-03) — USA Super Bomber (Admin experimental)
Opt-in super unit, **off by default**, fully backward-compatible (all existing tests +
smoke unchanged). Enable in **⚙ Admin → USA Super Bomber**, then tick the option at game
setup (hotseat or online).
- **Unit** (`engine.js`): `superbomber` — cost **15**, move **8**, atk 4 / def 1, air; carries
  a man. Replaces the US bomber in the purchase list; existing US bombers upgrade for +3
  (`upgradeBomber`). Option `superBomber` lives in `game.options` (serialized → syncs online).
- **Combat** (`combat.js`): a `superStrike` step runs after AA (so AA/fighter-soak resolves
  first). Each attacking super bomber rolls once — any die **≤4** annihilates every enemy unit
  at the target **and** the industrial complex (land or sea); on land the carried man drops in
  to **seize** the territory. A miss (>4) is clean — the bomber flies home. Undefended enemy
  territory: `resolveUnopposed` drops the man to seize it. Super bombers never fire in normal
  rounds and can still run strategic bombing.
- **UI**: purchase panel swap + upgrade control; Admin toggle (`axis.admin.superBomber`);
  new-game option row; names/glyph/icon (shares the bomber silhouette); SBR button accepts it.
- **Tests:** `tests/superbomber.test.js` (10) — stats, upgrade, strike hit/miss, AA shoot-down,
  fighter soak, sea, undefended seize. Browser-tested end-to-end (admin → setup → US purchase).

## v1.9.7–1.9.8 (2026-08-02) — relay moved to a dedicated throwaway account (<your-relay-account>/<relay-repo>)

## v1.9.7–1.9.8 (2026-08-02) — relay moved to a dedicated throwaway account
- _(superseded in v1.15.x — `DEFAULT_REPO` is now empty; the relay repo is entered in Online Setup, not hardcoded.)_ Historically the relay repo lived on a dedicated throwaway account. The online-play relay now
  lives on a separate, valueless GitHub account that owns *only* the games repo — so a
  worst-case token leak (or a mis-scoped token) touches nothing of value on the main
  `ConikerSystems` account. This is the zero-human-error guarantee from the analysis below.
- `Online.defaultRepo` is now exported; the invite-link `&r=` check in `ui.js` compares
  against it instead of a hardcoded string (so the relay owner only has to change in one
  place).
- **The host token must be created under the `<your-relay-account>` account**, scoped to
  `<your-relay-account>/<relay-repo>`, Contents R/W only. Online play only — local hotseat / vs-AI
  games never touch GitHub.

### Online-play setup — recorded facts (for future sessions)
- **Relay repo:** `<your-relay-account>/<relay-repo>` (private) on Joe's dedicated/throwaway GitHub
  account — holds only `games/<id>.json`, nothing of value.
- **Host token:** fine-grained PAT named **`axis_multiplayer`**, made under the
  `<your-relay-account>` account, scoped to that one repo. Permissions: **Contents: Read and
  write** + **Metadata: Read-only** (auto). Nothing else.
- **Token expires: 2027-08-02.** ⏰ Before then, regenerate a new fine-grained token the
  same way and re-paste it into the app's Online Setup, or online play stops (the app
  will reject the expired token with a 401). Local games are unaffected.
- The token value is **never** stored in this repo — it lives only in Joe's password
  manager and in `localStorage` on the host device. Do not commit it anywhere.

## v1.9.4–1.9.6 (2026-08-02) — near-real-time multiplayer + token lockdown

**v1.9.4 — live spectating (Option A from MULTIPLAYER-EVAL).** Two-player "Play by
GitHub" now feels near-live over the existing relay, no new infra:
- `online.js`: `startSpectating`/`stopSpectating`/`isSpectating` — a continuous ~4s
  poller that fires for **every** new file sha (advances the known sha internally),
  alongside the unchanged turn-handoff `startPolling`.
- `ui.js`: the active player publishes a snapshot at **each phase boundary**
  (`pushSpectate`; `turnSeat` stays theirs), and the old "WAITING" screen became
  "WATCHING" — it mirrors the opponent's in-progress board move-by-move and
  auto-unlocks when the baton (`turnSeat`) flips. CAS on the file sha unchanged.

**v1.9.5–1.9.6 — token can never expose the account.** The invite link a host texts
carries their GitHub token, so the app now hard-locks what token it will store:
- **Only fine-grained tokens** (`github_pat_…`) are accepted. Classic/OAuth tokens
  (`ghp_…`, account-wide) are **rejected outright — no override** (`openOnlineSetup`).
- **Server-confirmed** defense in depth: `Online.tokenScopes()` reads GitHub's
  `X-OAuth-Scopes` header; if the token reports any account-wide (classic) scopes it's
  refused and the bad token is cleared from storage.
- Online Setup now shows the **full numbered token steps** in-app (repo-only, contents
  R/W only, "do NOT choose All repositories").

### How to make the host token (give this to anyone hosting)
1. GitHub → avatar → **Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token** (or tap "COPY GITHUB TOKEN-PAGE LINK" in
   Online Setup).
2. Name it (e.g. **axis-relay**), set an expiry.
3. **Resource owner:** the **<your-relay-account>** account · **Repository access → Only select
   repositories → `axis`** (never "All repositories"). Sign into GitHub as that
   account (not ConikerSystems) when creating the token.
4. **Permissions → Repository → Contents → Read and write.** Everything else "No access."
5. Generate → copy (`github_pat_…`) → paste into Online Setup.

### Security analysis — separate repo vs separate account (requested)
- **The real lock is GitHub's server-side token scoping.** A fine-grained token limited
  to `axis-multiplayer` + Contents-only literally cannot read/write any other repo, or touch
  settings/billing/secrets/repo-deletion. GitHub enforces this — not our code.
- **A separate *repo* (same account) adds NO security** when the token is fine-grained
  and repo-scoped: such a token already can't see any other repo. It would only matter
  against a broad token, which the app now refuses anyway.
- **A separate *account* is the only thing that adds isolation.** A throwaway free GitHub
  account (e.g. `coniker-games`) that owns *only* `axis-multiplayer` means even a worst-case
  leak — or a mis-created "All repositories" token — touches a valueless account, never
  the main one. Cost: manage one extra free account; point `DEFAULT_REPO` in `online.js`
  at `<newaccount>/<relay-repo>`. **Recommended if you want a zero-human-error guarantee.**
  ✅ **Done (v1.9.7–1.9.8)** — relay originally moved to a dedicated throwaway account.
  🔁 **Updated (v1.15.6)** — `DEFAULT_REPO` is now **empty**: the relay repo is entered by the
  host in Online Setup (stored in config, shared via the invite link), so **no specific account
  is baked into the public source**. Whatever repo you use, the token must be fine-grained and
  scoped to **only** that one repo (Contents read/write), so a leak can't touch anything else.
  (Fine-grained PATs scope by the repo's internal ID, not its name, so renaming a repo doesn't
  invalidate an existing token; a different repo/account or an expired token needs a new one.)

## Older sessions (v1.1–v1.9.3)
Moved verbatim to [HANDOFF_ARCHIVE.md](HANDOFF_ARCHIVE.md). None hold open items.

## Where things stand
A **complete, playable** digital edition of Axis & Allies 1942 Second Edition as an
installable PWA. Engine, combat resolver, AI opponent, SVG board, and full UI are built
and verified. **Current version: v1.16.3** (`static/js/version.js`; `sw.js` cache `axis-v61`),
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
  `node tests/ai-amphib.test.js`, `node tests/analyzer.test.js`, `node tests/smoke.test.js`.
  Run all five before deploy
  (`tests/online.test.js` is manual; it needs a network token). Node 26.8.2 is installed on
  the Mac (Homebrew, 2026-09-15): all offline suites pass there (72 / 16 / 12 / 11 / smoke OK),
  and `.claude/source.json` `"test"` runs them as the autosave gate.
- Analyze a real game: `node tools/analyze.js games/<name>/position.json` (see
  `tools/analyzer/README.md` for the position and battle formats).
- Regenerate board data: clone `github.com/triplea-maps/world_war_ii_v5_1942`, then
  `node tools/convert-triplea.js <that repo>`.

## Next steps
0. **Joe's live game (Allies vs his brother):** he is sending screenshots. Transcribe into
   `games/<name>/position.json`, run `node tools/analyze.js`, report the math + odds +
   recommended purchase / attacks / noncombat defense. Ask him to confirm anything a
   screenshot can't show (bank IPCs, cargo aboard transports, whose turn and phase).
1. Next AI gap: strategic bombing raids (the AI never bombs).
2. On iPad Safari: open the Pages URL → Share → Add to Home Screen. Use the in-app 🔄
   Update button after future deploys.
3. Playtest; gather feedback via the in-app button.
