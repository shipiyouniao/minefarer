import type { Keel, KeelVisit } from '../types/adventurer.js'
import type { StoryProgress } from '../types/story.js'
import { atDesk } from './pastimes.js'
import { STARTER } from './adventurer.js'

/** Only a story rescue transfers ownership. A memory of the fight leaves the boat where it was. */
export function ferryStops(p: StoryProgress): readonly KeelVisit[] {
  if (p.facts?.includes('ferry-sold') || !p.facts?.includes('wreck-silenced')) return []
  switch (p.hero?.keel) {
    case 'heard-fisher':
      return ['boatshop']
    case 'heard-yard':
      return ['fisher']
    case 'ferry':
      return ['post']
    case 'school':
      return ['loft']
    case 'delivered':
    case 'stitched':
      return []
    default:
      return ['fisher', 'boatshop']
  }
}

/** The same decision drives the town, the voyage log and the two keepers' later replies. */
export function keelRoute(step?: Keel): 'ferry' | 'school' | undefined {
  if (step === 'ferry' || step === 'delivered') return 'ferry'
  if (step === 'school' || step === 'stitched') return 'school'
  return undefined
}

/** No silent choice on arrival, reload or closing the question. Each route ends at a different desk. */
export function recordKeel(
  p: StoryProgress,
  visit: KeelVisit,
  confirm: boolean,
): StoryProgress | null {
  if (!ferryStops(p).includes(visit) || !atDesk(p, visit)) return null
  const hero = p.hero ?? STARTER
  const state = hero.keel
  if (confirm !== (state === 'both')) return null
  const keel: Keel =
    visit === 'post'
      ? 'delivered'
      : visit === 'loft'
        ? 'stitched'
        : confirm
          ? visit === 'fisher'
            ? 'ferry'
            : 'school'
          : state
            ? 'both'
            : visit === 'fisher'
              ? 'heard-fisher'
              : 'heard-yard'
  return { ...p, hero: { ...hero, keel } }
}
