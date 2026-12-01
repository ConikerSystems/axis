# Axis & Allies 1942 Second Edition — standard rules reference

Checked against the official 1942 Second Edition rulebook (Joe's PDF, 2026-11-30).

This is what the game engine (`static/js/engine.js`, `static/js/combat.js`) and the
position analyzer (`tools/analyze.js`) apply. It is a working summary in our own words, not
the rulebook. **The analyzer always uses these standard rules.** The app's house rules
(USA Super Bomber / Super Fighter, Hard-AI income bonus, closed Turkish straits, SBR
interceptors, total victory) are switched off there whatever a game's settings say.

## Units

Combat values are rolled on one six-sided die. A unit **hits on a roll equal to or less than
its value**, so a value of 3 hits on 1, 2 or 3: a 3/6 = 50% chance.

| Unit | Cost | Attack | Defense | Move | Hits to kill | Notes |
|---|--:|--:|--:|--:|--:|---|
| Infantry | 3 | 1 | 2 | 1 | 1 | Attacks at **2** when paired one-for-one with an artillery |
| Artillery | 4 | 2 | 2 | 1 | 1 | Raises one attacking infantry to 2 |
| Tank | 6 | 3 | 3 | 2 | 1 | Blitz: can move through an empty enemy territory, capturing it, and on |
| AA gun (AAA) | 5 | — | — | 1 | 1 | Before land combat, fires at attacking aircraft: one die per plane, up to 3 per gun, **hits on a 1**. Never fires otherwise. Moves only in noncombat |
| Fighter | 10 | 3 | 4 | 4 | 1 | Can land on a carrier (2 per carrier) |
| Bomber | 12 | 4 | 1 | 6 | 1 | Strategic bombing raids on factories |
| Submarine | 6 | 2 | 1 | 2 | 1 | Surprise strike; hits only ships; can't be hit by planes unless the attacker has a destroyer |
| Destroyer | 8 | 2 | 2 | 2 | 1 | Cancels enemy subs' surprise strike, submerge and move-through; lets your planes hit subs |
| Cruiser | 12 | 3 | 3 | 2 | 1 | Shore bombardment at 3 |
| Aircraft carrier | 14 | 1 | 2 | 2 | 1 | Carries 2 fighters; its fighters defend with it |
| Battleship | 20 | 4 | 4 | 2 | **2** | First hit only damages it (free hit); shore bombardment at 4; repaired at the end of the turn |
| Transport | 7 | 0 | 0 | 2 | 1 | Carries one land unit of any kind **plus** one infantry. Never fights; taken as a casualty only when nothing else is left; alone it is defenseless and sinks automatically |
| Industrial complex | 15 | — | — | — | — | Builds up to the territory's IPC value per turn, minus damage |

**Expected hits per round** = sum of (value ÷ 6) over every unit. 3 infantry and 1 artillery
attacking = 1 supported infantry at 2 + 2 infantry at 1 + 1 artillery at 2 → 2/6 + 2/6 + 2/6
= **1.0 hit per round**. Defending, the same four units are 4 × 2/6 = **1.33**. The analyzer
prints this arithmetic for every battle, then simulates the whole battle thousands of times
because the averages alone can't give win odds.

## Turn order and phases

Order of play: **Soviet Union → Germany → United Kingdom → Japan → United States**, then the
round ends. Each power's turn:

1. **Purchase** (and repair factory damage, 1 IPC per point). Units are paid for now and
   placed at the end of the turn. A power whose capital is captured can't buy.
2. **Combat move**: everything that attacks moves now. Land units must end in an enemy
   territory (tanks may blitz through empty ones). Planes must be able to reach a friendly
   landing spot afterwards. Transports load and declare amphibious assaults.
3. **Conduct combat**, in this order: strategic bombing raids, then sea battles (including
   the sea zones amphibious assaults launch from), then land battles.
4. **Noncombat move**: units that didn't fight may move. Planes land: never in a territory
   captured this turn, and fighters at sea only on a carrier with room.
5. **Mobilize**: place what you bought at factories you held since the start of the turn.
   Ships go in a sea zone next to the factory.
6. **Collect income**: the IPC value of your territories, if your capital is still yours.

## Combat sequence (each round)

1. **AA fire** (first round of a land battle only, if the defender has AA guns and you
   attack with planes).
2. **Shore bombardment** (first round of an amphibious assault only): each cruiser (3) or
   battleship (4) in the sea zone the troops land from fires once. No more ships than land
   units landing. A sea battle in that zone cancels bombardment.
3. **Submarine surprise strike**: subs whose enemy has no destroyer fire first. Ships they
   sink are removed without firing back. Both sides' subs fire in this step, so a sub sunk
   by the other side's strike still fires. A sub may submerge instead.
4. **Attacker fires**, then **defender fires**. Defender casualties still fire back this
   round. Hits are assigned by the side that takes them, subject to:
   - sub hits go only to ships;
   - plane hits can't go to subs unless the planes' side has a destroyer in the battle;
   - a battleship's first hit only damages it;
   - transports are chosen last.
5. **Attacker presses on or retreats**: everything to one territory or sea zone it came
   from. Troops landed from the sea can't retreat.

A land battle captures the territory only if at least one attacking **land** unit survives.
Planes alone can destroy defenders but never take ground.

## Special rules the analyzer applies

- **Liberation:** retaking a territory that originally belonged to an ally returns it to that
  ally, if the ally's capital is free.
- **Capital capture:** the attacker takes the whole bank of the power whose capital falls.
- **Canals:** Suez (Egypt + Trans-Jordan) and Panama (Central America). Ships pass only if your
  side held both canal territories at the start of your turn.
- **Strategic bombing:** only plain bombers. The **factory itself** has built-in air defense
  and rolls one die against **every** bomber raiding it; each 1 shoots one down. AA guns in
  the territory do **not** fire at a raid (rulebook p.14 and p.24). Each surviving bomber rolls
  one die of damage. A factory's damage is capped at twice the territory's IPC value. Damage
  cuts what the factory can build. Escort and interceptor fighters are an optional rule, off.
- **Victory:** at the end of a full round (after the US turn), the Axis win with **9** of the
  13 victory cities, the Allies with **10**. At the start the Axis hold 6 and the Allies 7.

## Known simplifications (engine)

- Shore bombardment ships are counted per battle, not per sea zone.
- Allied fighters may land on any friendly carrier with room (the rulebook's owner-only cases
  are not distinguished).

## Rules points fixed on 2026-11-30 (v1.16.1 – v1.16.3)

- (v1.16.3) Bombing raids: the factory's own air defense fires one die per bomber; AA guns
  don't fire at raids. The app had this backwards since v1.9.1.
- (v1.16.3) A territory holding only AA guns: the guns fire at attacking planes, then are
  destroyed automatically (rulebook p.16, p.25). No dice needed to remove them.
- (v1.16.2) When an attacker's hits came in two kinds (sub + normal, air + normal), a later
  batch could be wasted on a unit already on the casualty strip.

- Land units aboard a transport attacked at sea used to defend at their land values and
  absorb hits. They are cargo: they never fight at sea and are lost with the transport.
- A defending submarine sunk by the attacker's surprise strike now still fires its own
  surprise strike, since both sides fire in the same step.
