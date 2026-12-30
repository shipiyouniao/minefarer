import type { CatchBeat } from '../types/pastimes.js'
export const barTime = 4000
export const tapWindow = 190
export const haulTarget = 70
export const directions = ['↑', '→', '↓', '←'] as const
const patterns = [
  [2, 3, 4, 6, 7],
  [1, 3, 4, 5, 7],
  [1, 2, 4, 5, 6],
  [1, 2, 3, 5, 7],
]

/** Two phrases teach the pulse before the first run. The last phrase is always a run. */
export function refrain(seed: number): CatchBeat[][] {
  let cursor = 0
  return [0, 1, -1, 2, 3, -1].map((n, b) => {
    if (n >= 0) return patterns[n]!.map((i) => ({ at: i * 500, keys: [] }))
    const keys = Array.from(
      { length: b === 2 ? 4 : 6 },
      () => directions[(seed >>> (cursor++ * 2)) & 3]!,
    )
    return [{ at: 3500, keys }]
  })
}
/** Exact, close and late strikes. No accuracy is awarded outside the window. */
export function grade(delta: number): number {
  const error = Math.abs(delta)
  return error <= 65 ? 3 : error <= 125 ? 2 : error <= tapWindow ? 1 : 0
}

/** Game state is sampled from transport time, never from the frame count. */
export class LineGame {
  readonly bars: CatchBeat[][]
  bar = 0
  note = 0
  pressed = 0
  errors = 0
  score = 0
  last = 0
  feedback = -Infinity
  /** Choose the directional runs once per cast. */
  constructor(seed: number) {
    this.bars = refrain(seed)
  }
  /** Count a missing direction as a mistake even when the final click was perfect. */
  private award(points: number, ms: number): void {
    this.last = points
    this.score = Math.max(0, Math.min(100, this.score + points))
    this.feedback = ms
  }
  /** Charge each missed note exactly once, including frames that span a bar line. */
  advance(ms: number): void {
    while (this.bar < this.bars.length) {
      const notes = this.bars[this.bar]!,
        local = ms - this.bar * barTime
      while (this.note < notes.length && local > notes[this.note]!.at + tapWindow) {
        this.award(notes[this.note]!.keys.length ? -10 : -1, ms)
        this.note++
      }
      if (local < barTime) break
      this.bar++
      this.note = this.errors = this.pressed = 0
    }
  }
  /** Arrows fill the run, space or primary press strikes the note or lands the run. */
  play(ms: number, key: string): void {
    this.advance(ms)
    const beat = this.bars[this.bar]?.[this.note]
    if (!beat) return
    const chain = beat.keys.length
    if (key !== ' ') {
      if (!chain || this.pressed >= chain || !directions.some((d) => d === key)) return
      if (beat.keys[this.pressed] !== key) this.errors++
      this.pressed++
      return
    }
    const accuracy = grade(ms - this.bar * barTime - beat.at)
    if (!accuracy) {
      if (chain) {
        this.award(-10, ms)
        this.note++
      } else this.award(-2, ms)
      return
    }
    const faults = chain - this.pressed + this.errors
    this.award(chain ? Math.max(-10, accuracy * 6 + 2 - 7 * faults) : accuracy, ms)
    this.note++
  }
}
