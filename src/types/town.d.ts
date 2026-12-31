import type { CampPage, ShopCategory } from './camp-navigation.js'
import type { RegionalCampId } from './regional-camp.js'

export type Residence = 'kitchen' | 'clockshop' | 'post' | 'loft' | 'boatshop' | 'fisher'
export interface Neighbor {
  readonly name: string
  readonly line: string
  readonly job: 'fish' | 'meal' | 'chat' | 'mail' | 'watch'
  readonly coat: string
  readonly routine: readonly [number, number, number, number, number]
}
export type Trade = CampPage | 'forge' | 'inn' | Residence | 'cottage' | 'carpenter'
export type Decoration =
  'first-bell' | 'seven-sails' | 'desk' | 'bed' | 'vase' | 'cabinet' | 'empty'
export interface House {
  readonly extended: boolean
  readonly decor: readonly Decoration[]
  readonly planted: readonly number[]
  readonly radishes: number
}
export type HouseAction =
  | { type: 'extend' }
  | { type: 'plot'; slot: number }
  | { type: 'place'; slot: number; piece: Decoration }
  | { type: 'eat' }

export interface Counter {
  readonly trade: Trade
  readonly category: ShopCategory
  readonly merchant: number
  readonly service: number
  readonly span: number
}
export interface Premises {
  readonly city: RegionalCampId
  readonly trade: Trade
  readonly x: number
  readonly z: number
  readonly door: number
  readonly facing: 'north' | 'east' | 'south' | 'west'
  readonly front: number
  readonly lateral: number
  readonly landing?: number
  readonly halfWidth: number
  readonly halfDepth: number
  readonly counters: readonly Counter[]
  readonly furniture: ReadonlyMap<
    number,
    'table' | 'rack' | 'altar' | 'bed' | 'anvil' | 'goods' | 'statue' | 'banister'
  >
  readonly chest?: number
  readonly inside: ReadonlySet<number>
  readonly shell: ReadonlySet<number>
}
export interface CityPlot {
  readonly city: RegionalCampId
  readonly surface: 'cobbles' | 'boards' | 'grass' | 'brick' | 'floor'
  readonly garden?: number
  readonly stair?: boolean
  readonly elevation?: number
  readonly feature?:
    | 'lamp'
    | 'tree'
    | 'planter'
    | 'fountain'
    | 'cargo'
    | 'bench'
    | 'waterwheel'
    | 'lanternTree'
    | 'greatWheel'
  readonly shop?: Premises
  readonly blocked: boolean
}
