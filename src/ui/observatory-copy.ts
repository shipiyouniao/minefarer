import { message } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { ObservatorySceneId } from '../types/observatory.js'
import type { SignalLine } from '../types/signal-story.js'
import type { FloorPower, PowerReadiness } from '../types/floor-power.js'

/** Mechanism feedback is short enough to read while keeping the board in view. */
export function powerHint(
  language: Language,
  state: PowerReadiness,
  purpose: FloorPower['purpose'] = 'observation',
  ferry = false,
): string {
  switch (state) {
    case 'covered':
      return message(language, 'ridge.covered')
    case 'clue':
      return message(language, 'ridge.clue')
    case 'unpowered':
      return message(language, 'ridge.unpowered')
    case 'recorded':
      return ferry
        ? message(language, 'ferry.recorded')
        : purpose === 'restoration'
          ? message(language, 'finale.recorded')
          : purpose === 'drainage'
            ? message(language, 'waterway.recorded')
            : message(language, 'ridge.recorded')
    case 'ready':
      return message(language, 'ridge.ready')
  }
}

/** Use literal locale keys so every authored floor remains covered by translation checks. */
export function observatoryFloorName(language: Language, floor: number): string {
  return floor === 1
    ? message(language, 'ridge.floor-1')
    : floor === 2
      ? message(language, 'ridge.floor-2')
      : message(language, 'ridge.floor-3')
}

/** Script answers follow the observation just made; the ending gives a usable destination. */
export function observatoryLines(
  language: Language,
  scene: ObservatorySceneId,
): readonly SignalLine[] {
  switch (scene) {
    case 'ridge-entry':
      return [
        { speaker: 'nia', text: message(language, 'ridge.entry-1'), gesture: 'inspect' },
        { speaker: 'player', text: message(language, 'ridge.entry-2') },
        { speaker: 'nia', text: message(language, 'ridge.entry-3'), gesture: 'point' },
      ]
    case 'ridge-reading':
      return [
        { speaker: 'nia', text: message(language, 'ridge.reading-1'), gesture: 'startle' },
        { speaker: 'player', text: message(language, 'ridge.reading-2'), gesture: 'point' },
        { speaker: 'nia', text: message(language, 'ridge.reading-3') },
      ]
    case 'ridge-pair':
      return [
        { speaker: 'nia', text: message(language, 'ridge.pair-1') },
        { speaker: 'player', text: message(language, 'ridge.pair-2') },
        { speaker: 'nia', text: message(language, 'ridge.pair-3') },
      ]
    case 'ridge-beacon':
      return [
        { speaker: 'nia', text: message(language, 'ridge.beacon-1') },
        { speaker: 'player', text: message(language, 'ridge.beacon-2'), gesture: 'brace' },
        { speaker: 'nia', text: message(language, 'ridge.beacon-3'), gesture: 'inspect' },
      ]
    case 'ridge-found':
      return [
        { speaker: 'nia', text: message(language, 'ridge.found-1'), gesture: 'inspect' },
        { speaker: 'player', text: message(language, 'ridge.found-2'), gesture: 'listen' },
        { speaker: 'nia', text: message(language, 'ridge.found-3'), gesture: 'listen' },
        { speaker: 'player', text: message(language, 'ridge.found-4'), gesture: 'steady' },
        { speaker: 'nia', text: message(language, 'ridge.found-5'), gesture: 'offer' },
      ]
    case 'ridge-camp':
      return [
        { speaker: 'nia', text: message(language, 'ridge.camp-1'), gesture: 'listen' },
        { speaker: 'player', text: message(language, 'ridge.camp-2'), gesture: 'sigh' },
        { speaker: 'nia', text: message(language, 'ridge.camp-3'), gesture: 'steady' },
      ]
  }
}
