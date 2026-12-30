# Defense profile (A&A 1942 Online ▸ Settings)

The app removes Joe's losses by this profile, automatically, on the enemy's turn. **He gets no say once
the attack starts, so the profile must be right before he ends his own turn** (Joe, 2026-12-30). He can
change it at any time before that, for all his powers together or per country.

## What each setting does
Wording from the app's own tooltips (Joe's screenshots, 2026-12-30), then what it means for us.

| Setting | What the app says or does | Use |
|---|---|---|
| **Order** (land list, sea list) | Losses come off from 1 down. The two lists are separate. | See below |
| **Submarine: submerge lone defenders** | Subs alone in the zone dive instead of fighting. Only if no destroyer attacks, or once the attacking destroyers are dead. | ON |
| **Submarine: submerge defenders with fleet** | The same, for subs defending with a fleet: they leave the battle and the other ships fight on without them. | OFF: we want the subs as the first losses |
| **Destroyer: destroy last when subs present** | "Preserves the last destroyer to allow aircraft to hit enemy submarines and prevent them from submerging, regardless of position in the order of loss." It saves ONE destroyer, not all. | Close call: run the tool |
| **Battleship: take single hit first** | Each battleship takes its free first hit before any unit is lost. | ON |
| **AA: destroy 2nd last** | AA is kept until one other unit is left (read from the label; no tooltip seen). | OFF: AA has already fired, so losing it first keeps infantry shooting |

## Who can take which hit at sea
- Enemy **plane** hits cannot land on our subs unless the enemy has a destroyer in the battle. They go to the
  destroyers, then the fighters. Subs first in the list does not protect the planes from planes.
- Enemy **sub** hits cannot land on planes. Enemy **ship** hits can land on anything.
- Our fighters can hit enemy subs only while we have a destroyer.
- A fighter whose carrier sinks must land one space away on friendly land or a deck, after all the attacker's
  battles, or it is lost. The same turn's land attack can take that land first.

## Current profile: "JVC Axis" (Germany and Japan)
- Sea: submarine, destroyer, **fighter, carrier**, cruiser, bomber, battleship, transport. Fighters went ahead of
  carriers on 2026-12-30, so no fighter is left without a deck. (A bomber never defends at sea.)
- Land: AA, infantry, artillery, bomber, tank, fighter.

## Every turn a fleet of Joe's can be attacked
Before he ends the turn, run the likely attack through every setting and tell him the one to use:

    node tools/profile.js "1 bb 6 sub 3 ftr 1 bomber" "2 bb 2 cv 2 dd 7 sub 4 ftr"          # --land if a landing spot will hold

Check it again when the enemy adds a destroyer (it can then hit our subs, and stops them diving). First case, sz64
on US14: this profile lost 48 IPC, carriers first 73, submerging with the fleet 88 and a 58% hold.
