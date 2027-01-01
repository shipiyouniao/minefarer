![Minefarer — a traveler and guide arriving at Lanternrest](public/assets/story/camp-banner.png)

# Minefarer

**A Minesweeper adventure · A TypeScript 7 experiment**

**[Play in your browser →](https://shipiyouniao.github.io/minefarer/)** · [Development preview](https://shipiyouniao.github.io/minefarer/dev/) · [Roadmap II](https://github.com/shipiyouniao/minefarer/issues/55) · [Contributing](CONTRIBUTING.md)

## Adventure on the development preview

[Start the WebGL trial](https://shipiyouniao.github.io/minefarer/dev/?page=story&lang=en) with a fresh adventure save. The trial leaves previous saves intact. The prologue, both current regions, 14 campaign stages (39 floors), Recollection and all nine boss families now use the same 3D field. Each boss has its own entrance, attack cues and defeat effects. Reduced motion keeps the tactical cues visible.

All nine guardians take their turn after 30–45 seconds. You can end the turn early. Dialogue, lessons, pause and background tabs suspend the clock. At one third of your health or below, the combat score brings in a synchronized percussion layer. Both regions have their own exploration music.

## What you can play

**Story campaign.** Start with the [prologue](docs/prologue.md), explore with Lumi and reach Lanternrest. Chapter One includes five main exploration stages, a boss stage and the independent [old-mine rescue](docs/quarry-rescue.md). Repair routes, rescue Nia, investigate the observatory and waterway, and reopen the western pass. Each stage has three authored floors and its own resumable attempt. An optional conversation points toward the quarry rescue after the first stage; hearing it is not an access or reward gate.

**Chapter Two.** Updates land on the development preview before milestone releases. Cross into [Reedbank Camp](docs/chapter-two-opening.md), then investigate the stopped ferry through **[Reed Channels](docs/chapter-two-reed-channels.md)**, where sluices control broad-bank tidal movement. **[Pressure Cove](docs/chapter-two-pressure-cove.md)** combines Minesweeper with continuous sailing routes. **[Broken Causeway](docs/chapter-two-broken-causeway.md)** continues across three authored island maps: carry and recover short/long planks, deduce safe landings and connect a route upstream. Clearing each stage unlocks its independently generated counterpart in Recollection. **[Borrowed Tide Alley](docs/borrowed-tide-alley.md)** opens at the Intake Steps. Take either route through terraced docks and get two skiffs clear before borrowing a long plank from Xiaoman. The optional **[A Bell on the Water](docs/sunken-bell-cove.md)** side story adds Driftwood Bank, four escalating boat-dispatch puzzles, a Minesweeper-based Wreckback Crab encounter, permanent Pilot Bell equipment and a restored pier. Climb [Inside the Waterwheel](docs/chapter-two-finale.md) to lift the chain, then face the Tidekeeper at White Sail Light. Return to Nia in Reedhaven to finish the chapter. Your choice at the old ferry follows you onto the last cart. The long-term 40–50 hour campaign target is a plan, not the length of the current game.

**Recollection.** Light the lantern at Reedbank and select one of five difficulties. Choose a single guardian to practice or build a pool from eight initial opponents. Defeating Wreckback Crab in its side story adds the ninth. [Six exploration families](docs/recollection-randomness.md) generate boards from the departure seed. The three river families unlock as you clear their campaign stages. Selected bosses are drawn without replacement until the pool is exhausted. Both camps share supplies, professions, equipment, titles and ordinary missions/achievements; Recollection and story stages keep independent attempts. New paused expeditions resume through the lantern. There is no separate legacy roguelite preparation menu or temporary camp entrance.

**Title screen and saves.** Choose New Game or Continue to open the 30-slot adventure journal. Each game stays bound to the selected slot. If browser storage is unavailable, use **Play as guest** for a temporary adventure. Refreshing or closing the page clears guest progress. To copy a checkpoint or return to the title, use Settings during exploration. Display size, text, frame limit, language and audio levels are shared across modes.

**Free play.** A fixed overhead camera frames the 3D board and shoreline. Both Twin boards share one WebGL surface. Keyboard navigation, touch gestures and a visible fallback grid remain available without GPU acceleration. Classic Minesweeper, mine-exclusive [Twin boards](docs/game-modes.md), [Sonar](docs/sonar.md) and [Survey](docs/survey.md) are independent puzzle sessions. Sonar reveals the center and clarifies numbers within the scanned area without opening its other covered cells. Free play does not require campaign progression or a camp loadout.

**Tactical encounters.** Nine existing boss families have distinct mechanics, artwork and attack feedback: Bastion Guardian, Brood Queen, [Mirror Twins](docs/mirror-twins.md), [Magnetic Knight](docs/magnetic-knight.md), [Clock Mage](docs/clock-mage.md), [Echo Warden](docs/echo-warden.md), [Matrix Overseer](docs/matrix-overseer.md), [Tidekeeper](docs/tidekeeper.md) and [Wreckback Crab](docs/sunken-bell-cove.md). Campaign introduces encounters through story; Recollection keeps tactical instructions and forecasts without arrival dialogue. The new Lookout, Fleet and Islands families are planned, not implemented.

Reed Channels combines sluice routing with forecast tidal tile movement. Clearing it replaces the camp-side stage entrance with a persistent, two-way road to Old Ferry.

## Camp and progression

Walk to a facility to open its modal over the camp board. Close it to visit another facility. Titles, supplies and claim counts stay above an inset scrolling pane; claimable missions and achievements appear first, claiming preserves scroll position and rewards fly toward the wallet. Shop product tiles are grouped by category with a separate detail/purchase panel. Professions and equipment use the same shared camp progression in both activities.

[Profession skills](docs/profession-skills.md), [missions and achievements](docs/milestones.md), [titles](docs/title-builds.md), [pricing](docs/camp-progression.md) and [reward rules](docs/expedition-rewards.md) describe the existing systems. The optional mine rescue grants a new profession and a permanent camp resident; ending rewards are acknowledged separately from the conversation. One-time settlements and claims remain persistent across reloads.

## Interaction and presentation

In the 3D world, follow the quest markers on foot. District names appear as you arrive. The map previews locations without moving your traveler, and a separate fast-travel command is available at discovered camps. Gold diamonds mark landmarks such as the windmill and stranded sloop. Follow a side path to find a supply chest near each one.

Both towns have a walkable shop, a forge, a guild, a notice hall, an archive, an outfitter and an inn. Use the town directory to walk to a door. Step inside to meet the keeper. Open the bag on the right to rotate your traveler, check attributes and swap forged gear without moving the world camera. Forged weapons, body armor and boots use separate slots from the expedition tools. Each quest shows a suggested level alongside your level, experience progress and the one-time reward. You can take a quest at any level.

Take the guild stairs to the upstairs loadout counter, or visit the market stalls to browse by category. Four homes hold one-time supplies and keepsakes you can reread in your bag. Clearing Reed Channels opens the Reed Bay Cottage. Help the carpenter in the Sail Loft to earn a hoe and plant up to four radishes in the garden. Each takes one minute to grow and restores one heart when eaten. The carpenter at the Sail Loft can open two more furnishing spaces for 450 supplies.

The Echo Span crosses a ravine on the ridge. Ladders and stepped trails lead to the Eagle’s Perch, Kite Bluff and Twin Kilns. A cliff cuts off movement and mine clues alike. A clue on a stair still counts the next step. Both sides of a ladder connect directly.

The woodland and reedbank each have four species. Dusk Owls hunt Peg Hares, and Reed Herons stalk Copperclaws. On the field, the camera loads nearby creatures alongside the terrain while the others continue foraging.

Open the field journal on the right toolbar to browse wildlife, dungeon creatures and guardians by chapter. Defeating a creature reveals its name, a rotatable model and notes on its attacks. Undiscovered entries show silhouettes.

The journal also tracks three six-step apprenticeships. Start at the clock shop for a rod, the Sail Loft for a hoe and the hillside kitchen for cooking. The errands include repairing equipment, opening outdoor caches and helping the missing crew at Wreck Harbor. Earlier rescues count. Learn recipes by buying them or tasting a dish. Each first preparation grants a permanent field bonus. A serving restores a heart on the trail. You can also eat once per floor in a campaign or Recollection, including guardian fights. The convoy puzzles are the only exception. The meal picker previews the actual health, shields and tools you gain.

Four fishing spots each hold two local species. Change rods to change your catch. Click or press Space when the float dips, then time each pull to the music and the moving line. When a fish struggles, follow the arrows with WASD or the arrow keys and time the last pull. Score 70 to land it. A new fish earns 22 XP, a new dish earns 24, and the first four harvests earn 18 each.

Three hillside mirror puzzles and the three floors of Ridge Observatory share a simple rule. Turn mirrors to light every piece of amber at once. A prism sends light to both sides. Only revealed tiles carry the beam. Each outdoor installation pays 85 supplies once. A solved floor restores health and restocks a probe and a shield up to their limits. Ordinary Recollection floors can generate their own arrangements.

Every guardian has a deadline of 30 to 45 seconds per turn. In the naval fight, the crab strikes the moored boat if the clock runs out. Pausing, switching tabs or opening a dialog freezes the countdown.

Lumi leads you past a fox before you have a weapon. Follow her over revealed ground. Finish the guide’s quest in Lantern Camp to receive your first knife and map. An equipped weapon lets you approach an animal and strike in a single click. Aggressive animals can intercept you while you walk or stand still. Only a live fight triggers the battle score.

Wild encounters run on the same ground. Step or dig for one point per tile, mark or quick-open for free and spend two points to strike. End your turn early or let the timer run out after 14 seconds (8.5 when a ray is present). Hunters can join the fight. To disengage, get four tiles away from every foe. Wounds and hostility persist until recovery or replacement. The same animal remembers the attack after a short retreat, even across saves. Its replacement has no such memory.

The first eight woodland story objectives and the chapter finale give 845 XP. The caravan at the northwest pass asks for level 8 (882 XP) and a field record from one wild encounter. The first victory against each species adds 40 XP, enough to close the gap even if the creature itself no longer awards level-based XP. Every four species grant a permanent point of defense.

After the rescue at Sunken Bell Cove, hear the ferrywoman and Xiaoman in Reedhaven. Return to either counter to decide what happens to the old boat. A final delivery to the post office or sail loft unlocks a keepsake for the cottage. The choice and the new vessel on the canal belong to that save slot.

Beating an opponent above your level earns 18% extra experience per level, up to 72% extra. Opponents one to five levels below you award 85%, 65%, 45%, 25% and 10% of normal experience. A gap of six levels or more in your favor awards no experience.

Click or tap to approach a tile and interact on arrival. Right-click or hold to flag or open neighbors. Pan with WASD or a left drag, orbit with a right drag and scroll to zoom. The camera stays put as you walk by default. Press F to center it on the traveler or V to switch to an overhead view. In Settings, enable **Follow while moving** for continuous tracking, swap drag controls or switch between English, Chinese and Japanese. Browsers without WebGL 2 use the accessible flat board.

The adventure shares a streamed world between chapters. The camera can peek just beyond the clouds. Open the map with M after meeting Lumi, then drag anywhere to survey without moving the traveler. Walk along discovered roads or travel directly to a visited camp. Gold diamonds mark tracked main quests and turquoise circles mark side quests. The settings menu controls main-view hints and minimap orientation. The flat-board fallback retains the three-level atlas.

Opening and later story exchanges share a bottom-attached dialogue bar. Text appears quickly with distinct character voices; clicking/tapping a typing line or choosing Show full line reveals it without advancing the conversation. Reusable semantic emphasis distinguishes people, places, objects and warnings. See [dialogue vocabulary](docs/dialogue-vocabulary.md) for the authoring contract.

The interface supports Chinese, English and Japanese, mouse/keyboard/touch interaction, muting and reduced motion. [Shared tokens and Tailwind utilities](docs/styling.md) style the UI. Local preview pages, test saves and screenshots under `.native/` are not shipped as game content.

[Compiler experiment notes](docs/typescript7.md) · [Captured benchmark results](docs/typescript7-benchmark.json) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [License](LICENSE)

## Why this project exists

The renovation is an experiment in using TypeScript 7 for an entire small application: editing, strict type checking, JavaScript and declaration emission, watch mode, tests, production builds, and deployment. Minesweeper provides real state transitions, browser interaction, persistence, localization, and test cases to exercise that workflow.

The questions behind the experiment are:

- Can the native compiler own the application's compilation pipeline from development through CI?
- What changes does a strict, native-compiled TypeScript codebase require in everyday development?
- How does checking behave as the workload grows from the actual game to hundreds or thousands of generated modules?
- How much does type structure, especially large mapped discriminated unions, affect that workload?

**This repository is an experimental application, not a claim that TypeScript 7 itself is a preview release.** It pins `typescript@7.0.2`, the released native compiler package. The game is available to play, while the repository documents the compiler setup, reproducible experiments, and their limitations.

## TypeScript 7, `tsgo`, and the actual build pipeline

The native TypeScript compiler originated as the Go port commonly called **`tsgo`**. For TypeScript 7 RC and later, the official command is **`tsc`**; `tsgo` was the command supplied by the earlier native-preview package. See [Microsoft's native compiler repository notice](https://github.com/microsoft/typescript-go).

Here, `typescript@7.0.2` is pinned in `package.json` and the lockfile. Its `tsc` launcher resolves and executes a platform-native compiler binary. The default workflow explicitly invokes this compiler. A separately named TypeScript 6 package supports the A/B experiment and a syntax-only contract-style check; it is never a compiler fallback.

The native compiler does more than run a separate type-check command:

```text
Application
  src/**/*.ts
      │ TypeScript 7 native: check + emit
      ▼
  .native/app/**/*.js + .d.ts
      │ Vite: bundle emitted JavaScript and process assets
      ▼
  dist/ → GitHub Pages

Tests
  tests/**/*.ts + tested source modules
      │ TypeScript 7 native: check + emit
      ▼
  .native/tests/ → Node.js built-in test runner
```

`index.html` imports `.native/app/main.js`. Vite therefore bundles the JavaScript emitted by TypeScript 7 instead of independently transpiling the application's TypeScript source. Vite remains responsible for the development server, asset processing, and production bundling; it does not replace the native compiler's role.

Authored contracts live in module-scoped `src/types/*.d.ts` files and are imported with `import type`. The compile script copies them beside the native-emitted declarations, because TypeScript does not re-emit declaration inputs. Build verification checks that this complete declaration graph resolves independently of `src/`.

| Area                   | How this repository exercises it                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Strict checking        | Application code, tests, and Vite configuration are checked together with `tsconfig.json`.                              |
| Application emission   | `tsconfig.app.json` emits JavaScript, source maps, and declarations into `.native/app/`.                                |
| Development watch      | The development script completes an initial native compile, then runs the compiler in watch mode alongside Vite.        |
| Test compilation       | `tsconfig.test.json` emits Node-compatible tests and their source dependencies before `node --test` executes them.      |
| Production integration | Vite bundles the native-emitted application; a separate script checks the output and Pages asset paths.                 |
| Diagnostic correctness | The benchmark includes an invalid assignment that must be rejected with `TS2322`.                                       |
| Scaling behavior       | Generated workloads compare large cross-module type aggregation with the same modules checked without that aggregation. |

### Compiler settings and migration choices

The shared configuration enables `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, unused-variable and parameter checks, switch fallthrough checks, and full library checking (`skipLibCheck: false`). It also uses `verbatimModuleSyntax` and `erasableSyntaxOnly`.

These settings make optional values, indexed access, and runtime/type import boundaries explicit. One concrete migration adjustment was replacing a constructor parameter property with an explicitly declared field and assignment, because the selected `erasableSyntaxOnly` setting rejects parameter properties. That is a consequence of the chosen configuration, not evidence that all TypeScript 7 projects must avoid them.

The application targets ES2023 and modern browsers. Generated JavaScript, declarations, test output, and synthetic workloads stay in ignored directories; source files remain the inputs to the experiment.

## Run locally

Use **Node.js 22.12 or later in the 22.x series, or Node.js 24 or later**, with npm.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/minefarer/**. The development command performs the first native compile before starting the server. Subsequent TypeScript edits are compiled by the native watcher and served through Vite.

| Command                         | Purpose                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------- |
| `npm run typecheck`             | Check application code, tests, and Vite configuration without emitting files.      |
| `npm run compile`               | Emit application JavaScript, source maps, and declarations with TypeScript 7.      |
| `npm test`                      | Compile tests with TypeScript 7 and execute them with Node's built-in test runner. |
| `npm run build`                 | Compile the application, then bundle it into `dist/` with Vite.                    |
| `npm run preview`               | Serve the production build locally after building.                                 |
| `npm run check`                 | Run formatting checks, type checking, tests, and the production build.             |
| `node scripts/verify-build.mjs` | Verify the built assets, native output, and GitHub Pages paths.                    |
| `npm audit`                     | Check the installed dependency tree for known advisories.                          |
| `npm run bench:types`           | Run the real-project and synthetic type-checking experiments.                      |

Three.js powers the adventure renderer and loads on demand. The compilers, Vite, Node type definitions and Prettier are development dependencies.

## Comparing the old and native build workflows

The optional [build A/B experiment](docs/build-ab.md) compares TypeScript 6 checking plus Vite source bundling against TypeScript 7 checking/emission plus Vite JavaScript bundling. Both use the same refactored application, strict settings, lockfile, assets, and bundler. It records check, emit, bundle, and total wall times plus artifact sizes, with repeated alternating runs locally or through manual workflow dispatch. Historical results remain available; routine PRs and pushes do not run the benchmark.

Use `npm run build:legacy`, `npm run build:native`, and `npm run bench:build -- --runs 6`. The default `npm run build` remains the native workflow. The experiment branch does not deploy to Pages.

In the recorded six-run comparison, total build medians were **8.923 s → 3.980 s on Windows** and **2.859 s → 1.000 s in Ubuntu CI** (A → B). Both variants produced the same measured artifact sizes and passed the same 30 behavior tests. See the [full results and limitations](docs/build-ab.md#recorded-results--september-3-2026) for phase timings, raw data, and the exact measured commit.

Those measurements describe commit `74623c8`, before the explicit declaration-contract refactor. The current code has additional boundary tests and includes declaration copying in the native emission phase; the historical numbers are not measurements of the current tree.

## Exploring the compiler's limits

The benchmark script starts with this application's actual type-checking workload, then generates modules containing object types, mapped types, discriminated event unions, and indexed accesses. A global aggregator combines the events into a large union and maps their discriminants into another type. A companion scenario checks the same modules without the global aggregator.

```sh
npm run bench:types
npm run bench:types -- --files 2000
```

The default largest workload uses 1,000 generated modules. `--files` changes that size. Each timing scenario runs in three fresh compiler processes with native `--extendedDiagnostics`; the script records all wall-clock samples and the final run's diagnostic output in `.bench/results.json`. Generated sources also stay under `.bench/`.

Each timing run has a 120-second timeout. Compilation failures and timeouts fail the experiment rather than becoming successful timing samples. The separate negative probe must report `TS2322` for an intentionally invalid assignment.

### Recorded exploratory sample

Captured on **September 3, 2026**, using Windows x64, Node.js 22.18.0, and TypeScript 7.0.2:

| Workload                                                         | Median wall time across 3 runs |
| ---------------------------------------------------------------- | -----------------------------: |
| Actual application, tests, Vite configuration, and library types |                        1.372 s |
| 250 generated modules / 10,000 mapped event variants             |                        1.615 s |
| 1,000 generated modules / 40,000 mapped event variants           |                       20.971 s |
| The same 1,000 modules without the cross-module mega-union       |                        3.101 s |

The useful observation is the difference between the final two workloads: **type aggregation is a substantial source of checking work in this example**. File count alone does not explain the result. The full experiment, diagnostics, and memory observations are documented in [the experiment notes](docs/typescript7.md), with [the captured JSON report](docs/typescript7-benchmark.json) available for inspection.

These measurements came from an interactive development machine with other activity. Compiler processes were fresh, filesystem caches were not cleared, and wall time includes startup. They are exploratory measurements, not a controlled performance ranking.

### What remains unproven

- These workloads do not establish the compiler's maximum supported project size. Increasing `--files` explores one particular type shape, not every possible large application.
- There is no TypeScript 6 baseline here, so the results do not establish a version-to-version speedup.
- This project exercises CLI checking, emission, declarations, watch mode, and build integration. It does not validate every editor feature, language-service integration, compiler API consumer, framework plugin, or project-reference build.
- The synthetic global union deliberately creates expensive aggregation. Its behavior should not be generalized to all projects with the same number of files.

The repository is a starting point for further TS7 experiments. Any broader compatibility or performance claim should come with its own reproducible workload and measurements.

## The game

- Minimal ivory-and-blue interface with original artwork, responsive desktop and mobile layouts, and Chinese, English, and Japanese translations.
- Beginner: 9 × 9 with 10 mines; intermediate: 16 × 16 with 40 mines; expert: 30 × 16 with 99 mines; custom practice boards.
- A safe first click and safe neighboring cells, automatic blank-region expansion, flags, and number chording.
- Pause, automatic pause when leaving the page, saved progress per difficulty, and local top-10 records.
- A static website that runs without an account, application server, or NW.js installation.
- A compact, keyboard-accessible language flyout and optional, original synthesized interaction sounds.

| Action                  | Mouse                                                | Touch / keyboard                        |
| ----------------------- | ---------------------------------------------------- | --------------------------------------- |
| Reveal a cell           | Left-click                                           | Tap; Space or Enter                     |
| Cycle player marks      | Right-click a covered cell: flag → safe note → clear | Hold a covered cell for the same cycle  |
| Toggle a flag           | Flag mode, then click                                | Flag mode, then tap; F                  |
| Mark suspected safe     | Note safe mode, then click                           | Note safe mode, then tap; S             |
| Chord neighboring cells | Right-click an open number; Quick open mode          | Hold an open number; Quick open mode; C |
| Move board focus        | —                                                    | Arrow keys; H/J/K/L; Home / End         |
| Pause or resume         | Pause control                                        | P                                       |
| Start a new game        | New-game control                                     | N                                       |

Chording digs neighboring safe notes and confirmed-safe cells without requiring a matching flag count. Other covered neighbors require the adjacent flag count to match the number. Incorrect player flags or safe notes can still cause a mine hit. The panel uses the available browser width, and square cells scale to their container. Wide boards take the full row on smaller desktop screens. Cells retain an 18 px minimum, so very wide boards on narrow phones still scroll instead of becoming unreadable; the scrolling hint appears only when needed. Keyboard focus is drawn above neighboring cells on every side. Custom boards are for practice and do not enter the preset-difficulty rankings.

A visible operation button cycles through Reveal, Flag, Safe note and Quick open. Expedition keeps it in the action dock below the scrollable board. Select a mode, then click or tap a target; no keyboard is required. Confirmed mine/safe states cannot be cycled manually. Quick opening may reveal the exit, but you stay on the current floor until you deliberately select the exit in Reveal mode.

Expedition quick opening follows reachable paths and pays normal Boss AP costs. Unreachable neighbors receive removable suspected-safe notes; a mine hit stops the batch. After the C shortcut, keyboard focus follows the character's final position. Red triggered mines, gold confirmed-mine flags and solid green confirmed-safe dots remain distinct. Right drags cancel the pending operation; browser-owned gestures may still need a site exception. See [board interaction](docs/board-interaction.md) for the rules, controls, Vimium guidance and save changes.

Progress and records are stored in the current browser for the current site origin; they do not synchronize across devices. The game remains playable when storage is unavailable. Legacy `MinesweeperRank` records can migrate on the same origin, but unfinished legacy boards cannot. Old `game.html` and `menu.html` URLs, including supported language and difficulty parameters, redirect to the new application.

### Language and sound

On first visit, the primary browser language selects Chinese (`zh-*`) or Japanese (`ja-*`); every other language falls back to English. A saved manual choice takes precedence over the browser, and a supported `?lang=zh`, `?lang=en`, or `?lang=ja` link overrides both. Choosing a language updates that link parameter and saves the preference, so an old URL cannot undo the new choice on reload. Unsupported link values fall through to the saved choice or browser language.

The language flyout takes visual inspiration from [VitePress's translation control](https://github.com/vuejs/vitepress/blob/main/src/client/theme-default/components/VPNavBarTranslations.vue), implemented here without Vue or another dependency. Click or press Enter/Space to open it, use arrows or Home/End to choose an option, and press Enter/Space to select. Escape returns focus to the trigger; Tab and outside clicks dismiss the menu.

The speaker button beside the game title toggles sound and remembers the setting. Short Web Audio sine envelopes provide reveal, flag, unflag, win, and loss cues, plus feedback for difficulty/record tabs, menu opening and dismissal, keyboard navigation, form edits, confirmations, and rejected actions. Navigation and typing use quieter notes. Gameplay cues take priority over incidental menu dismissal from the same gesture, while rapid repeats are bounded to avoid a wall of sound. Muting takes effect immediately and stays silent.

These are original procedural sounds, not recordings or AI-generated audio files, and require no downloads. Sound is enabled by default but the audio context is created only after a user gesture; loading the page is silent. Backgrounding and hot-reload teardown cancel pending playback. A flood reveal produces one cue, and unsupported or blocked audio does not prevent play.

## Mine placement: shuffle positions, then select

The board is generated on the first reveal:

1. Exclude the clicked cell and all of its neighbors from the candidate positions.
2. Shuffle the remaining positions with seeded Fisher–Yates.
3. Select the first M distinct positions for exactly M mines.
4. Compute the neighboring mine counts.

The game seed comes from browser `crypto.getRandomValues`. A seeded PRNG drives the shuffle, and bounded random indices use rejection sampling to avoid modulo bias. Given the same configuration, seed, and first-click position, the layout is reproducible for tests and saved games.

Placement takes O(number of cells) time and needs no repeated attempts to place a mine in an unused position. Blank-region expansion uses an iterative queue to avoid recursive stack growth. A safe opening does **not** guarantee that every board can be solved without guessing.

## OOP + FP architecture

The application uses a functional core for game rules and derived presentation, with objects owning session state, timing, persistence, DOM elements, and input lifetimes. `GameSession` coordinates the pure engine and injected services; `MinesweeperApp`, `AppView`, `BoardView`, and `InputController` own distinct UI responsibilities. Read the [architecture guide](docs/architecture.md) for the dependency diagram, move lifecycle, pause rules, and commenting conventions.

Run `npm run format` to apply the pinned formatter. `npm run format:check` is included in local checks and CI.

### Explicit type contracts

This project declares named interfaces and type aliases in `src/types/*.d.ts`, grouped by domain: game, session, storage, localization, icons, and UI. Implementation modules contain behavior and import these contracts explicitly. The files are modules, so they do not add application types to the global namespace.

- Business APIs use concrete models and small unions. For example, a `Preference` pairs a language key with a `Language` value, while `FormSubmission` pairs each form kind with its own payload.
- Message tables implement an explicit `Messages` interface. Types are not inferred from a particular translation or assembled with mapped/conditional types.
- Persistence decoders turn serialized JSON into `GameSnapshot`, `StoredSession`, and `Score` values. A recursive JSON value union stays inside the parsing boundary; it never becomes a business API parameter. Domain values are constructed after validation instead of asserted onto parsed objects.
- `InputController` decodes DOM attributes, key names, and form data before calling typed application operations. Runtime validation remains necessary for browser input and stored data.

`npm run check:contracts` enforces module-scoped declaration files and rejects application `any`, `unknown`, mapped types, and conditional types. It uses the legacy package's syntax parser only for this style check; TypeScript 7 remains the default checker and emitter. Compile-only negative probes also ensure both compilers reject invalid preference, form, and UI-command combinations. Synthetic compiler stress workloads remain separate under `scripts/` and `.bench/`.

### Source layout and verification

| Location                                          | Responsibility                                                                                     |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `src/game/engine.ts`                              | Pure, immutable game transitions, seeded placement, flood fill, chording, and snapshot validation. |
| `src/storage.ts`                                  | Local progress, records, legacy migration, and graceful handling of unavailable storage.           |
| `src/main.ts`                                     | Composition root: connect the browser adapters, session, repository, and UI.                       |
| `src/i18n.ts`                                     | Translations with a shared, compile-checked message shape.                                         |
| `src/icons.ts`, `src/style.css`, `src/tokens.css` | Original SVG controls and the visual system.                                                       |
| `tests/`                                          | Engine, session lifecycle, persistence, and presentation regression tests.                         |
| `scripts/`                                        | Native development orchestration, build verification, and compiler experiments.                    |
| `docs/`                                           | Experiment notes, captured measurements, and artwork provenance.                                   |

The engine does not depend on the DOM, clock, or browser storage. That boundary lets tests check game behavior directly and lets saved games regenerate mine positions and clues instead of trusting stored cell data.

The test suite covers exact mine counts, uniqueness, safe openings across seeds and difficulty presets, deterministic layouts, independently calculated adjacency counts, flood fill, flags, winning and losing, correct and incorrect chording, dense and large boards, invalid snapshots, local records, and unavailable storage.

## CI and GitHub Pages

[The workflow](.github/workflows/pages.yml) runs on pull requests, pushes to `main` or `develop`, and manual dispatch. Its validation job performs:

```sh
npm ci
npm audit
npm run check
node scripts/verify-build.mjs
```

Pull requests validate both stable and development asset paths without deploying. Pushes and manual runs on `main` or `develop` validate and package both branches, including the legacy behavior tests, then publish them together to GitHub Pages. The [stable game](https://shipiyouniao.github.io/minefarer/) uses `main`; the [development preview](https://shipiyouniao.github.io/minefarer/dev/) uses `develop`.

The account root (`https://shipiyouniao.github.io/`) belongs to the separate personal website repository. This workflow publishes only the Minefarer project site, never the personal homepage. The artifact root becomes `/minefarer/` on GitHub Pages; do not add another `minefarer/` directory inside it. Game routes and existing save namespaces remain unchanged.

`npm run check:pages` verifies that production builds accept only `/minefarer/` and `/minefarer/dev/`, rejecting account-root and unrelated paths. Artifact validation rejects assets escaping those paths and custom-domain files. Deployment also verifies the project Pages destination.

For a fork, set **Settings → Pages → Source** to **GitHub Actions**. If the repository name or hosting path changes, update the allowed bases in `vite.config.ts`, `scripts/test-pages-boundary.mjs`, `scripts/verify-build.mjs`, and the workflow's destination check together.

## Artwork and project history

The README cover, ceramic-board illustration, and SVG icons were created for this renovation. [Artwork notes](docs/artwork.md) document the assets and the complete image-generation prompts. The original application's source and images remain available in Git history.

The original project was created by **SPYN** as an engineering practice assignment.

## Contributing and community

Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, architecture and type conventions, validation, and pull request guidance. Use the repository's issue forms for bugs and proposals, follow the [code of conduct](CODE_OF_CONDUCT.md), and report suspected vulnerabilities through the [security policy](SECURITY.md).

## License

The project is licensed under the [MIT License](LICENSE). This covers the current project's code, documentation, and original artwork; third-party dependencies retain their own licenses and notices. The MIT license replaces the original edition's non-commercial usage notice for this version of the project.

## Development releases

Feature PRs target `develop`; milestone releases promote it to `main`. [Development preview](https://shipiyouniao.github.io/minefarer/dev/) has separate saves from the stable game. See [branch and deployment policy](docs/development-releases.md).
