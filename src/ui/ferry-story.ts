import type { Language } from '../types/localization.js'
import type { Keel, KeelVisit } from '../types/adventurer.js'
import type { SignalLine } from '../types/signal-story.js'
import { message } from '../i18n.js'
import { keelRoute } from '../game/old-ferry.js'
import { decide } from './post-cart.js'

/** The completed rescue entry doubles as the ship's log. Return trips never erase its ending. */
export function shipLog(l: Language, state?: Keel): string {
  switch (state) {
    case 'heard-yard':
      return message(l, 'field.boatVisitFisher')
    case 'heard-fisher':
      return message(l, 'field.boatVisitYard')
    case 'both':
      return message(l, 'field.boatDecide')
    case 'ferry':
      return message(l, 'field.boatPost')
    case 'school':
      return message(l, 'field.boatLoft')
    case 'delivered':
      return message(l, 'field.boatDelivered')
    case 'stitched':
      return message(l, 'field.boatStitched')
    default:
      return message(l, 'field.boatVisitBoth')
  }
}

/** Each keeper remembers what happened, even when the other household received the boat. */
export function dockLines(
  l: Language,
  visitor: KeelVisit,
  state?: Keel,
  ledger = false,
): readonly SignalLine[] {
  const route = keelRoute(state)
  if (visitor === 'post' || visitor === 'loft') {
    const post = visitor === 'post'
    return [
      {
        speaker: visitor,
        text: post ? message(l, 'field.boatMail') : message(l, 'field.boatFinish'),
      },
      {
        speaker: 'player',
        text: post ? message(l, 'field.bellHome') : message(l, 'field.modelHome'),
      },
    ]
  }
  const captain = visitor === 'fisher'
  if (state === 'both')
    return [
      {
        speaker: visitor,
        text: captain ? message(l, 'field.firstRun') : message(l, 'field.firstNail'),
      },
    ]
  if (route) {
    const text = captain
      ? route === 'ferry'
        ? message(l, 'field.boatBack')
        : message(l, 'field.boatNoFerry')
      : route === 'ferry'
        ? message(l, 'field.boatNoSchool')
        : message(l, 'field.boatSchoolBack')
    return [{ speaker: visitor, text }]
  }
  if (captain)
    return [
      { speaker: visitor, text: message(l, 'field.askKey'), gesture: 'offer' },
      {
        speaker: 'player',
        text: ledger ? message(l, 'field.askFare') : message(l, 'field.earlyFare'),
      },
      { speaker: visitor, text: message(l, 'field.answerFare') },
      { speaker: visitor, text: message(l, 'field.askFerry') },
    ]
  return [
    { speaker: visitor, text: message(l, 'field.askKeel'), gesture: 'brace' },
    { speaker: 'player', text: message(l, 'field.askBunks'), gesture: 'inspect' },
    { speaker: visitor, text: message(l, 'field.askSchool'), gesture: 'sigh' },
    { speaker: visitor, text: message(l, 'field.askNail'), gesture: 'point' },
  ]
}

/** A deliberate second visit after hearing both households is required for the handover. */
export function chooseBoat(root: HTMLElement, l: Language, visit: KeelVisit): Promise<boolean> {
  const ferry = visit === 'fisher'
  return decide(
    root,
    l,
    message(l, 'field.oldFerryTitle'),
    ferry ? message(l, 'field.backKey') : message(l, 'field.pullNail'),
    ferry ? message(l, 'field.keyAction') : message(l, 'field.keelAction'),
    message(l, 'field.boatWarning'),
  )
}
