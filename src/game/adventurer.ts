import { species } from './species.js'
import type { StoryProgress, StoryTask } from '../types/story.js'
import type { Gear, GearId, Adventurer, CharacterSheet } from '../types/adventurer.js'

export const GEAR: readonly Gear[] = [
  { id: 'paring', slot: 'weapon', cost: 0, bonus: 1 },
  { id: 'knife', slot: 'weapon', cost: 35, bonus: 2 },
  { id: 'coat', slot: 'armor', cost: 45, bonus: 1 },
  { id: 'shoes', slot: 'boots', cost: 30, bonus: 1 },
  { id: 'sabre', slot: 'weapon', cost: 240, bonus: 4 },
  { id: 'mail', slot: 'armor', cost: 280, bonus: 2 },
  { id: 'waders', slot: 'boots', cost: 185, bonus: 2 },
]
export const STARTER: Adventurer = { combatXP: 0, forged: [], worn: [] }

export const recommendation: Record<StoryTask, number> = {
  'reach-camp': 1,
  'lost-satchel': 1,
  'meet-guide': 1,
  'survey-road': 2,
  'repair-lift': 2,
  'reach-tower': 3,
  'rescue-toma': 4,
  'survey-ridge': 5,
  'find-beacon': 6,
  'restore-west-line': 7,
  'open-blockade': 8,
  'settle-reed-camp': 9,
  'investigate-ferry': 9,
  'investigate-pressure': 10,
  'silence-wreck': 12,
  'raise-chain': 13,
  'still-tide': 14,
  'goose-cart': 14,
  'free-skiffs': 12,
  'cross-causeway': 11,
}

/** Quest XP is derived from unique recorded outcomes and cannot be farmed through repeat visits. */
export function questXP(task: StoryTask): number {
  if (task === 'reach-camp' || task === 'meet-guide') return 45
  if (task === 'lost-satchel') return 25
  return 56 + recommendation[task] * 11
}

/** Level differences matter in both directions, with no reward for trivial opponents. */
export function monsterXP(base: number, enemy: number, player: number): number {
  const gap = enemy - player
  const scale =
    gap >= 0 ? 1 + Math.min(4, gap) * 0.18 : ([1, 0.85, 0.65, 0.45, 0.25, 0.1][-gap] ?? 0)
  return Math.max(0, Math.round(base * scale))
}

/** Resolve equipment IDs only through the catalog. */
export function gear(id: GearId): Gear {
  return GEAR.find((g) => g.id === id)!
}

/** Equip swaps just the same slot. Forging a duplicate does not spend any more supplies. */
export function fit(hero: Adventurer, id: GearId): Adventurer {
  if (!hero.forged.includes(id)) return hero
  const worn = hero.worn.filter((old) => gear(old).slot !== gear(id).slot)
  if (!hero.worn.includes(id)) worn.push(id)
  return { ...hero, worn }
}

export const surveyXP = 40
/** Individual records belonging to the same species share one discovery bonus. */
export function catalogued(a: Adventurer): number {
  return new Set(species.filter((s) => a.bestiary?.includes(s.id)).map((s) => s.beast)).size
}
/** Compute the sheet from permanent XP and the currently worn pieces. */
export function character(p: Pick<StoryProgress, 'completed' | 'hero'>): CharacterSheet {
  const a = p.hero ?? STARTER
  const records = catalogued(a)
  const xp = [...new Set(p.completed)].reduce(
    (sum, id) => sum + questXP(id),
    a.combatXP +
      records * surveyXP +
      (a.pastimes
        ? 22 * a.pastimes.caught.length +
          24 * a.pastimes.cooked.length +
          18 * Math.min(4, a.pastimes.harvests) +
          12 * (a.pastimes.angling + a.pastimes.growing + a.pastimes.cuisine)
        : 0),
  )
  let current = xp,
    level = 1,
    next = 90
  while (level < 50 && current >= next) {
    current -= next
    level++
    next = 78 + level * 12
  }
  if (level === 50) current = next
  let attack = 0,
    armor = Math.floor(level / 4) + Math.floor(records / 4),
    speed = 2 + Math.floor(level / 6)
  for (const item of a.worn) {
    const piece = gear(item)
    if (piece.slot === 'weapon') attack = 4 + Math.floor((level - 1) * 0.75) + piece.bonus
    if (piece.slot === 'armor') armor += piece.bonus
    if (piece.slot === 'boots') speed += piece.bonus
  }
  const cooked = a.pastimes?.cooked
  if (cooked?.includes('soup')) armor++
  if (cooked?.includes('grill') && attack) attack++
  if (cooked?.includes('pickle')) speed++
  if (cooked?.includes('feast')) {
    armor++
    if (attack) attack++
  }
  return { xp, level, current, next, attack, armor, speed }
}
