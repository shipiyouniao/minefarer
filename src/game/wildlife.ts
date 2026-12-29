import type { CharacterSheet } from '../types/adventurer.js'
import type { Contact, Den, Tactic, Tell } from '../types/wildlife.js'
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

/** A skirmish has no clock. Stamina limits evasion and telling the foe's next move is free. */
export class Skirmish {
  readonly maxLife: number
  readonly maxFoe: number
  readonly xp: number
  readonly supplies: number
  readonly maxStamina: number
  life: number
  hp: number
  stamina: number
  tell: Tell
  left = true
  dealt = 0
  taken = 0
  private tide = 0

  readonly den: Den
  readonly stats: CharacterSheet
  /** The player's worn gear affects strike, armor and stamina independently. */
  constructor(den: Den, stats: CharacterSheet) {
    this.den = den
    this.stats = stats
    this.maxLife = this.life = 13 + stats.level * 2
    this.maxFoe = this.hp = 10 + den.level * 3
    this.maxStamina = this.stamina = stats.speed
    this.xp = monsterXP(42 + den.level * 3, den.level, stats.level)
    this.supplies = 9 + den.level * 3
    this.tell =
      den.beast === 'fox'
        ? 'listen'
        : den.beast === 'stag'
          ? 'shell'
          : den.beast === 'ray'
            ? 'left'
            : 'glow'
  }

  /** There is no damage roll. The prompt always describes the next exchange. */
  act(move: Tactic): boolean {
    if (!this.life || !this.hp || (move === 'dodge' && !this.stamina)) return false
    const { beast, level } = this.den
    const dodge = move === 'dodge',
      hit = move === 'strike',
      trick = move === 'trick'
    this.stamina = Math.min(this.maxStamina, this.stamina + (dodge ? -1 : 1))
    const power = this.stats.attack,
      danger = Math.max(2, 4 + level - this.stats.armor)
    let deal = hit ? power : 0,
      harm = 0
    const tell = this.tell
    if (tell === 'winded') {
      deal *= 2
      this.tell =
        beast === 'fox' ? 'listen' : beast === 'stag' ? 'shell' : beast === 'ray' ? 'right' : 'glow'
    } else if (beast === 'fox') {
      if (tell === 'listen') {
        // Throw a pebble to draw a pounce away from the traveler.
        this.tell = trick ? 'winded' : 'leap'
      } else {
        harm = dodge ? 0 : danger * 2
        this.tell = dodge ? 'winded' : 'listen'
      }
    } else if (beast === 'stag') {
      if (tell === 'shell') {
        deal = 0
        harm = hit ? danger : 0
        this.tell = trick ? 'charge' : 'shell'
      } else {
        harm = dodge ? 0 : danger * 2
        this.tell = dodge ? 'winded' : 'shell'
      }
    } else if (beast === 'ray') {
      // A change of bank persists. Dodge evades one hit but leaves the traveler in the same lane.
      if (trick) this.left = !this.left
      if (tell === 'dive') {
        harm = dodge ? 0 : danger * 2
        this.tell = dodge ? 'winded' : 'left'
        this.tide = 0
      } else {
        if (!dodge && this.left === (tell === 'left')) harm = danger
        this.tell = ++this.tide === 3 ? 'dive' : this.tide === 2 ? 'right' : 'left'
      }
    } else {
      // Attacking a veiled moth heals it. Reflect the flash with a lantern to expose it.
      if (tell === 'veil') {
        deal = hit ? -Math.min(power, this.maxFoe - this.hp) : 0
        harm = dodge ? 0 : danger
        this.tell = 'glow'
      } else {
        harm = trick ? 0 : danger
        this.tell = trick ? 'winded' : 'veil'
      }
    }
    this.dealt = Math.min(this.hp, deal)
    this.hp -= this.dealt
    this.taken = this.hp ? Math.min(this.life, harm) : 0
    this.life -= this.taken
    return true
  }
}
