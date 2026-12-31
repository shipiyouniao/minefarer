import { message } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { SignalCopy, SignalLine, SignalSceneId } from '../types/signal-story.js'

/** Resolve concise mechanism labels from the shared, validated locale catalog. */
export function signalCopy(language: Language): SignalCopy {
  return {
    title: message(language, 'signal.title'),
    floors: [
      message(language, 'signal.floor-1'),
      message(language, 'signal.floor-2'),
      message(language, 'signal.floor-3'),
    ],
    relay: message(language, 'signal.relay'),
    gate: message(language, 'signal.gate'),
    released: message(language, 'signal.released'),
    ready: message(language, 'signal.ready'),
    solve: message(language, 'signal.solve'),
    record: message(language, 'signal.record'),
    optional: message(language, 'signal.optional'),
    continue: message(language, 'signal.continue'),
    nia: message(language, 'signal.nia'),
    player: message(language, 'signal.player'),
    lumi: message(language, 'signal.lumi'),
    guardian: message(language, 'signal.guardian'),
    complete: message(language, 'signal.complete'),
  }
}

/** Keep speaker order and outcome branches independent of the translated script. */
export function signalLines(
  language: Language,
  scene: SignalSceneId,
  recordSaved: boolean,
): readonly SignalLine[] {
  switch (scene) {
    case 'quarry-rumor':
      return [
        { speaker: 'lumi', text: message(language, 'rail.rumor-1'), gesture: 'listen' },
        { speaker: 'player', text: message(language, 'rail.rumor-2'), gesture: 'listen' },
        { speaker: 'lumi', text: message(language, 'rail.rumor-3'), gesture: 'point' },
      ]
    case 'tower-response':
      return [
        {
          speaker: 'player',
          text: message(language, 'signal.tower-response-1'),
          gesture: 'listen',
        },
        { speaker: 'nia', text: message(language, 'signal.tower-response-2'), gesture: 'startle' },
        { speaker: 'player', text: message(language, 'signal.tower-response-3') },
        { speaker: 'nia', text: message(language, 'signal.tower-response-4'), gesture: 'point' },
        {
          speaker: 'player',
          text: message(language, 'signal.tower-response-5'),
          gesture: 'listen',
        },
      ]

    case 'entry':
      return [
        { speaker: 'nia', text: message(language, 'signal.entry-1'), gesture: 'brace' },
        { speaker: 'player', text: message(language, 'signal.entry-2') },
        { speaker: 'lumi', text: message(language, 'signal.entry-3'), gesture: 'point' },
      ]
    case 'connected':
      return [
        { speaker: 'nia', text: message(language, 'signal.connected-1'), gesture: 'point' },
        { speaker: 'guardian', text: message(language, 'signal.connected-2') },
        { speaker: 'player', text: message(language, 'signal.connected-3'), gesture: 'point' },
        { speaker: 'nia', text: message(language, 'signal.connected-4'), gesture: 'inspect' },
      ]
    case 'archive':
      return [
        { speaker: 'nia', text: message(language, 'signal.archive-1'), gesture: 'point' },
        { speaker: 'player', text: message(language, 'signal.archive-2'), gesture: 'listen' },
        { speaker: 'nia', text: message(language, 'signal.archive-3') },
      ]
    case 'record':
      return [
        { speaker: 'player', text: message(language, 'signal.record-1'), gesture: 'inspect' },
        { speaker: 'nia', text: message(language, 'signal.record-2'), gesture: 'raise' },
      ]
    case 'prison':
      return [
        { speaker: 'nia', text: message(language, 'signal.prison-1'), gesture: 'greet' },
        { speaker: 'lumi', text: message(language, 'signal.prison-2'), gesture: 'brace' },
      ]
    case 'rescued':
      return [
        { speaker: 'guardian', text: message(language, 'signal.rescued-1') },
        { speaker: 'nia', text: message(language, 'signal.rescued-2'), gesture: 'sigh' },
        {
          speaker: 'nia',
          text: recordSaved
            ? message(language, 'signal.rescued-3-saved')
            : message(language, 'signal.rescued-3-skipped'),
        },
      ]
    case 'camp':
      return [
        { speaker: 'nia', text: message(language, 'signal.camp-1'), gesture: 'point' },
        {
          speaker: 'nia',
          text: recordSaved
            ? message(language, 'signal.camp-2-saved')
            : message(language, 'signal.camp-2-skipped'),
        },
        { speaker: 'player', text: message(language, 'signal.camp-3'), gesture: 'inspect' },
        { speaker: 'nia', text: message(language, 'signal.camp-4') },
      ]
  }
}
