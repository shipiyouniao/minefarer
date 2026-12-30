import type { TacticalEncounter, EncounterKind } from '../types/tactical.js'

/** Only public forecasts select a special performance. No hidden cells or echo identity. */
export function signatureMove(e: TacticalEncounter): boolean {
  switch (e.kind) {
    case 'bastion':
      return e.intent.kind === 'cross'
    case 'brood':
      return e.turn % (e.nests.length === 0 ? 2 : 3) === 0
    case 'mirror':
      return e.intent.kind === 'cross' || e.otherIntent.kind === 'cross'
    case 'magnetic':
      return e.forecast.kind === 'charge' && e.forecast.resolvesOn <= e.turn
    case 'clock':
      return e.spells.some((s) => s.resolvesOn === e.turn)
    case 'echo':
      return e.phase > 1 && e.intent.targets.length > 0
    case 'matrix':
      return e.turn % 4 === 2 && e.intent.targets.length > 0
    case 'tide':
      return e.turn % 3 === 0
    case 'keelcrab':
      return e.turn % 3 === 0 || e.health * 2 <= e.maxHealth
  }
}

/** A deadline belongs to the current turn. Keep more time for multi-target forecasts. */
export function guardianWindow(kind: EncounterKind): number {
  return (
    {
      bastion: 40,
      brood: 38,
      mirror: 42,
      magnetic: 36,
      clock: 30,
      echo: 40,
      matrix: 42,
      tide: 45,
      keelcrab: 45,
    }[kind] * 1000
  )
}

/** Presentation time never enters a replay. An expiration issues one ordinary end-turn command. */
export class TurnWindow {
  private key = ''
  private left = 0
  private last: number | null = null
  private sent = false
  /** Bind to a specific encounter turn, retaining time through redraws and language changes. */
  enter(key: string, duration: number): void {
    if (this.key === key) return
    this.key = key
    this.left = duration
    this.sent = false
    this.last = null
  }
  /** Suppress background catch-up, including the first sample after a pause. */
  advance(now: number, held: boolean): boolean {
    if (held) {
      this.last = null
      return false
    }
    if (this.sent || !this.key) return false
    if (this.last !== null)
      this.left = Math.max(0, this.left - Math.min(400, Math.max(0, now - this.last)))
    this.last = now
    if (this.left > 0) return false
    this.sent = true
    return true
  }
  /** Round up until the instant the boss takes its turn. */
  get remaining(): number {
    return this.left
  }
}
