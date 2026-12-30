import type { Trade } from './town.js'
export type Craft = 'angling' | 'growing' | 'cuisine'
export type Fish = 'ember' | 'silver' | 'perch' | 'carp' | 'eel' | 'glass' | 'sun' | 'sail'
export type Dish = 'soup' | 'grill' | 'pickle' | 'feast'
export type Rod = 'bamboo' | 'reel'
export type Tool = Rod | 'hoe' | 'pot' | 'pan' | 'press'
export type Spot = 'wood' | 'quay' | 'ferry' | 'wreck'
export interface Pastimes {
  readonly angling: number
  readonly growing: number
  readonly cuisine: number
  readonly harvests: number
  readonly tools: readonly Tool[]
  readonly recipes: readonly Dish[]
  readonly caught: readonly Fish[]
  readonly cooked: readonly Dish[]
  readonly stock: Readonly<Partial<Record<Fish | Dish, number>>>
}
export interface FishingSpot {
  readonly id: Spot
  readonly cell: number
  readonly facing: number
  readonly catch: readonly [Fish, Fish]
}
export interface Recipe {
  readonly name: Dish
  readonly tool: Tool
  readonly root: number
  readonly fish?: Fish
  readonly price: number
}
export interface Errand {
  readonly trade: Trade
  readonly need?:
    'woods' | 'tram' | 'wreck' | 'herb' | 'charcoal' | 'light' | 'town' | 'valley' | 'harvest'
  readonly pattern?: number
}
export type CraftAction =
  | { type: 'quest'; craft: Craft; step: number; tiles?: readonly number[] }
  | { type: 'buy'; item: 'reel' | 'pan' | 'press' | Dish }
  | { type: 'land'; spot: Spot; rod: Rod; score: number }
  | { type: 'make'; dish: Dish }
  | { type: 'serve'; dish: Dish }
export interface CatchBeat {
  readonly at: number
  readonly keys: readonly string[]
}
export interface SongClock {
  readonly elapsed: () => number
  readonly stop: () => void
}
