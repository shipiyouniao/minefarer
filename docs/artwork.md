# Original artwork

The current Minefarer README and story scenes use the [chibi story artwork](story-artwork.md). The older cover below is retained as historical artwork.

The journal theme uses a hand-coded SVG grid with registration marks in `src/paper.svg`. The landing page pairs the existing camp illustration with a CSS board. Encounter animations reuse the existing character, boss and item sprites. The two mobile views in `docs/assets/causeway-before.png` and `docs/assets/causeway-after.jpg` are in-game captures of Broken Causeway at 390 × 844. These captures stay outside the game bundle.

- `docs/assets/readme-banner.png`: an original wide README cover created with the built-in image generation tool. The 2172 × 724 PNG is stored unchanged. It uses the game's ivory, charcoal, cobalt, and sage palette, with editorial typography and ceramic Minesweeper tiles. It is a decorative composition rather than a playable board. The image stays in `docs/` so it does not add to the deployed game's assets.
- `public/assets/quiet-board.png`: created with the built-in image generation tool for this refresh. It is a decorative ceramic Minesweeper still life; the board itself is rendered as accessible HTML buttons.
- `public/favicon.svg` and `src/icons.ts`: original SVG artwork written for the app. Classic and Twin boards use scalable flag, mine and control icons. Expedition uses the new generated dungeon sprites described below.
- The in-game illustration is decorative (`alt=""`) and never carries information needed to play. There are no external image or font requests in the game. The README cover has descriptive alternative text, and its title is repeated as a normal Markdown heading.

## Image generation prompt

Use case: stylized-concept. Asset type: original decorative illustration for a minimal Minesweeper web game. Create one square 1024x1024 image. A small beautifully composed cluster of nine gently rounded ivory ceramic square tiles arranged as a three-by-three Minesweeper grid in a slightly elevated isometric view. One central tile carries a tiny elegant cobalt-blue triangular paper flag on a thin dark pole. Two revealed tiles show a simple small cobalt numeral 1 and subdued teal numeral 2. One tiny charcoal spherical mine with short blunt radial studs sits separately beside the grid, friendly and geometric, not weapon-like. Refined editorial 3D still life, matte ceramic and paper, very restrained detail, soft natural studio daylight and subtle contact shadows. Warm off-white seamless background exactly near #f5f4ef. Center the objects within the middle 70% with generous clean negative space on every edge. Palette warm ivory, cobalt #3457db, charcoal #262b30, hint of sage. Quiet, playful, clean design-object aesthetic. No lettering apart from the two numerals, no logo, no watermark, no border, no hands, no scenery, no noisy texture. The objects must remain easily legible when displayed at 240 pixels wide.

The selected output is 1254 × 1254 pixels. It is saved in the repository unchanged; CSS controls its display size and edge blending.

## README cover prompt

Generated with the built-in image generation tool on September 3, 2026. No reference image was supplied.

Use case: editorial repository banner. Create one finished, beautifully typeset wide horizontal README cover image, 3:1 aspect ratio, around 1800 by 600 pixels. This is for Minesweeper 2.0, a minimal browser game and TypeScript 7 experiment. Palette: warm ivory background #f5f4ef, deep charcoal #262b30, vivid cobalt blue #3457db, tiny sage accents. Refined minimalist Swiss editorial layout with generous whitespace and meticulous alignment. Left 55%: small widely spaced uppercase eyebrow 'A LITTLE ROOM TO THINK', very large crisp dark sans-serif title on one line 'Minesweeper', a restrained cobalt rounded capsule directly below reading '2.0', then smaller dark gray subtitle 'A TypeScript 7 experiment'. Beautiful precise English typography, no other words. Right 40%: sculptural isometric cluster of matte ivory ceramic Minesweeper tiles, a raised cobalt triangular flag on one tile, subtle blue 1 and sage 2 numerals on revealed tiles, a small friendly charcoal geometric mine beside the cluster. Soft daylight, fine ambient shadows, tactile rounded edges, quiet premium design-object aesthetic. Extremely subtle thin blue grid traces behind the tiles, fading into background. Keep every element comfortably inside margins; do not crop text or objects. Flat rectangular canvas, no outer border, no mockup frame, no watermark, no gradients on the text, no photorealistic surroundings. The result should read clearly at GitHub README width and harmonize with an ivory-and-cobalt interface.

## Dungeon sprites

Nine transparent PNG assets were generated for the explorer, terrain, landmarks and square inventory controls. See [the complete prompt set and asset map](dungeon-artwork.md). Cell descriptions and numbers remain accessible text.

## Magnetic Knight

The fourth boss family adds original generated knight and anchor sprites, plus board-native magnetic forecasts, physical motion and overload effects. See [the prompt and provenance record](magnetic-artwork.md).

## Matrix Overseer

The seventh boss family uses four original transparent generated assets: the automaton, collectible crystal, observation lens and attunement tool. See [the complete prompts and asset map](matrix-artwork.md). Frozen attack forecasts, crystal delivery beams and shield fractures use responsive overlays with reduced-motion support.

## Tidekeeper

The boss, tidal core and anchor are original generated PNG assets. See [Tidekeeper artwork and full prompts](tidekeeper-artwork.md).

## Chapter One control room

The west-line control console is an original transparent PNG generated for the fifth campaign stage. See [the asset and complete generation prompt](chapter-finale-artwork.md). Bridge lowering and route transitions use local SVG/CSS animation with reduced-motion support.

## Old-mine rescue

The cart and Toma are original transparent chibi sprites, generated separately and stored unchanged. See [the complete prompts and asset map](quarry-rescue-artwork.md). Track geometry, route forecasts and cart movement use local SVG/HTML and the accepted gameplay path.

## River navigation

The wooden skiff and mooring pier are original transparent generated PNG sprites. See [the asset map and complete prompts](river-artwork.md). The existing Tidekeeper anchor is reused; the current profession remains a separate sprite above the boat.

## Broken Causeway WebGL experiment

The [playable template](../experiments/causeway/README.md) builds the valley, water, bridges and traveler in code with Three.js. The traveler's design follows the project's blue hooded player sprite. The inventory uses the existing dungeon artwork. [The preview screenshot](assets/causeway-webgl.jpg) shows the running game.

The [overworld screenshot](assets/overworld-webgl.jpg) shows the starting camp in Chrome at 1440 × 900 with chunk statistics enabled. The experiment reuses the traveler and tile models and builds the houses, trees and rivers in Three.js.

The [WebGL prologue screenshot](screenshots/prologue-webgl.jpg) shows the first playable lesson in Adventure, captured in Chrome at 1440 × 900 with Chinese text and reduced motion enabled.

Sound generated the original instrumental recording for `rendering/riverbank.mp3`. The loop uses four ten-second phrases. A phase-aligned crossfade replaces the incomplete pickup at the end. Matching audio extends 240 ms past both loop points to keep MP3 edge padding out of playback.

> Original seamless instrumental exploration loop for a cozy miniature fantasy adventure puzzle game beside a winding river. 72 BPM, gentle 6/8 lilt, 24 bars in D major with a hint of Lydian brightness. Warm fingerpicked nylon guitar ripples and a soft violoncello pulse, airy wooden flute offers a spare playful wandering phrase with long rests, soft felt piano answers high like sun on water. D add9, Gmaj7, Bm7, A sus4; gentle middle variation, return to the starting voicing exactly on the loop boundary. Warm small acoustic room. Understated calm and curious, soft transient details, space for game sounds. Consistent restrained dynamics. No vocals, no big drums, no ending flourish or fade, the last pickup flows directly into the first bar.

## Fishing and trades

The angular timber piers and floats use the same instanced geometry as other outdoor landmarks. The rhythm panel uses a hand-drawn SVG bobber and fish. The [old bank](screenshots/angling-before.jpg), [new pier](screenshots/angling-after.jpg) and [beat track](screenshots/angling-reel.jpg) show the same Reedbank save in Chrome at 1280 × 800. The [direction sequence](screenshots/angling-mobile.jpg) shows the touch controls at 320 × 780.

Sound generated the original instrumental cue for `rendering/float.mp3`. A woodblock pulse marks each beat under flute and marimba. The 120 BPM loop runs from 0.25 to 32.25 seconds, covering 64 beats. A cast uses six eight-beat phrases. The scan line and input windows follow the same audio clock.

## The Six O’Clock Boat

The four residents in the ferry story use inline SVG portraits from [counter-portraits.ts](../src/ui/counter-portraits.ts). The ferry, the apprentices’ sailboat, the two counters and the cottage keepsakes use the district’s existing Three.js shapes. The [original conversation](screenshots/keel-before.jpg) and [new ferrywoman portrait](screenshots/keel-after.jpg) show the same post-rescue visit in Chrome at 960 × 640 with reduced motion enabled.

## Travelers and field details

The WebGL [cast](../rendering/cast.mjs) shares the blue traveler's articulated body. Lumi's map and lamp, Nia's goggles and Toma's helmet follow the existing story portraits. The [gold coin](../public/assets/coin.svg) is drawn with SVG paths. The lock, paper seal and revolving glyphs are procedural Three.js geometry. These changes use no generated images.

[Opening before](screenshots/clearing-before.jpg) and [opening after](screenshots/clearing-after.jpg) show the same dialogue in Chrome at 1440 × 980. [The cast](screenshots/travelers.jpg) shows the in-game meshes under common lighting.
