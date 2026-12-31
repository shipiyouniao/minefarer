import { message } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { SignalLine } from '../types/signal-story.js'
import type {
  RecollectionFloor,
  RegionalPerformanceId,
  RecollectionFloorCopy,
} from '../types/recollection.js'
import type { EncounterKind } from '../types/tactical.js'
import type { DungeonSprite } from '../types/dungeon-ui.js'

/** Familiar chapter mechanisms keep concise names and concrete actions in every locale. */
export function recollectionFloorCopy(
  language: Language,
  kind: RecollectionFloor,
): RecollectionFloorCopy {
  switch (kind) {
    case 'causeway':
      return {
        name: message(language, 'causeway.recollection'),
        note: message(language, 'causeway.randomNote'),
      }
    case 'tidal':
      return {
        name: message(language, 'recollection.tidal'),
        note: message(language, 'recollection.tidal-note'),
      }
    case 'river':
      return {
        name: message(language, 'recollection.river'),
        note: message(language, 'recollection.river-note'),
      }
    case 'ordinary':
      return {
        name: message(language, 'recollection.ordinary'),
        note: message(language, 'recollection.ordinary-note'),
      }
    case 'relay':
      return {
        name: message(language, 'recollection.relay'),
        note: message(language, 'recollection.relay-note'),
      }
    case 'routing':
      return {
        name: message(language, 'recollection.routing'),
        note: message(language, 'recollection.routing-note'),
      }
  }
}

/** Mechanics are visible before a first encounter without revealing a hidden tile or a reward. */
export function guardianNote(l: Language, kind: EncounterKind): string {
  switch (kind) {
    case 'bastion':
      return message(l, 'field.lanternRelay')
    case 'brood':
      return message(l, 'field.lanternBrood')
    case 'mirror':
      return message(l, 'field.lanternMirror')
    case 'magnetic':
      return message(l, 'field.lanternMagnet')
    case 'clock':
      return message(l, 'field.lanternClock')
    case 'echo':
      return message(l, 'field.lanternEcho')
    case 'matrix':
      return message(l, 'field.lanternMatrix')
    case 'tide':
      return message(l, 'field.lanternTide')
    case 'keelcrab':
      return message(l, 'field.lanternCrab')
  }
}

/** Catalog portraits do not need fabricated tactical state merely to choose a sprite. */
export function recollectionBossSprite(kind: EncounterKind): DungeonSprite {
  switch (kind) {
    case 'keelcrab':
      return 'keelcrab'
    case 'bastion':
      return 'bastion'
    case 'brood':
      return 'brood-queen'
    case 'mirror':
      return 'mirror-dawn'
    case 'magnetic':
      return 'magnetic-knight'
    case 'clock':
      return 'clock-mage'
    case 'echo':
      return 'echo-warden'
    case 'matrix':
      return 'matrix-overseer'
    case 'tide':
      return 'tidekeeper'
  }
}

/** Follow the ferry clue through a short camp exchange, with the existing voiced cast. */
export function regionalLines(
  language: Language,
  scene: RegionalPerformanceId,
): readonly SignalLine[] {
  if (scene === 'ferry-lead')
    return [
      { speaker: 'nia', text: message(language, 'ferry.lead-1'), gesture: 'inspect' },
      { speaker: 'player', text: message(language, 'ferry.lead-2'), gesture: 'point' },
      { speaker: 'nia', text: message(language, 'ferry.lead-3') },
    ]
  if (scene === 'reed-arrival')
    return [
      { speaker: 'player', text: message(language, 'recollection.arrival-1'), gesture: 'listen' },
      { speaker: 'nia', text: message(language, 'recollection.arrival-2'), gesture: 'point' },
      { speaker: 'nia', text: message(language, 'recollection.arrival-3'), gesture: 'inspect' },
      { speaker: 'player', text: message(language, 'recollection.arrival-4'), gesture: 'sigh' },
      { speaker: 'nia', text: message(language, 'recollection.arrival-5'), gesture: 'steady' },
      { speaker: 'nia', text: message(language, 'recollection.arrival-6'), gesture: 'point' },
    ]
  return [
    { speaker: 'player', text: message(language, 'recollection.light-1'), gesture: 'inspect' },
    { speaker: 'nia', text: message(language, 'recollection.light-2'), gesture: 'point' },
    { speaker: 'player', text: message(language, 'recollection.light-3'), gesture: 'startle' },
    { speaker: 'nia', text: message(language, 'recollection.light-4') },
    { speaker: 'player', text: message(language, 'recollection.light-5') },
  ]
}

/** The same generated lantern appears on its physical pier and in the preparation screen. */
export function recollectionLantern(): string {
  return `<img class="recollection-lantern" src="${import.meta.env.BASE_URL}assets/story/recollection-lantern.png" alt="" width="128" height="128" draggable="false">`
}
