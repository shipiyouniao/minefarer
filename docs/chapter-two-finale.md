# Chapter Two · The last cart

At the old ferry, the boats sit high and dry. Sander knows what is holding the water back. Mel has spent the night bracing a chain with her tail. Xiaoman has a new boat in the yard below the sluice, and the traveler has promised her that it will stay dry.

## Through the valley

Finish the Northwest Bastion, enter Reedhaven and follow the old ferry lead. The last two stages open at the Intake Steps. The side trip to Driftwood Bank is optional.

| Stop                                              | What changes                                                                                      | First visit estimate |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------- |
| [Reed Channels](chapter-two-reed-channels.md)     | Hold one bank steady while the other shifts. Reopen the crossing to the ferry.                    | 15–25 min            |
| [Pressure Cove](chapter-two-pressure-cove.md)     | Chart a continuous run between berths. The bell at Driftwood Bank becomes audible.                | 15–25 min            |
| [Broken Causeway](chapter-two-broken-causeway.md) | Recover and reuse planks to cross three islands and reach the Intake Steps.                       | 20–35 min            |
| [Borrowed Tide Alley](borrowed-tide-alley.md)     | Free both skiffs and borrow Xiaoman’s long plank to reach the paddles.                            | 15–25 min            |
| Inside the Waterwheel                             | Pull six gate pins and lift the chain. The water finds a forgotten ditch.                         | 20–35 min            |
| White Sail Light and Reedhaven                    | Break both armor sections, recover the boat and meet Nia for the last cart.                       | 15–25 min            |
| [A Bell on the Water](sunken-bell-cove.md)        | Dispatch four fleets and recover the bell from the Wreckback Crab. Decide who gets the old ferry. | 25–45 min extra      |

These are planning estimates. First-time players still need to judge the pacing, the upper gallery and the clock at the lighthouse.

## Inside the Waterwheel

Finish the conversation on the mill walk, then look east at the Intake Steps. The lower gallery stretches across 29 × 23 squares. Turning the axle holds one bank still and moves the other sideways. A pulled pin stays out. Upstairs, the wheel drives water along the length of a 33 × 27 gallery. The two smaller selectors share the axle. Read the numbers again after each turn, especially near the far end of a channel.

Press **V** for an overhead view and **F** to center the traveler. A reload restores the floor, moving lanes, flags and pulled pins. The first clear pays 320 coins.

![Upper gallery with the axle and its two banks](screenshots/white-sail-mill.jpg)

## White Sail Light

Follow the flood to the dark beacon southeast of the Intake Steps. The [Tidekeeper](tidekeeper.md) fights on a fixed 13 × 11 chart with 24 mines. End a turn or let the 45-second clock run down. Every third turn the water rises. An anchor covering the exposed core sends the wave back into the breastplate. The second section needs another countercurrent.

The first clear pays 480 coins, relights the beacon and restores the crossing at the old ferry. The field guide records the victory. **A weight lifted** pays 100 coins once across the campaign and Recollection. The lantern keeps its randomized tide boards and boss arenas. Playing a memory leaves the campaign, the boat and its owners alone.

![The Tidekeeper and the covered squares around its core](screenshots/white-sail-boss.jpg)

## The last cart

The traveler got the mines right and missed the drainage ditch. Xiaoman hands over a scraper. The two of them spend the night digging the new boat out of the mud. By morning the duke’s coach has gone.

Speak to Nia in Reedhaven. You can stay and finish errands. Boarding the cart commits the outcome when the closing conversation ends.

- Give the old ferry to the ferrymistress and she saves two seats on the first crossing. Take the first bell to the post.
- Give it to the school and the children draw seven window bunks. Visit the loft for the sails.
- Leave the question open and the timber yard buys the old ferry. Nia warns you before you leave. You can still rescue the missing crew and earn the Pilot Bell afterward. The sale stands.

The chapter ends with the geese and Nia’s question on the road to Windmill Heights. Free exploration remains open. Windmill Heights is the next chapter.

![The traveler, Xiaoman and Nia by the goose cart](screenshots/white-sail-cart.jpg)

## Reproducing the checks

- `tests/fresh-journey.test.ts` follows a new save through both chapters and returns for the optional wreck.
- `tests/white-sail.test.ts` plays from visible clues, reloads after controls and countercurrents, checks first-clear payouts and verifies the ferry outcomes.
- `tests/browser/white-sail.mjs` uses the compiled game in Chromium. It covers English, Japanese and Chinese, a narrow touch viewport, interrupted scenes, settlement, declining the cart and reloading after departure. Use the same GAME_URL, PLAYWRIGHT_MODULE and BROWSER_CHANNEL as the other browser tests.
