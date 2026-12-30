export type GearId = 'knife' | 'sabre' | 'coat' | 'mail' | 'shoes' | 'waders'
export type GearSlot = 'weapon' | 'armor' | 'boots'
export interface Gear {
  readonly id: GearId
  readonly slot: GearSlot
  readonly bonus: number
  readonly cost: number
}
export interface Adventurer {
  readonly bestiary?: readonly number[]
  readonly clearedDens?: readonly number[]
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
