import type { CharacterSheet } from '../types/adventurer.js'
import { generateBattle } from './battle-arena.js'
import { adjacentSteps } from './variant-board.js'
import { act, chordTargets, neighbors } from './engine.js'
import type { Game } from '../types/game.js'
import type { Contact, Den, WildPlan, WildBlock } from '../types/wildlife.js'
import { hike } from './countryside.js'
import { index, width } from './wild-country.js'
import { monsterXP } from './adventurer.js'

/** Off the paths, away from facilities and first-time movement lessons. */
export const dens: readonly Den[] = [
  { area: 'trail', home: index(76, 122), beast: 'stag', level: 1 },
  { area: 'approach', home: index(100, 101), beast: 'fox', level: 2 },
  { area: 'north-road', home: index(174, 80), beast: 'fox', level: 3 },
  { area: 'quarry-yard', home: index(180, 95), beast: 'stag', level: 4 },
  { area: 'quarry-passage', home: index(156, 124), beast: 'fox', level: 5 },
  { area: 'quarry-machine', home: index(136, 116), beast: 'stag', level: 5 },
  { area: 'tower-landing', home: index(176, 51), beast: 'stag', level: 4 },
  { area: 'northwest-bridge', home: index(140, 66), beast: 'fox', level: 7 },
  { area: 'blockade-pass', home: index(107, 59), beast: 'stag', level: 8 },
  { area: 'old-ferry', home: index(47, 37), beast: 'ray', level: 9 },
  { area: 'driftwood-bank', home: index(72, 18), beast: 'moth', level: 10 },
  { area: 'split-bank', home: index(41, 49), beast: 'ray', level: 11 },
  { area: 'upstream-steps', home: index(10, 58), beast: 'moth', level: 12 },
]

/** Only the hunter hears runs. The ray only charges down clear straight channels. */
export function pursue(
  den: Den,
  player: number,
  walked: number,
  clear: (i: number) => boolean,
): Contact | null {
  const { home, beast } = den
  if (beast === 'stag' || beast === 'moth' || !clear(player) || home === player) return null
  const dx = Math.abs((home % width) - (player % width)),
    dz = Math.abs(Math.floor(home / width) - Math.floor(player / width))
  if (beast === 'fox' ? walked < 3 || dx + dz > 3 : (dx !== 0 && dz !== 0) || dx + dz > 4)
    return null
  const path = hike(
    home,
    player,
    (n) =>
      clear(n) &&
      Math.abs((n % width) - (home % width)) +
        Math.abs(Math.floor(n / width) - Math.floor(home / width)) <=
        4,
    true,
  )
  if (!path || path.length > (beast === 'fox' ? 3 : dx + dz)) return null
  return { den, route: path }
}

/** Small arenas use the same generator and public-clue solver as the guardian battles. */
export class Skirmish {
  readonly maxLife: number
  readonly maxFoe: number
  readonly xp: number
  readonly supplies: number
  readonly budget: number
  readonly den: Den
  readonly stats: CharacterSheet
  readonly enemy: number
  readonly lamp: number
  readonly walls: readonly number[]
  readonly scorched = new Set<number>()
  game: Game
  player: number
  life: number
  hp: number
  points: number
  turn = 1
  dealt = 0
  taken = 0
  struck = false
  exposed = false
  targets: number[] = []
  flash: readonly number[] = []
  /** Worn gear improves melee, incoming damage and the distance that can be covered per turn. */
  constructor(den: Den, stats: CharacterSheet) {
    this.den = den
    this.stats = stats
    this.maxLife = this.life = 13 + stats.level * 2
    this.maxFoe = this.hp = 10 + den.level * 3
    this.budget = this.points = Math.min(6, 2 + stats.speed)
    this.xp = monsterXP(42 + den.level * 3, den.level, stats.level)
    this.supplies = 9 + den.level * 3
    const width = den.level >= 9 ? 8 : 7
    const board = generateBattle({ width, height: width, mines: width + 1 }, den.home, 1)
    this.game = board.game
    this.player = board.entrance
    this.enemy = board.boss
    this.lamp = den.beast === 'moth' ? board.objectives[0]! : -1
    this.walls = board.walls
    this.announce()
  }

  /** Attack lanes stay frozen until the player ends the turn. */
  private announce(): void {
    const { player, turn, game, den } = this
    const w = game.config.width
    this.targets = game.cells.flatMap((_, i) => {
      if (this.walls.includes(i)) return []
      const dx = (i % w) - (player % w),
        dz = Math.floor(i / w) - Math.floor(player / w)
      const hit =
        den.beast === 'stag'
          ? turn % 2
            ? dz === 0
            : dx === 0
          : den.beast === 'fox'
            ? Math.abs(dx) + Math.abs(dz) <= 1
            : den.beast === 'ray'
              ? Math.abs(turn % 2 ? dx : dz) <= 1
              : Math.abs(dx) === Math.abs(dz)
      return hit ? [i] : []
    })
  }

  /** Route to the last open tile before digging. No path or cost can inspect hidden mines. */
  private path(target: number): number[] | null {
    const queue = [this.player],
      parents = new Map([[this.player, this.player]])
    for (const i of queue) {
      if (i === target) {
        const route = [i]
        while (route[0] !== this.player) route.unshift(parents.get(route[0]!)!)
        return route
      }
      for (const j of adjacentSteps(this.game, i)) {
        if (parents.has(j) || this.walls.includes(j)) continue
        if (j !== target && this.game.cells[j]!.visibility !== 'revealed') continue
        parents.set(j, i)
        queue.push(j)
      }
    }
    return null
  }

  /** Direct clicks share one planning rule with the keyboard and the melee shortcut. */
  plan(i: number, secondary = false): WildPlan | WildBlock {
    if (!this.life || !this.hp) return 'over'
    const cell = this.game.cells[i]
    const base = { target: i, cost: 0, path: [this.player] }
    if (i === -1) return { ...base, action: 'end' }
    if (i === this.enemy && !secondary) {
      if (!adjacentSteps(this.game, this.player).includes(i)) return 'range'
      if (this.den.beast === 'moth' && !this.exposed) return 'glow'
      if (this.den.beast === 'stag' && !this.exposed) return 'shell'
      if (this.struck) return 'spent'
      return this.points < 2 ? 'points' : { ...base, action: 'attack', cost: 2 }
    }
    if (!cell || this.walls.includes(i) || this.scorched.has(i)) return 'approach'
    if (secondary && cell.visibility !== 'revealed') return { ...base, action: 'flag' }
    if (secondary) {
      return chordTargets(this.game, i).some((j) => !this.walls.includes(j))
        ? { ...base, action: 'chord' }
        : 'flags'
    }
    if (cell.visibility === 'flagged' || i === this.player) return 'approach'
    const path = this.path(i)
    if (!path) return 'approach'
    if (path.length - 1 > this.points) return 'points'
    return {
      ...base,
      path,
      action: cell.visibility === 'hidden' ? 'open' : 'step',
      cost: path.length - 1,
    }
  }

  /** Resolve a mine once and leave its flag in place. Blank floods never pass through the foe. */
  private dig(indices: readonly number[]): void {
    const cells = [...this.game.cells]
    const queue = [...indices]
    for (const i of queue) {
      const c = cells[i]!
      if (this.walls.includes(i) || c.visibility !== 'hidden') continue
      if (c.mine) {
        this.scorched.add(i)
        cells[i] = { ...c, visibility: 'flagged' }
        this.taken = Math.min(this.life, 5 + Math.floor(this.den.level / 2))
        this.life -= this.taken
        break
      }
      cells[i] = { ...c, visibility: 'revealed' }
      if (!c.adjacent) queue.push(...neighbors(this.game.config, i))
    }
    this.game = { ...this.game, cells }
  }

  /** Commit only after arrival. A missed fox pounce doubles the next strike. */
  act(i: number, secondary = false): boolean {
    const order = this.plan(i, secondary)
    if (typeof order === 'string') return false
    this.flash = []
    this.dealt = this.taken = 0
    this.points -= order.cost
    if (order.action === 'end') {
      this.flash = this.targets
      const hit = this.targets.includes(this.player)
      const species = this.den.beast
      if (hit) {
        const danger = 4 + this.den.level + (species === 'fox' ? 2 : 0)
        this.taken = Math.min(this.life, Math.max(1, danger - this.stats.armor))
        this.life -= this.taken
      }
      if (species === 'stag' || species === 'fox') this.exposed = !hit
      this.turn++
      this.struck = false
      this.points = this.budget
      this.announce()
    } else if (order.action === 'attack') {
      const bonus = this.exposed && this.den.beast !== 'moth'
      this.dealt = Math.min(this.hp, this.stats.attack * (bonus ? 2 : 1))
      this.hp -= this.dealt
      this.struck = true
    } else if (order.action === 'flag') this.game = act(this.game, { type: 'flag', index: i })
    else if (order.action === 'chord') this.dig(chordTargets(this.game, i))
    else {
      if (order.action === 'open') this.dig([i])
      this.player = this.scorched.has(i) ? order.path.at(-2)! : i
      if (order.path.includes(this.lamp)) this.exposed = true
    }
    return true
  }
}
