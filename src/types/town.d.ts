import type { CampPage } from './camp-navigation.js'
import type { RegionalCampId } from './regional-camp.js'

export type Trade = CampPage | 'forge' | 'inn'
export interface Premises {
  readonly city: RegionalCampId
  readonly trade: Trade
  readonly x: number
  readonly z: number
  readonly door: number
  readonly merchant: number
  readonly service: number
  readonly inside: ReadonlySet<number>
  readonly shell: ReadonlySet<number>
}
export interface CityPlot {
  readonly city: RegionalCampId
  readonly surface: 'cobbles' | 'boards' | 'grass' | 'brick' | 'floor'
  readonly feature?: 'lamp' | 'tree' | 'planter' | 'fountain' | 'cargo' | 'bench' | 'waterwheel'
  readonly shop?: Premises
  readonly blocked: boolean
}
