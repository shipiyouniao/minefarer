import type { StoryProgress } from '../types/story.js'
import type { Letter, Dispatch } from '../types/adventurer.js'
import { STARTER } from './adventurer.js'

/** A sent application moves Toma to the shipyard in both maps and in camp pathfinding. */
export function tomaAtCamp(p: StoryProgress): boolean {
  return !!p.facts?.includes('toma-rescued') && p.hero?.letter !== 'mail'
}

/** Only a rescued passenger with a working lift can ask for the last seat. */
export function lastCart(p: StoryProgress): boolean {
  return (
    !!p.facts?.includes('chapter-one-cleared') &&
    tomaAtCamp(p) &&
    (!p.hero?.letter || p.hero.letter === 'returned' || p.hero.letter === 'letter') &&
    !p.facts.includes('reed-camp-reached')
  )
}

/** Delivered and undelivered letters keep distinct consequences in the same slot. */
export function dispatchCart(p: StoryProgress, move: Dispatch): StoryProgress | null {
  const state = p.hero?.letter
  if (!lastCart(p)) return null
  if (move === 'letter' ? state !== undefined && state !== 'returned' : state !== 'letter')
    return null
  return { ...p, hero: { ...(p.hero ?? STARTER), letter: move } }
}

/** Commit only on successful departure. Preview, retreat and a canceled crossing leave time to return. */
export function departPass(p: StoryProgress): StoryProgress {
  if (p.facts?.includes('reed-camp-reached') || !p.facts?.includes('chapter-one-cleared')) return p
  const hero = p.hero ?? STARTER
  const letter: Letter = !p.facts.includes('toma-rescued')
    ? 'late'
    : hero.letter === 'letter'
      ? 'missed'
      : (hero.letter ?? 'slept')
  return { ...p, hero: { ...hero, letter } }
}

/** The mail route supplies the shipyard. The counterweight can carry a street of homes instead. */
export function tomaWork(
  p: StoryProgress,
): 'shipyard' | 'counterweight' | 'injured' | 'prototype' | 'waiting' {
  switch (p.hero?.letter) {
    case 'mail':
      return 'shipyard'
    case 'supper':
      return 'counterweight'
    case 'late':
      return 'injured'
    case 'missed':
    case 'slept':
    case 'returned':
      return 'prototype'
    default:
      return 'waiting'
  }
}
