import type { PlaceId } from './countryside.js'
export type Beast = 'crab' | 'heron' | 'hare' | 'owl' | 'fox' | 'stag' | 'ray' | 'moth'
export interface Species {
  readonly id: number
  readonly beast: Beast
  readonly level: number
  readonly area: PlaceId
}
export type Specimen = Beast | 'hatchling' | import('./tactical.js').EncounterKind
export type Behavior = 'wander' | 'graze' | 'escape' | 'stalk' | 'feed' | 'glide' | 'fight'
export interface Animal extends Species {
  hostile?: boolean
  readonly name?: string
  position: number
  hp: number
  rest: number
  heading: number
  activity: Behavior
}
export interface Contact {
  readonly opening?: boolean
  readonly animal: Animal
  readonly route: readonly number[]
}
export interface PopulationMemory {
  readonly hostile?: readonly number[]
  readonly clock: number
  readonly members: readonly (readonly [number, number, number, number, number])[]
}
export interface Opponent {
  readonly animal: Animal
  readonly square: number
  exposed: boolean
  forecast: number[]
  aim: number
}
export interface WildPlan {
  readonly action: 'step' | 'open' | 'flag' | 'chord' | 'attack' | 'end'
  readonly target: number
  readonly cost: number
  readonly path: readonly number[]
}
export type WildBlock =
  'unarmed' | 'points' | 'approach' | 'range' | 'shell' | 'glow' | 'flags' | 'spent' | 'over'
export interface WildProjection {
  readonly maxLife: number
  readonly opponents: readonly { square: number; exposed: boolean; aim: number }[]
  readonly enemy: number
  readonly exposed: boolean
  readonly hp: number
  readonly life: number
  readonly flash: readonly number[]
}
