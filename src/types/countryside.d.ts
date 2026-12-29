import type { StoryScene } from './story.js'
export type PlaceId = StoryScene['id']
export interface Site {
  readonly id: 'lights' | 'ferry' | 'quarry'
  readonly center: number
  readonly reward: number
  readonly stations: readonly number[]
  readonly deck: readonly number[]
  readonly claims: ReadonlySet<number>
}
export interface TerrainCell {
  readonly i: number
  readonly x: number
  readonly z: number
  readonly bridge?: { readonly vertical: boolean }
  readonly tint: string
  readonly place?: PlaceId
  readonly local?: number
  readonly plot?: import('./town.js').CityPlot
  readonly site?: Site
  readonly station?: number
}
export interface Passage {
  readonly from: PlaceId
  readonly to: PlaceId
  readonly start: number
  readonly end: number
  readonly path: readonly number[]
  readonly oneWay: boolean
}
export interface TrailAction {
  readonly path: readonly number[]
  readonly destination: number
  readonly action: 'walk' | 'reveal' | 'flag' | 'chord' | 'operate'
}
