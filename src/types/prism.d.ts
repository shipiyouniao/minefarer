/** Coordinates for a sun dial are absolute in the owning board. */
export interface Prism {
  readonly source: number
  readonly direction: number
  readonly mirrors: readonly number[]
  readonly sockets: readonly number[]
  readonly forks: readonly number[]
  readonly initial: number
  readonly width: number
  readonly height: number
}
export interface Beam {
  readonly light: ReadonlyMap<number, number>
  readonly hit: ReadonlySet<number>
  readonly solved: boolean
}
