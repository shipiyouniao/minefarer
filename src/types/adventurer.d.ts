export type GearId = 'paring' | 'knife' | 'sabre' | 'coat' | 'mail' | 'shoes' | 'waders'
export type GearSlot = 'weapon' | 'armor' | 'boots'
export interface Gear {
  readonly id: GearId
  readonly slot: GearSlot
  readonly bonus: number
  readonly cost: number
}
export type Dispatch = 'letter' | 'returned' | 'mail' | 'supper'
export type Letter = Dispatch | 'missed' | 'late' | 'slept'
export type KeelVisit = 'fisher' | 'boatshop' | 'post' | 'loft'
export type Keel =
  'heard-fisher' | 'heard-yard' | 'both' | 'ferry' | 'school' | 'delivered' | 'stitched'
export interface Adventurer {
  readonly keel?: Keel
  readonly pastimes?: import('./pastimes.js').Pastimes
  readonly letter?: Letter
  readonly house?: import('./town.js').House
  readonly bestiary?: readonly number[]
  readonly combatXP: number
  readonly forged: readonly GearId[]
  readonly worn: readonly GearId[]
}
export interface CharacterSheet {
  readonly xp: number
  readonly level: number
  readonly current: number
  readonly next: number
  readonly attack: number
  readonly armor: number
  readonly speed: number
}
