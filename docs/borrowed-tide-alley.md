# Borrowed Tide Alley

After [Broken Causeway](chapter-two-broken-causeway.md), follow **The last two skiffs** to the northeast landing at the Intake Steps. Nia recognizes the boatman before he recognizes the boot in her hands. Sander needs the mill working again, and two skiffs still lie in the path of the sluice. The Wreckback Crab side quest can wait.

![The terraced quays, boatyard, workshop and mill in the overhead view](screenshots/borrowed-lane.jpg)

## Crossing the docks

The fourth main exploration stage of Chapter Two spans a single 39 × 29 chart. Seven elevations connect the low quay, the dry dock and the mill walk. A short plank fits two water squares between level shores. Read the numbers on each bank before stepping off a bridge. Recover the plank at either end to carry it to another crossing.

Visit the mooring posts in either order. The boats leave as you reach them. Once both are clear, Xiaoman lends a long plank at her shed. The last crossing spans four water squares. Four caches are optional. Choosing bridge recovery returns the traveler and the short plank to the start, puts the loan back at the shed and preserves released boats, collected treasure and revealed clues.

![Nia and Sander at the landing](screenshots/borrowed-lane-cast.jpg)

The camera cuts to the speakers during conversations, then returns to the previous framing. The stage uses the existing bridge rules in a fixed story layout. Randomized bridge floors remain available through the Broken Causeway unlock in Recollection. Finish the conversation at the mill walk to open [Inside the Waterwheel](chapter-two-finale.md).

## Verification

- `tests/borrowed-lane.test.ts` checks terrain, landings, progression and recovery. The two walkthroughs use revealed clues and legal moves, finish without damage and take different routes.
- `tests/fresh-journey.test.ts` reaches the mill from a fresh save and continues to the optional wreck.
- `tests/browser/borrowed-lane.mjs` runs the entry and settlement in Chromium. It checks English and Japanese encounters, phone controls, a reload with the long bridge in place and the Chinese ending. Set `GAME_URL`, `PLAYWRIGHT_MODULE` and `BROWSER_CHANNEL` as in the other browser checks after compiling the tests.

Both screenshots come from the local WebGL build with Chinese UI and reduced motion enabled.
