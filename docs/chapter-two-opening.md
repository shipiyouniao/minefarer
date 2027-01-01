# Chapter Two · A night in Reedhaven

Cross the western pass after the Northwest Bastion. The traveler wakes up in the same room for once. Nia has fallen asleep on the quilt. Getting the corner out from under her elbow costs them a piece of blue lining.

![Nia finds a patch at the inn](screenshots/reedhaven-quilt.jpg)

## Breakfast at the pier

The choice before leaving Lanternrest changes the next morning. A reload before the conversation ends restores the same outcome. Returning to Nia afterward gives a short exchange about the pier or the patched quilt.

| At the pass                            | The next morning                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Send Toma’s letter                     | He finishes his first shift at the yard and orders two buns out of habit.                         |
| Send supper                            | His cart comes up the slope with a bowl to return and a note from Lumi.                           |
| Rescue Toma without sending the letter | The mail carrier brings half a wheel on the back of an envelope. Turn it over for the other half. |
| Cross before the rescue                | The kitchen is closed while Toma recovers. The ferrymistress has a sack of flour to carry home.   |

![Toma at the breakfast stall](screenshots/reedhaven-breakfast.jpg)

## Following the ferry lead

A leaf drifts back upstream beneath the lamps. Follow it into [Reed Channels](chapter-two-reed-channels.md), the first of five exploration stages. [The chapter guide](chapter-two-finale.md) follows the route through White Sail Light, including the optional rescue and the lasting fate of the old ferry.

Visit the lantern on the pier to open Recollection. The moths that light the children’s lanterns gather around the traveler as Nia tries to find the same bend in the road twice. Only the first conversation at the lantern unlocks it. Crossing back to the forest preserves the camp inventory, loadout, quest state and saved departures.

![Recollection at the pier](screenshots/reedhaven-lantern.jpg)

## Recollection preparation

The lantern opens a dedicated preparation screen. It uses the existing five difficulty choices, a fixed departure dock, illustrated checkboxes and the current shared loadout. Equipment and profession changes remain in the camp's existing service screens.

| Selection                                | Unlock                      | Behavior                                                                      |
| ---------------------------------------- | --------------------------- | ----------------------------------------------------------------------------- |
| Minesweeper                              | Available with the lantern  | Fresh dungeon terrain and distant reachable stairs.                           |
| Relays                                   | Clear the tower relay stage | Solve 2–5 distributed controls and switch them all off to release the exit.   |
| Power routing                            | Clear the ridge observatory | Route a generated network of 2–4 selectors to its required terminal consoles. |
| Tidal sluices                            | Clear Reed Channels         | Moving banks and generated networks.                                          |
| River routes                             | Clear Pressure Cove         | Continuous voyages between berths.                                            |
| Island bridges                           | Clear Broken Causeway       | Plank crossings on generated islands.                                         |
| Eight guardians including the Tidekeeper | Light the lantern           | Eligible for the boss pool.                                                   |
| Wreckback Crab                           | Record the victory          | Eligible after the optional rescue or a recorded encounter victory.           |

At least one exploration family and one boss must be selected. Locked entries are visible but cannot be checked. Difficulty continues to set board size, mine density, floor count, boss checkpoints and reward multiplier through the existing tables. This release does not add a boss-free setting or alter shop prices.

The selected families are shuffled into a seeded rotation. All selected entries can recur; entries outside the selected pool cannot appear. The departure stores canonical copies of both pools with the seed, difficulty and loadout. Reloading rebuilds the same terrain and replays the same accepted actions. Camp configuration cannot edit an active departure.

## Generated mechanisms and combat

Mechanism floors begin with the existing connected dungeon generator. Every control occupies a reachable numbered cell, avoiding the entrance, stairs and wall-adjacent clue ambiguities. Counts, positions, power dependencies and terminal targets vary with the seed. Controls spread across the minefield. If a control occupies a treasure location, the chest is relocated to another reachable cell; mine counts and the three-chest budget stay intact.

Relay counts scale within a randomized range for the board size. Power networks grow as acyclic trees or two independent circuits; at least one selector has an upstream dependency. Every selector's A and B branches lead to a child or a required terminal. Readings persist after switching branches. All approach routes stay traversable, so changing a selection cannot trap the player away from its controls. Terrain is accepted only if the entire generated objective set fits, including the bounded, seed-varying fallback. [Randomness checks](recollection-randomness.md) record the construction rules and reproducible sample audit.

Relays and power routing use the same pure transitions, readiness checks, movement, artwork and animations as Campaign. The exit condition depends on operating the mechanisms, rather than merely placing flags. The generator checks physical accessibility; it does not promise that every random board has a complete deduction-only solution.

Boss checkpoints use the selected boss pool. Ordinary-floor relay, power and rail state is removed before constructing a tactical arena. Combat equipment, relics, vitality, milestones and extraction use the existing expedition implementation. Recollection has no boss arrival dialogue or dialogue replay button; tactical help and the interactive battle lesson remain available.

The lantern animates when starting a memory. The departure is saved before that animation, so closing or reloading during ignition resumes the accepted run. Returning from a completed or extracted memory opens preparation; leaving preparation restores the same physical camp position.

## Existing players

An already running expedition remains in its existing slot. The lantern offers to resume it and requires completing or extracting it before starting a configured Recollection. Campaign attempts stay independent. Recorded boss victories preserve veteran access to the existing roster.

The temporary expedition link and old preparation UI have been removed. The lantern is the camp entrance to Recollection. Existing direct expedition URLs continue to open the original playable session.

## Validation

`tests/recollection.test.ts` covers the camp gate and return routes, resident-safe paths, preserved journals, finite unlock pools, exact replay, mechanism completion over all five sizes and isolation of the boss arenas. Existing atlas and portal tests also cover the new camp.

`tests/browser/recollection.mjs` exercises real doorway and lantern clicks, the voiced exchanges, difficulty and pool selection, empty-selection prevention, start/reload/extraction, returning to the regional camp and map location at 390, 1440 and 3840 pixels across Chinese, English and Japanese. It checks image decoding and layout overflow. Accepted-action fixtures reach mechanism floors two and four: their objectives and illustrated help name the actual mechanism, never an authored campaign floor or a nonexistent collectible. Relay-gated stairs retain the shared closed-door artwork. The standard TypeScript 7 and legacy compiler suites and complete pipeline A/B checks still apply.

See [the artwork record](recollection-artwork.md) for generated assets and prompts. Further story stages should build from the ferry lead without turning the new camp into a list of repeated collection errands.

The current arrival and breakfast stills above come from the WebGL build. `tests/post-cart.test.ts` checks all six letter states and `tests/browser/recollection.mjs` checks the breakfast reload, talking to Nia again, and lighting the lantern in three languages.
