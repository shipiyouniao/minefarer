import type { PlaceId } from './countryside.js'

export type Beast = 'fox' | 'stag' | 'ray' | 'moth'
export type Tactic = 'strike' | 'dodge' | 'trick'
export type Tell =
  'listen' | 'leap' | 'shell' | 'charge' | 'left' | 'right' | 'dive' | 'glow' | 'veil' | 'winded'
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
export interface Clash {
  readonly home: number
  readonly route: readonly number[]
  readonly action: Tactic | null
  readonly dealt: number
  readonly taken: number
  readonly tell: Tell
  readonly won: boolean
}
