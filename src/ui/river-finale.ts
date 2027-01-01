import { message } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { SignalLine } from '../types/signal-story.js'
import type { WHEEL_SCENES, SAIL_SCENES } from '../game/white-sail.js'

/** The wheel, the rescue and the cart use the same voiced performance and skip controls. */
export function riverLines(
  l: Language,
  scene: (typeof WHEEL_SCENES)[number] | (typeof SAIL_SCENES)[number] | 'sail-road',
  route?: 'school' | 'ferry',
): readonly SignalLine[] {
  switch (scene) {
    case 'wheel-entry':
      return [
        { speaker: 'sander', gesture: 'point', text: message(l, 'wheel.entry-1') },
        { speaker: 'player', gesture: 'inspect', text: message(l, 'wheel.entry-2') },
        { speaker: 'nia', gesture: 'greet', text: message(l, 'wheel.entry-3') },
        { speaker: 'sander', gesture: 'sigh', text: message(l, 'wheel.entry-4') },
        { speaker: 'nia', gesture: 'point', text: message(l, 'wheel.entry-5') },
        { speaker: 'sander', gesture: 'brace', text: message(l, 'wheel.entry-6') },
      ]
    case 'wheel-shaft':
      return [
        { speaker: 'player', gesture: 'listen', text: message(l, 'wheel.shaft-1') },
        { speaker: 'nia', gesture: 'startle', text: message(l, 'wheel.shaft-2') },
        { speaker: 'sander', gesture: 'steady', text: message(l, 'wheel.shaft-3') },
        { speaker: 'player', gesture: 'point', text: message(l, 'wheel.shaft-4') },
        { speaker: 'sander', gesture: 'offer', text: message(l, 'wheel.shaft-5') },
      ]
    case 'wheel-flood':
      return [
        { speaker: 'nia', gesture: 'raise', text: message(l, 'wheel.flood-1') },
        { speaker: 'player', gesture: 'inspect', text: message(l, 'wheel.flood-2') },
        { speaker: 'sander', gesture: 'point', text: message(l, 'wheel.flood-3') },
        { speaker: 'player', gesture: 'startle', text: message(l, 'wheel.flood-4') },
        { speaker: 'boatshop', gesture: 'brace', text: message(l, 'wheel.flood-5') },
        { speaker: 'boatshop', gesture: 'steady', text: message(l, 'wheel.flood-6') },
        { speaker: 'player', gesture: 'sigh', text: message(l, 'wheel.flood-7') },
        { speaker: 'boatshop', gesture: 'point', text: message(l, 'wheel.flood-8') },
        { speaker: 'nia', gesture: 'startle', text: message(l, 'wheel.flood-9') },
      ]
    case 'sail-rise':
      return [
        { speaker: 'sander', gesture: 'brace', text: message(l, 'sail.rise-1') },
        { speaker: 'nia', gesture: 'inspect', text: message(l, 'sail.rise-2') },
        { speaker: 'player', gesture: 'listen', text: message(l, 'sail.rise-3') },
        { speaker: 'sander', gesture: 'nod', text: message(l, 'sail.rise-4') },
        { speaker: 'nia', gesture: 'point', text: message(l, 'sail.rise-5') },
        { speaker: 'player', gesture: 'steady', text: message(l, 'sail.rise-6') },
      ]
    case 'sail-release':
      return [
        { speaker: 'nia', gesture: 'listen', text: message(l, 'sail.release-1') },
        { speaker: 'leda', gesture: 'brace', text: message(l, 'sail.release-2') },
        { speaker: 'boatshop', gesture: 'point', text: message(l, 'sail.release-3') },
        { speaker: 'leda', gesture: 'steady', text: message(l, 'sail.release-4') },
        { speaker: 'mel', gesture: 'greet', text: message(l, 'sail.release-5') },
        { speaker: 'player', gesture: 'startle', text: message(l, 'sail.release-6') },
        { speaker: 'mel', gesture: 'offer', text: message(l, 'sail.release-7') },
        { speaker: 'player', gesture: 'offer', text: message(l, 'sail.release-8') },
        { speaker: 'mel', gesture: 'inspect', text: message(l, 'sail.release-9') },
        { speaker: 'mel', gesture: 'raise', text: message(l, 'sail.release-10') },
        { speaker: 'nia', gesture: 'startle', text: message(l, 'sail.release-11') },
        { speaker: 'mel', gesture: 'sigh', text: message(l, 'sail.release-12') },
        { speaker: 'player', gesture: 'inspect', text: message(l, 'sail.release-13') },
        { speaker: 'mel', gesture: 'listen', text: message(l, 'sail.release-14') },
        { speaker: 'player', gesture: 'nod', text: message(l, 'sail.release-15') },
        { speaker: 'mel', gesture: 'steady', text: message(l, 'sail.release-16') },
        { speaker: 'mel', gesture: 'sigh', text: message(l, 'sail.release-17') },
        { speaker: 'mel', gesture: 'inspect', text: message(l, 'sail.release-18') },
        { speaker: 'player', gesture: 'offer', text: message(l, 'sail.release-19') },
        { speaker: 'mel', gesture: 'listen', text: message(l, 'sail.release-20') },
        { speaker: 'mel', gesture: 'greet', text: message(l, 'sail.release-21') },
        { speaker: 'sander', gesture: 'decline', text: message(l, 'sail.release-22') },
        { speaker: 'leda', gesture: 'offer', text: message(l, 'sail.release-23') },
        { speaker: 'mel', gesture: 'sigh', text: message(l, 'sail.release-24') },
        { speaker: 'player', gesture: 'steady', text: message(l, 'sail.release-25') },
        { speaker: 'boatshop', gesture: 'offer', text: message(l, 'sail.release-26') },
      ]
    case 'sail-road':
      return [
        { speaker: 'boatshop', gesture: 'inspect', text: message(l, 'sail.road-1') },
        { speaker: 'player', gesture: 'offer', text: message(l, 'sail.road-2') },
        { speaker: 'boatshop', gesture: 'point', text: message(l, 'sail.road-3') },
        { speaker: 'boatshop', gesture: 'inspect', text: message(l, 'sail.mark') },
        {
          speaker: 'nia',
          gesture: 'offer',
          text:
            route === 'ferry'
              ? message(l, 'sail.board-ferry')
              : route === 'school'
                ? message(l, 'sail.board-school')
                : message(l, 'sail.board-sold'),
        },
        { speaker: 'nia', gesture: 'greet', text: message(l, 'sail.road-4') },
        { speaker: 'player', gesture: 'inspect', text: message(l, 'sail.road-5') },
        { speaker: 'nia', gesture: 'point', text: message(l, 'sail.road-6') },
        { speaker: 'player', gesture: 'steady', text: message(l, 'sail.road-7') },
        { speaker: 'nia', gesture: 'listen', text: message(l, 'sail.road-8') },
      ]
  }
}
