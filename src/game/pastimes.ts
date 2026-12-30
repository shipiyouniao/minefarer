import { index, width } from './wild-country.js'
import { buildings } from './towns.js'
import { cottage } from './house.js'
import type {
  Pastimes,
  Recipe,
  Rod,
  Fish,
  Tool,
  CraftAction,
  Craft,
  Errand,
  FishingSpot,
} from '../types/pastimes.js'
import type { StoryProgress } from '../types/story.js'
import type { Trade } from '../types/town.js'
import type { Adventurer } from '../types/adventurer.js'
import { joined } from './workbench.js'

export const emptyBook: Pastimes = {
  angling: 0,
  growing: 0,
  cuisine: 0,
  harvests: 0,
  tools: [],
  recipes: [],
  caught: [],
  cooked: [],
  stock: {},
}
export const crafts: readonly Craft[] = ['angling', 'growing', 'cuisine']
export const waters: readonly FishingSpot[] = [
  { id: 'wood', cell: index(117, 144), facing: -1, catch: ['ember', 'silver'] },
  { id: 'quay', cell: index(78, 55), facing: 1, catch: ['perch', 'carp'] },
  { id: 'ferry', cell: index(51, 35), facing: width, catch: ['eel', 'glass'] },
  { id: 'wreck', cell: index(73, 23), facing: width, catch: ['sun', 'sail'] },
]
export const recipes: readonly Recipe[] = [
  { name: 'soup', tool: 'pot', root: 1, price: 0 },
  { name: 'grill', tool: 'pan', root: 0, fish: 'ember', price: 65 },
  { name: 'pickle', tool: 'press', root: 2, price: 48 },
  { name: 'feast', tool: 'pot', root: 1, fish: 'sail', price: 0 },
]
export const fishIds = waters.flatMap((s) => s.catch)
export const dishIds = recipes.map((r) => r.name)
export const tools: readonly Tool[] = ['bamboo', 'reel', 'hoe', 'pot', 'pan', 'press']

/** The first teacher requests a tangible find. Completed local puzzles and rescues count retroactively. */
export const errands: Record<Craft, readonly Errand[]> = {
  angling: [
    { trade: 'clockshop', need: 'woods' },
    { trade: 'post' },
    { trade: 'kitchen', need: 'light' },
    { trade: 'clockshop', pattern: 0 },
    { trade: 'forge', need: 'tram' },
    { trade: 'clockshop' },
  ],
  growing: [
    { trade: 'carpenter', need: 'valley' },
    { trade: 'loft' },
    { trade: 'kitchen', need: 'herb' },
    { trade: 'forge', need: 'charcoal', pattern: 1 },
    { trade: 'boatshop' },
    { trade: 'carpenter' },
  ],
  cuisine: [
    { trade: 'kitchen', need: 'town' },
    { trade: 'inn' },
    { trade: 'fisher', need: 'harvest' },
    { trade: 'boatshop', need: 'wreck' },
    { trade: 'forge', pattern: 2 },
    { trade: 'kitchen' },
  ],
}

/** Only reached desks or a plot inside the appointed dwelling count as work locations. */
export function atDesk(p: StoryProgress, t: Trade): boolean {
  const n = p.trail?.position
  if (n == null) return false
  return buildings.some(
    (b) =>
      b.city === (p.campId ?? 'camp') && b.counters.some((c) => c.trade === t && c.service === n),
  )
}
/** A genuine world discovery is more useful than a checklist of repeated kills. */
export function prepared(p: StoryProgress, e: Errand): boolean {
  const visits = p.trail?.opened ?? []
  switch (e.need) {
    case 'woods':
      return p.completed.includes('meet-guide')
    case 'tram':
      return !!p.facts?.includes('toma-rescued')
    case 'light':
      return visits.includes(index(124, 154))
    case 'valley':
      return !!p.facts?.includes('ferry-channel-cleared')
    case 'town':
      return !!p.facts?.includes('reed-camp-reached')
    case 'herb':
      return visits.includes(buildings.find((b) => b.trade === 'kitchen')!.chest!)
    case 'charcoal':
      return visits.includes(index(176, 148))
    case 'wreck':
      return !!p.facts?.includes('wreck-silenced')
    case 'harvest':
      return (p.hero?.pastimes?.harvests ?? 0) > 0
    default:
      return true
  }
}

/** Price zero is reserved for tasting a dish at its own kitchen. */
export function cost(item: Extract<CraftAction, { type: 'buy' }>['item']): number {
  if (item === 'reel') return 125
  if (item === 'pan') return 85
  if (item === 'press') return 68
  return recipes.find((r) => r.name === item)!.price
}
/** Determine the catch before casting. A different rod attracts a different species. */
export function hookAt(p: StoryProgress, rod: Rod): Fish | null {
  const spot = waters.find((s) => s.cell === p.trail?.position)
  const book = p.hero?.pastimes
  if (!spot || !book || !book.tools.includes(rod) || book.angling !== errands.angling.length)
    return null
  return spot.catch[rod === 'bamboo' ? 0 : 1]
}

/** Commit tool grants, unique discoveries and ingredient costs together with the wallet. */
export function pastime(
  p: StoryProgress,
  money: number,
  a: CraftAction,
): { hero: Adventurer; price: number } | null {
  const hero = p.hero ?? { combatXP: 0, forged: [], worn: [] }
  const book = hero.pastimes ?? emptyBook
  const home = hero.house ?? cottage
  const stock = { ...book.stock }
  let price = 0
  let next = book
  let house = hero.house
  if (a.type === 'quest') {
    const course = errands[a.craft],
      step = book[a.craft],
      e = course[step]
    if (step !== a.step || !e || !atDesk(p, e.trade) || !prepared(p, e)) return null
    if (e.pattern !== undefined && (!a.tiles || !joined(e.pattern, a.tiles))) return null
    const prize: Tool = a.craft === 'angling' ? 'bamboo' : a.craft === 'growing' ? 'hoe' : 'pot'
    const done = step + 1 === course.length
    next = {
      ...book,
      [a.craft]: step + 1,
      tools: done ? [...book.tools, prize] : book.tools,
      recipes: done && a.craft === 'cuisine' ? [...book.recipes, 'soup'] : book.recipes,
    }
  } else if (a.type === 'buy') {
    price = cost(a.item)
    if (money < price) return null
    const item = a.item
    if (item === 'pan' || item === 'press' || item === 'reel') {
      if (!atDesk(p, 'forge') || book.tools.includes(item)) return null
      if (
        item === 'reel'
          ? !book.tools.includes('bamboo') || book.caught.length < 2
          : !book.tools.includes('pot')
      )
        return null
      next = { ...book, tools: [...book.tools, item] }
    } else {
      if (
        !book.tools.includes('pot') ||
        book.recipes.includes(item) ||
        !atDesk(p, item === 'feast' ? 'fisher' : 'kitchen') ||
        item === 'soup'
      )
        return null
      next = { ...book, recipes: [...book.recipes, item] }
    }
  } else if (a.type === 'land') {
    const fish = hookAt(p, a.rod)
    if (
      !fish ||
      !Number.isInteger(a.score) ||
      a.score < 70 ||
      a.score > 100 ||
      waters.find((s) => s.id === a.spot)?.cell !== p.trail?.position
    )
      return null
    stock[fish] = Math.min(999, (stock[fish] ?? 0) + 1)
    next = {
      ...book,
      stock,
      caught: book.caught.includes(fish) ? book.caught : [...book.caught, fish],
    }
  } else if (a.type === 'make') {
    const r = recipes.find((r) => r.name === a.dish)
    if (
      !r ||
      !atDesk(p, 'kitchen') ||
      !book.recipes.includes(r.name) ||
      !book.tools.includes(r.tool) ||
      home.radishes < r.root ||
      (stock[r.name] ?? 0) >= 999
    )
      return null
    if (r.fish) {
      if (!stock[r.fish]) return null
      stock[r.fish] = stock[r.fish]! - 1
    }
    house = { ...home, radishes: home.radishes - r.root }
    stock[r.name] = (stock[r.name] ?? 0) + 1
    next = {
      ...book,
      stock,
      cooked: book.cooked.includes(r.name) ? book.cooked : [...book.cooked, r.name],
    }
  } else {
    if (!stock[a.dish] || !p.trail || p.trail.health >= 3) return null
    stock[a.dish] = stock[a.dish]! - 1
    next = { ...book, stock }
  }
  return { hero: { ...hero, pastimes: next, ...(house ? { house } : {}) }, price }
}
