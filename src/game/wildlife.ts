import type { CharacterSheet } from '../types/adventurer.js'
import type { Trail } from './trail.js'
import type { Contact, Den, WildPlan, WildBlock } from '../types/wildlife.js'
import { hike, steps } from './countryside.js'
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
  if (beast === 'fox') {
    const enemy = path.at(-1)
    /** Only two open steps away from the traveler can clear the cross of a pounce. */
    const free = (n: number) => n !== home && n !== enemy && n !== player && clear(n)
    if (!steps(player).some((n) => free(n) && steps(n).some(free))) return null
  }
  return { den, route: path }
}

/** The journal and the encounter use the same life total at every level. */
export function beastHealth(den: Den): number {
  return 10 + den.level * 3
}

/** Resolve combat on the connected wilderness around the actual interception point. */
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
  readonly trail: Trail
  readonly ground = new Set<number>()
  readonly radius = 5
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
  /** Take the last step of a pursuit, not the animal's sleeping spot, as the attack origin. */
  constructor(
    contact: Contact,
    stats: CharacterSheet,
    trail: Trail,
    visible: (i: number) => boolean,
  ) {
    if (trail.position === null) throw Error('Encounter requires outdoor footing')
    const den = contact.den
    this.trail = trail
    this.player = trail.position
    this.enemy = contact.route.at(-1)!
    this.den = den
    this.stats = stats
    this.maxLife = this.life = 13 + stats.level * 2
    this.maxFoe = this.hp = beastHealth(den)
    this.budget = this.points = Math.min(6, 2 + stats.speed)
    this.xp = monsterXP(42 + den.level * 3, den.level, stats.level)
    this.supplies = 9 + den.level * 3

    const land = trail.land
    this.ground.add(this.player)
    for (const i of this.ground)
      for (const n of steps(i)) {
        const t = land.cells[n]
        if (
          !t ||
          !visible(n) ||
          t.place ||
          t.site ||
          t.plot ||
          t.bridge ||
          land.caches.has(n) ||
          n === this.enemy ||
          n === den.home ||
          this.distance(n) > this.radius
        )
          continue
        this.ground.add(n)
      }
    // An accessible lamp works even in a narrow bend. Never place one behind a mine.
    const safe = new Set([this.player])
    for (const i of safe)
      for (const n of steps(i)) if (this.ground.has(n) && trail.safe(n)) safe.add(n)
    this.lamp =
      den.beast === 'moth'
        ? ([...safe]
            .filter((n) => n !== this.player)
            .sort((a, b) => Math.abs(this.distance(a) - 3) - Math.abs(this.distance(b) - 3))[0] ??
          this.player)
        : -1
    this.exposed = this.lamp === this.player
    this.announce()
  }
  /** A fixed local engagement range keeps town services and other encounters independent. */
  private distance(i: number): number {
    return Math.max(
      Math.abs((i % width) - (this.enemy % width)),
      Math.abs(Math.floor(i / width) - Math.floor(this.enemy / width)),
    )
  }
  /** Freeze the preview before the player spends any action points. */
  private announce(): void {
    const { player, den, turn } = this
    this.targets = [...this.ground].filter((i) => {
      const dx = (i % width) - (player % width),
        dz = Math.floor(i / width) - Math.floor(player / width)
      return den.beast === 'stag'
        ? turn % 2
          ? dz === 0
          : dx === 0
        : den.beast === 'fox'
          ? Math.abs(dx) + Math.abs(dz) <= 1
          : den.beast === 'ray'
            ? Math.abs(turn % 2 ? dx : dz) <= 1
            : Math.abs(dx) === Math.abs(dz)
    })
  }
  /** Chords count the actual eight neighbors and only dig the outdoor cells inside reach. */
  private chord(i: number): number[] {
    const around = this.trail.land.around(i)
    const clue = this.trail.land.nearby.get(i)
    if (!clue || around.filter((n) => this.trail.flags.has(n)).length !== clue) return []
    return around.filter(
      (n) => this.ground.has(n) && !this.trail.safe(n) && !this.trail.flags.has(n),
    )
  }
  /** Direct clicks, short steps, flagging and melee use global terrain indices. */
  plan(i: number, secondary = false): WildPlan | WildBlock {
    if (!this.life || !this.hp) return 'over'
    const base = { target: i, cost: 0, path: [this.player] }
    if (i === -1) return { ...base, action: 'end' }
    if (i === this.enemy && !secondary) {
      if (!steps(this.player).includes(i)) return 'range'
      if (this.den.beast === 'moth' && !this.exposed) return 'glow'
      if (this.den.beast === 'stag' && !this.exposed) return 'shell'
      if (this.struck) return 'spent'
      return this.points < 2 ? 'points' : { ...base, action: 'attack', cost: 2 }
    }

    const { trail } = this
    if (!this.ground.has(i) || trail.triggered.has(i)) return 'approach'
    if (secondary) {
      if (!trail.safe(i)) return { ...base, action: 'flag' }
      return this.chord(i).length ? { ...base, action: 'chord' } : 'flags'
    }
    if (trail.flags.has(i) || i === this.player) return 'approach'
    const path = hike(this.player, i, (n) => this.ground.has(n) && (n === i || trail.safe(n)))
    if (!path) return 'approach'
    if (path.length - 1 > this.points) return 'points'
    return { ...base, path, cost: path.length - 1, action: trail.safe(i) ? 'step' : 'open' }
  }
  /** The trail records the triggered flag. Combat stamina absorbs the explosion once. */
  private dig(indices: readonly number[]): void {
    for (const i of indices)
      if (this.trail.excavate(i, (n) => this.ground.has(n))) {
        this.taken = Math.min(this.life, 5 + Math.floor(this.den.level / 2))
        this.life -= this.taken
        break
      }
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
    } else if (order.action === 'flag') {
      if (!this.trail.flags.delete(i)) this.trail.flags.add(i)
    } else if (order.action === 'chord') this.dig(this.chord(i))
    else {
      if (order.action === 'open') this.dig([i])
      this.player = this.trail.position = this.trail.safe(i) ? i : order.path.at(-2)!
      if (order.path.includes(this.lamp)) this.exposed = true
    }
    return true
  }
}
