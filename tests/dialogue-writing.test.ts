import { riverLines } from '../src/ui/river-finale.js'
import { WHEEL_SCENES, SAIL_SCENES } from '../src/game/white-sail.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import { bossScript } from '../src/ui/boss-scripts.js'
import { message } from '../src/i18n.js'
import { dockLines } from '../src/ui/ferry-story.js'
import { finaleLines } from '../src/ui/finale-copy.js'
import { BLOCKADE_SCENES, CONTROL_SCENES } from '../src/game/chapter-finale.js'
import { SIGNAL_SCENES } from '../src/game/signal-story.js'
import { signalLines } from '../src/ui/signal-copy.js'
import { RAIL_SCENES } from '../src/game/rail-story.js'
import { railLines } from '../src/ui/rail-copy.js'
import { OBSERVATORY_SCENES } from '../src/game/observatory-story.js'
import { observatoryLines } from '../src/ui/observatory-copy.js'
import { WATERWAY_SCENES } from '../src/game/waterway-story.js'
import { waterwayLines } from '../src/ui/waterway-copy.js'
import { PRESSURE_SCENES } from '../src/game/pressure-story.js'
import { pressureLines } from '../src/ui/pressure-copy.js'
import { FERRY_SCENES } from '../src/game/ferry-story.js'
import { ferryLines } from '../src/ui/ferry-copy.js'
import { CAUSEWAY_SCENES, LANE_SCENES } from '../src/game/causeway-story.js'
import { causewayLines } from '../src/ui/causeway-view.js'
import { WRECK_SCENES } from '../src/game/wreck-story.js'
import { wreckLines } from '../src/ui/wreck-copy.js'
test('Chinese encounters give one spoken sentence to each advance, including branch variants', () => {
  const spoken = [
    ...[undefined, 'ferry', 'school'].flatMap((r) =>
      riverLines('zh', 'sail-road', r === 'ferry' || r === 'school' ? r : undefined),
    ),
    ...[...WHEEL_SCENES, ...SAIL_SCENES].flatMap((s) => riverLines('zh', s)),
    ...SIGNAL_SCENES.flatMap((s) => [true, false].flatMap((saved) => signalLines('zh', s, saved))),
    ...[...CONTROL_SCENES, ...BLOCKADE_SCENES].flatMap((s) => finaleLines('zh', s)),

    ...(['post', 'loft', 'fisher', 'boatshop'] as const).flatMap((s) => dockLines('zh', s)),
    ...RAIL_SCENES.flatMap((s) => railLines('zh', s)),
    ...OBSERVATORY_SCENES.flatMap((s) => observatoryLines('zh', s)),
    ...WATERWAY_SCENES.flatMap((s) => waterwayLines('zh', s)),
    ...PRESSURE_SCENES.flatMap((s) => pressureLines('zh', s)),
    ...FERRY_SCENES.flatMap((s) => ferryLines('zh', s)),
    ...[...CAUSEWAY_SCENES, ...LANE_SCENES].flatMap((s) => causewayLines('zh', s)),
    ...WRECK_SCENES.flatMap((s) => wreckLines('zh', s)),
  ].map((line) => line.text)
  for (const key of [
    'story.where-am-i',
    'story.wake-line',
    'story.sawOne',
    'story.seeIt',
    'story.flag-line',
    'story.open-line',
    'story.travel-line',
    'story.fox',
    'story.home-question',
    'story.guide-line',
    'story.askHome',
    'story.lookFor',
    'story.go-together',
    'story.giftMap',
    'story.knife',
    'field.bladeGift',
  ] as const)
    spoken.push(message('zh', key))
  for (const kind of [
    'bastion',
    'brood',
    'mirror',
    'magnetic',
    'clock',
    'echo',
    'matrix',
    'tide',
    'keelcrab',
  ] as const)
    for (const beat of bossScript(kind, 'zh').beats) spoken.push(beat.line)
  for (const line of spoken) {
    assert.ok(line.length)
    assert.doesNotMatch(line, /[。！？].|[；;]/u, line)
  }
})
