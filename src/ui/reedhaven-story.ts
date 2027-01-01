import { message } from '../i18n.js'
import { tomaWork } from '../game/post-cart.js'
import type { StoryProgress } from '../types/story.js'
import type { Language } from '../types/localization.js'
import type { RegionalPerformanceId } from '../types/recollection.js'
import type { SignalLine, MorningScene } from '../types/signal-story.js'

/** At breakfast, the cart that left Lanternrest determines who is at the pier. */
function breakfast(l: Language, story: StoryProgress): readonly SignalLine[] {
  const branch = tomaWork(story)
  if (branch === 'waiting') return []
  const variants: Record<MorningScene, readonly SignalLine[]> = {
    shipyard: [
      { speaker: 'player', text: message(l, 'morning.mail1'), gesture: 'point' },
      { speaker: 'toma', text: message(l, 'morning.mail2'), gesture: 'greet' },
      { speaker: 'toma', text: message(l, 'morning.mail3'), gesture: 'sigh' },
    ],
    counterweight: [
      { speaker: 'player', text: message(l, 'morning.supper1'), gesture: 'startle' },
      { speaker: 'nia', text: message(l, 'morning.supper2'), gesture: 'inspect' },
      { speaker: 'nia', text: message(l, 'morning.supper3'), gesture: 'offer' },
    ],
    injured: [
      { speaker: 'fisher', text: message(l, 'morning.injury1'), gesture: 'greet' },
      { speaker: 'player', text: message(l, 'morning.injury2'), gesture: 'sigh' },
      { speaker: 'fisher', text: message(l, 'morning.injury3'), gesture: 'brace' },
    ],
    prototype: [
      { speaker: 'post', text: message(l, 'morning.sketch1'), gesture: 'offer' },
      { speaker: 'player', text: message(l, 'morning.sketch2'), gesture: 'inspect' },
      { speaker: 'post', text: message(l, 'morning.sketch3'), gesture: 'point' },
    ],
  }
  return variants[branch].map((line) => ({ ...line, morning: branch }))
}

/** The inn and breakfast belong to the first arrival. The lantern stays an optional visit. */
export function regionalLines(
  language: Language,
  scene: RegionalPerformanceId,
  story: StoryProgress,
): readonly SignalLine[] {
  if (scene === 'ferry-lead')
    return [
      { speaker: 'nia', text: message(language, 'ferry.lead-1'), gesture: 'inspect' },
      { speaker: 'player', text: message(language, 'ferry.lead-2'), gesture: 'point' },
      { speaker: 'nia', text: message(language, 'ferry.lead-3'), gesture: 'steady' },
    ]
  if (scene === 'reed-arrival')
    return [
      { speaker: 'player', text: message(language, 'recollection.arrival-1'), gesture: 'listen' },
      { speaker: 'nia', text: message(language, 'recollection.arrival-2'), gesture: 'point' },
      { speaker: 'nia', text: message(language, 'recollection.arrival-3'), gesture: 'inspect' },
      { speaker: 'player', text: message(language, 'recollection.arrival-4'), gesture: 'sigh' },
      { speaker: 'nia', text: message(language, 'recollection.arrival-5'), gesture: 'steady' },
      { speaker: 'player', text: message(language, 'recollection.arrival-6'), gesture: 'wake' },
      { speaker: 'player', text: message(language, 'morning.rip'), gesture: 'startle' },
      { speaker: 'nia', text: message(language, 'morning.patch'), gesture: 'offer' },
      { speaker: 'nia', text: message(language, 'morning.secret'), gesture: 'nod' },
      ...breakfast(language, story),
    ]
  return [
    { speaker: 'player', text: message(language, 'recollection.light-1'), gesture: 'inspect' },
    { speaker: 'nia', text: message(language, 'recollection.light-2'), gesture: 'point' },
    { speaker: 'player', text: message(language, 'recollection.light-3'), gesture: 'startle' },
    { speaker: 'nia', text: message(language, 'recollection.light-4'), gesture: 'decline' },
    { speaker: 'player', text: message(language, 'recollection.light-5'), gesture: 'offer' },
    { speaker: 'nia', text: message(language, 'morning.bend'), gesture: 'sigh' },
  ]
}
