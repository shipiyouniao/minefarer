import type { CharacterSheet } from '../types/adventurer.js'
import type { Trail } from './trail.js'
import type { Contact, Animal, Opponent, WildPlan, WildBlock } from '../types/wildlife.js'
import { hike, steps } from './countryside.js'
import { width } from './wild-country.js'
import { sentries } from './town-watch.js'
import { monsterXP } from './adventurer.js'

import { Ecology, hunts, span } from './ecology.js'
/** Only the hunter hears runs. The ray only charges down clear straight channels. */
export function pursue(
  animal: Animal,
  player: number,
  walked: number,
  clear: (i: number) => boolean,
): Contact | null {
  const { position, beast } = animal
  if (
    (!animal.hostile && beast !== 'fox' && beast !== 'ray') ||
    !clear(player) ||
    position === player
  )
    return null
  const dx = Math.abs((position % width) - (player % width)),
    dz = Math.abs(Math.floor(position / width) - Math.floor(player / width))
  const range = beast === 'ray' ? 6 : 5
  if (animal.disengaged && dx + dz > 2) return null
  if (dx + dz > range) return null
  if (!animal.hostile) {
    if (beast === 'fox' && walked > 0 && walked < 3 && dx + dz > 1) return null
    if (beast === 'ray' && dx && dz) return null
  }
  const path = hike(position, player, (n) => clear(n) && span(n, position) <= range, true)
  // A sound can carry farther along clear ground, but never around a wall.
  if (!path || path.length !== dx + dz) return null
  if (beast === 'fox' && !animal.hostile) {
    const enemy = path.at(-1)
    /** Only two open steps away from the traveler can clear the cross of a pounce. */
    const free = (n: number) => n !== position && n !== enemy && n !== player && clear(n)
    if (!steps(player).some((n) => free(n) && steps(n).some(free))) return null
  }
  return { animal, route: path }
}

/** One deadline for the entire fight, reset after either manual or timed resolution. */
export class FieldClock {
  interval = 14000
  remaining = this.interval
  /** A readied ray quickens the encounter, never retroactively shortening a visible warning. */
  reset(foes: readonly Opponent[]): void {
    this.remaining = this.interval = foes.some((f) => f.animal.beast === 'ray') ? 8500 : 14000
  }
  /** Return one wave at most, even after a suspended or throttled frame. */
  elapse(ms: number, paused: boolean): boolean {
    if (paused || ms <= 0 || ms > 1000) return false
    this.remaining -= ms
    if (this.remaining > 0) return false
    this.remaining = this.interval
    return true
  }
}

/** One fight on live ground. Other creatures keep foraging between player turns. */
export class Skirmish {
  readonly stats: CharacterSheet
  readonly maxLife: number
  readonly budget: number
  readonly anchor: number
  readonly radius = 6
  readonly ground = new Set<number>()
  readonly trail: Trail
  readonly population: Ecology
  private readonly visible: (i: number) => boolean
  readonly foes: Opponent[] = []
  readonly clock = new FieldClock()
  escaped = false
  private readonly credit: Animal[] = []
  player: number
  life: number
  turn = 1
  points: number
  dealt = 0
  taken = 0
  xp = 0
  supplies = 0
  struck = false
  lossRecorded = false
  lamp = -1

  private chosen: number
  flash: readonly number[] = []
  /** Lock the boundaries, not the positions of creatures still outside the fight. */
  constructor(
    contact: Contact,
    stats: CharacterSheet,
    trail: Trail,
    visible: (n: number) => boolean,
    population: Ecology,
  ) {
    if (trail.position === null) throw Error('Encounter requires outdoor footing')
    this.stats = stats
    this.population = population
    this.visible = visible
    this.trail = trail
    this.player = trail.position
    this.anchor = contact.route.at(-1)!
    this.chosen = contact.animal.id
    this.maxLife = 13 + stats.level * 2
    this.life = Math.min(this.maxLife, trail.stamina ?? this.maxLife)
    this.budget = this.points = Math.min(6, 2 + stats.speed)
    const first = population.members.find((a) => a.id === contact.animal.id && a.hp)
    if (!first) throw Error('Encounter no longer present')
    this.ground.add(this.player)
    for (const i of this.ground) {
      // The first public street is a safe exit. Never extend the fight into the town.
      if (trail.land.cells[i]?.plot) continue
      for (const n of steps(i)) {
        const t = trail.land.cells[n]
        if (
          !t ||
          !visible(n) ||
          t.place ||
          t.site ||
          (t.plot && (t.plot.blocked || t.plot.shop || sentries.includes(n))) ||
          t.bridge ||
          trail.land.caches.has(n) ||
          this.distance(n) > this.radius
        )
          continue
        this.ground.add(n)
      }
    }
    this.ground.add(this.anchor)
    // Commit the pursuit endpoint once. Only the renderer still needs the approach path.
    first.position = this.anchor
    this.engage(first)
    if (first.beast === 'moth') {
      const safe = new Set([this.player])
      for (const i of safe) for (const n of steps(i)) if (this.free(n) && trail.safe(n)) safe.add(n)
      this.lamp =
        [...safe]
          .filter((n) => n !== this.player)
          .sort((a, b) => Math.abs(this.distance(a) - 3) - Math.abs(this.distance(b) - 3))[0] ??
        this.player
      this.foes[0]!.exposed = this.lamp === this.player
    }
    if (contact.opening && stats.attack > 0 && steps(this.player).includes(this.enemy)) {
      // The first strike catches a neutral animal before it raises its defenses.
      this.strike(this.focus)
      this.points -= 2
    }
    if (this.hp && this.stats.attack) this.recruit()
    this.clock.reset(this.alive)
  }
  /** A surviving participant remains in the same encounter after another falls. */
  get alive(): Opponent[] {
    return this.foes.filter((f) => f.animal.hp > 0)
  }
  /** A user can focus any opponent even when a strike is unaffordable. */
  get focus(): Opponent {
    return this.alive.find((f) => f.animal.id === this.chosen) ?? this.alive[0] ?? this.foes[0]!
  }
  /** Return the current target for keyboard and touch shortcuts. */
  get enemy(): number {
    return this.focus.square
  }
  /** Combat continues while any opponent is alive. */
  get hp(): number {
    return this.alive.reduce((total, f) => total + f.animal.hp, 0)
  }
  /** Union of announced hits. Overlap never erases another warning. */
  get targets(): number[] {
    return [...new Set(this.alive.flatMap((f) => f.forecast))]
  }
  /** Include the striped hazard under a creature even when its square is blocked. */
  private distance(i: number): number {
    return Math.max(
      Math.abs((i % width) - (this.anchor % width)),
      Math.abs(Math.floor(i / width) - Math.floor(this.anchor / width)),
    )
  }
  /** Neither an active animal nor a passing forager is traversable. */
  free(i: number): boolean {
    return this.ground.has(i) && !this.population.at(i)
  }
  /** Only reward the traveler's own finishing blows. Consume every reward exactly once. */
  claim(): Animal[] {
    return this.credit.splice(0)
  }
  /** A participant advertises a full attack before its first action. */
  private engage(animal: Animal): void {
    delete animal.disengaged
    const foe: Opponent = {
      animal,
      // Retain the final square for the defeat animation after the population retires the animal.
      square: animal.position,
      exposed: false,
      forecast: [],
      aim: this.player,
    }
    this.foes.push(foe)
    animal.activity = 'fight'
    this.forecast(foe)
  }
  /** Predators can arrive mid-fight, but prefer their normal prey over the traveler. */
  private recruit(): void {
    for (const a of this.population.members) {
      if (this.alive.length >= 3) break
      if (
        !a.hp ||
        a.rest ||
        a.disengaged ||
        !this.ground.has(a.position) ||
        this.foes.some((f) => f.animal === a) ||
        (!a.hostile && !['ray', 'fox', 'heron', 'owl'].includes(a.beast)) ||
        span(a.position, this.player) > 4
      )
        continue
      if (!hike(a.position, this.player, (n) => this.free(n) && this.trail.safe(n))) continue
      if (this.alive.some((f) => f.square === a.position)) continue
      const previous = this.targets
      this.engage(a)
      const newest = this.foes.at(-1)!
      const danger = new Set([...previous, ...newest.forecast])
      if (
        ![...this.ground].some(
          (i) =>
            !danger.has(i) &&
            this.trail.safe(i) &&
            (i === this.player || typeof this.plan(i) !== 'string'),
        )
      ) {
        this.foes.pop()
        a.activity = 'wander'
      }
    }
  }
  /** Aim only at visible occupants. A hunting predator can hit prey and traveler together. */
  private forecast(f: Opponent): void {
    const kind = f.animal.beast
    const prey = this.alive
      .filter((g) => hunts(kind, g.animal.beast) && span(g.square, f.square) <= 5)
      .sort((a, b) => span(a.square, f.square) - span(b.square, f.square))[0]
    const last = f.aim
    f.aim = prey?.square ?? this.player
    f.forecast = [...this.ground].filter((n) => {
      if (this.trail.land.cells[n]?.plot) return false
      const x = (n % width) - (f.aim % width),
        z = Math.floor(n / width) - Math.floor(f.aim / width)
      // Feints leave a second footprint. Owls rake the landing and the square they last saw.
      if (kind === 'owl') return n === last || n === f.aim || span(n, f.aim) === 2
      if (kind === 'hare')
        return (
          n === f.aim ||
          (Math.abs(x) === 1 && Math.abs(z) === 2) ||
          (Math.abs(x) === 2 && Math.abs(z) === 1)
        )
      if (kind === 'crab') return n === f.aim || (this.turn % 2 ? Math.abs(x) : Math.abs(z)) === 1
      if (kind === 'heron') {
        // A narrow thrust passes through the target and continues for two squares.
        const dx = (f.aim % width) - (f.square % width),
          dz = Math.floor(f.aim / width) - Math.floor(f.square / width)
        const stride = Math.max(Math.abs(dx), Math.abs(dz), 1)
        for (let k = 1; k <= stride + 2; k++)
          if (x + dx === Math.round((k * dx) / stride) && z + dz === Math.round((k * dz) / stride))
            return true
        return false
      }
      return kind === 'stag'
        ? this.turn % 2
          ? z === 0
          : x === 0
        : kind === 'fox'
          ? Math.abs(x) + Math.abs(z) <= 1
          : kind === 'ray'
            ? Math.abs(this.turn % 2 ? x : z) <= 1
            : Math.abs(x) === Math.abs(z)
    })
  }
  /** Only the indicated actors attack. Other telegraphs and player AP stay intact. */
  private resolve(group: Opponent[]): void {
    this.dealt = this.taken = 0
    this.flash = [...new Set(group.flatMap((f) => f.forecast))]
    for (const f of group) {
      if (!f.animal.hp || !this.life) continue
      const kind = f.animal.beast
      const hit = f.forecast.includes(this.player)
      const power = 4 + f.animal.level + (kind === 'fox' ? 2 : 0)
      if (hit) {
        const harm = Math.min(this.life, Math.max(1, power - this.stats.armor))
        this.taken += harm
        this.life -= harm
      }
      if (kind === 'stag' || kind === 'fox' || kind === 'crab' || kind === 'heron') f.exposed = !hit
      for (const other of this.alive) {
        if (other === f || !f.forecast.includes(other.square) || !hunts(kind, other.animal.beast))
          continue
        other.animal.hp = Math.max(0, other.animal.hp - power)
        if (!other.animal.hp) this.population.retire(other.animal)
      }
    }
  }
  /** Aggro belongs to each living opponent, including late arrivals. */
  outsideReach(i: number): boolean {
    return (
      !!this.trail.land.cells[i]?.plot ||
      this.alive.every((f) => this.distanceFrom(f.square, i) >= 4)
    )
  }
  /** Distance to the outside of the four-ring pursuit area, independent of camera rotation. */
  private distanceFrom(a: number, b: number): number {
    return Math.max(
      Math.abs((a % width) - (b % width)),
      Math.abs(Math.floor(a / width) - Math.floor(b / width)),
    )
  }
  /** Stop at the first legal step beyond all enemies. No unexplored tile is opened by retreat. */
  private escapeStep(path: readonly number[]): number | undefined {
    for (const i of path.slice(1, this.points + 1)) {
      if (!this.free(i) || !this.trail.safe(i)) break
      if (this.outsideReach(i)) return i
    }
    return
  }
  /** The guide takes a short, safe path while the unarmed traveler runs. */
  retreat(): number[] {
    if (!this.points) return []
    const parent = new Map<number, number>([[this.player, this.player]])
    const trail = this.focus.animal.area === 'trail'
    let best: number[] = []
    for (const i of parent.keys()) {
      if (this.outsideReach(i)) {
        const route = [i]
        while (route[0] !== this.player) route.unshift(parent.get(route[0]!)!)
        // Prefer east toward Lantern Camp only when that exit is reachable this turn.
        // Otherwise follow the shortest escape so recalculating cannot send Lumi back.
        if (route.length > this.points + 1)
          return best.length ? best : route.slice(0, this.points + 1)
        if (!trail || i % width > this.player % width) return route
        if (!best.length) best = route
        continue
      }
      const near = steps(i)
      if (trail) near.sort((a, b) => (b % width) - (a % width))
      for (const n of near) {
        if (!parent.has(n) && this.free(n) && this.trail.safe(n)) parent.set(n, i)
      }
    }
    return best
  }
  /** A timeout resolves the same telegraphed turn as an explicit end-turn input. */
  surge(ms: number, paused: boolean): boolean {
    return (
      !!this.hp && !!this.life && !this.escaped && this.clock.elapse(ms, paused) && this.act(-1)
    )
  }
  /** Close one safe step after the advertised strike. Never cut off the unarmed escape route. */
  private follow(f: Opponent): void {
    const target = this.alive.find((g) => g !== f && g.square === f.aim)?.square ?? this.player
    const path = hike(
      f.square,
      target,
      (n) =>
        n !== this.player &&
        n !== this.lamp &&
        !this.trail.land.cells[n]?.plot &&
        this.free(n) &&
        this.trail.safe(n),
      true,
    )
    if (!path || path.length < 2) return
    const previous = f.square
    f.square = f.animal.position = path[1]!
    if (!this.stats.attack && !this.retreat().length) f.square = f.animal.position = previous
  }
  /** Resolve every announced threat once before the next patrol can join. */
  private advance(): void {
    this.resolve(this.alive)
    this.turn++
    this.struck = false
    this.points = this.budget
    if (!this.life || !this.hp) return
    for (const f of this.alive) this.follow(f)
    const occupied = new Set(this.alive.map((f) => f.square))
    this.population.tick(
      this.player,
      (n) => this.visible(n) && this.trail.safe(n) && !occupied.has(n) && n !== this.lamp,
      () => true,
      new Set(this.alive.map((f) => f.animal.id)),
      true,
    )
    for (const f of this.alive) this.forecast(f)
    if (this.stats.attack) this.recruit()
    this.clock.reset(this.alive)
  }
  /** A selected animal remains the shortcut target even when blocked or out of reach. */
  select(i: number): void {
    const selected = this.alive.find((f) => f.square === i)
    if (selected) this.chosen = selected.animal.id
  }
  /** Chords use real clue counts and respect the combat edge. */
  private chord(i: number): number[] {
    const around = this.trail.land.around(i)
    const clue = this.trail.land.nearby.get(i) ?? 0
    if (around.filter((n) => this.trail.flags.has(n)).length !== clue) return []
    return around.filter((n) => this.free(n) && !this.trail.safe(n) && !this.trail.flags.has(n))
  }
  /** Clicking a creature attacks that creature, independent of the previously selected target. */
  plan(i: number, secondary = false): WildPlan | WildBlock {
    if (!this.life || !this.hp || this.escaped) return 'over'
    const base = { target: i, cost: 0, path: [this.player] }
    if (i === -1) return { ...base, action: 'end' }
    const foe = this.alive.find((f) => f.square === i)
    if (foe && !secondary) {
      if (!this.stats.attack) return 'unarmed'
      if (!steps(this.player).includes(i)) return 'range'
      if (foe.animal.beast === 'moth' && !foe.exposed) return 'glow'
      if (foe.animal.beast === 'stag' && !foe.exposed) return 'shell'
      if (this.struck) return 'spent'
      return this.points < 2 ? 'points' : { ...base, action: 'attack', cost: 2 }
    }
    const { trail } = this
    if (!secondary && !this.ground.has(i) && trail.safe(i)) {
      const path = hike(
        this.player,
        i,
        (n) => this.visible(n) && trail.safe(n) && !this.population.at(n),
      )
      if (path) {
        const goal = this.escapeStep(path)
        if (goal !== undefined) return this.plan(goal)
      }
    }
    if (!this.free(i) || trail.triggered.has(i)) return 'approach'
    if (secondary) {
      if (!trail.safe(i)) return { ...base, action: 'flag' }
      return this.chord(i).length ? { ...base, action: 'chord' } : 'flags'
    }
    if (trail.flags.has(i) || i === this.player) return 'approach'
    const path = hike(
      this.player,
      i,
      (n) => this.free(n) && (n === i || (!trail.land.cells[n]?.plot && trail.safe(n))),
    )
    if (!path) return 'approach'
    if (path.length - 1 > this.points) {
      const goal = trail.safe(i) ? this.escapeStep(path) : undefined
      if (goal !== undefined) return this.plan(goal)
      return 'points'
    }
    return { ...base, path, cost: path.length - 1, action: trail.safe(i) ? 'step' : 'open' }
  }
  /** The trail records the triggered flag. Combat stamina absorbs the explosion once. */
  private dig(indices: readonly number[]): void {
    for (const i of indices)
      if (this.trail.excavate(i, (n) => this.free(n))) {
        this.taken = Math.min(this.life, 5 + Math.floor(this.focus.animal.level / 2))
        this.life -= this.taken
        break
      }
  }
  /** Remember aggression per individual. First contact and later blows share one reward path. */
  private strike(foe: Opponent): void {
    foe.animal.hostile = true
    foe.animal.rest = 0
    const bonus = foe.exposed && foe.animal.beast !== 'moth'
    this.dealt = Math.min(foe.animal.hp, this.stats.attack * (bonus ? 2 : 1))
    foe.animal.hp -= this.dealt
    this.struck = true
    if (!foe.animal.hp) {
      const a = foe.animal
      this.xp += monsterXP(42 + a.level * 3, a.level, this.stats.level)
      this.supplies += 9 + a.level * 3
      this.credit.push(a)
      this.population.retire(a)
    }
  }
  /** Commit only after arrival. A missed fox pounce doubles the next strike. */
  act(i: number, secondary = false): boolean {
    const order = this.plan(i, secondary)
    if (typeof order === 'string') return false
    this.flash = []
    this.dealt = this.taken = 0
    this.points -= order.cost
    if (order.action === 'end') this.advance()
    else if (order.action === 'attack') {
      this.select(i)
      this.strike(this.focus)
    } else if (order.action === 'flag') {
      if (!this.trail.flags.delete(i)) this.trail.flags.add(i)
    } else if (order.action === 'chord') this.dig(this.chord(i))
    else {
      // A distant click can end at an earlier escape square. Save the same destination we animated.
      if (order.action === 'open') this.dig([order.target])
      this.player = this.trail.position = this.trail.safe(order.target)
        ? order.target
        : order.path.at(-2)!
      if (order.path.includes(this.lamp))
        for (const f of this.alive) if (f.animal.beast === 'moth') f.exposed = true
    }
    this.escaped =
      (order.action === 'step' || order.action === 'open') &&
      !!this.life &&
      !!this.hp &&
      this.outsideReach(this.player)
    if (this.escaped)
      for (const f of this.alive) {
        f.animal.rest = 2
        f.animal.disengaged = true
        f.animal.activity = 'wander'
      }
    return true
  }
}
