import type { PlaceId } from './countryside.js'

export type Beast = 'fox' | 'stag' | 'ray' | 'moth'
export interface Den {
  readonly area: PlaceId
  readonly home: number
  readonly beast: Beast
  readonly level: number
}
export interface Contact {
  readonly den: Den
  readonly route: readonly number[]
}
export interface WildPlan {
  readonly action: 'step' | 'open' | 'flag' | 'chord' | 'attack' | 'end'
  readonly target: number
  readonly cost: number
  readonly path: readonly number[]
}
export type WildBlock =
  'points' | 'approach' | 'range' | 'shell' | 'glow' | 'flags' | 'spent' | 'over'
export interface WildProjection {
  readonly actor: number
  readonly kind: Beast
  readonly gear: readonly string[]
  readonly turn: number
  readonly health: number
  readonly life: number
  readonly flash: readonly number[]
  readonly exposed: boolean
}
