/** Only public observations ever reach the renderer. Each visible square has a stable index. */
export interface FieldTile {
  readonly i: number
  readonly x: number
  readonly z: number
  readonly kind: 'open' | 'closed' | 'flag' | 'rock' | 'water' | 'bridge'
  readonly heading?: number
  readonly rays?: number
  readonly number: number
  readonly mark?: string
  readonly icon?: string
  readonly tip?: string
  readonly label?: string
  readonly title?: string
  readonly bridge?: { readonly vertical: boolean }
  readonly wharf?: 'school' | 'ferry'
  readonly decor?: import('./town.js').Decoration | 'partition'
  readonly sprout?: 'bare' | 'growing' | 'ready'
  readonly footing?: boolean
  readonly overlap?: boolean
  readonly danger?: boolean
  readonly loose?: number
  readonly track?: readonly number[]
  readonly forecast?: boolean
  readonly flow?: string
  readonly cue?: string
  readonly dock?: boolean
  readonly rise?: number
  readonly tint?: string
  readonly frontier?: boolean
  readonly scope?: boolean
  readonly plot?: import('./town.js').CityPlot
  readonly station?: number
  readonly lit?: boolean
  readonly site?: { readonly id: string; readonly claims?: ReadonlySet<number> }
  readonly local?: number
  readonly place?: string
}

export interface MapPoint {
  readonly symbol?: 'fish' | 'lights' | 'quarry' | 'ferry' | import('./town.js').Trade
  readonly sight?: import('./countryside.js').SightKind
  readonly id: string
  readonly x: number
  readonly z: number
  readonly name: string
  readonly camp: boolean
  readonly unlocked: boolean
  readonly current: boolean
  readonly goal: number
}
export interface Objective {
  readonly i: number
  readonly main: boolean
  readonly name: string
}
export interface FieldWorld {
  readonly residents?: readonly import('./town.js').Neighbor[]
  readonly guidePath?: readonly number[]
  readonly hunt?: import('./wildlife.js').WildProjection
  readonly sights: ReadonlyMap<number, import('./countryside.js').SightKind>
  readonly interior: number | null
  readonly animals: readonly import('./wildlife.js').Animal[]
  readonly worn: readonly string[]
  readonly targets: readonly Objective[]
  readonly visible: Uint8Array
  readonly discovery: string
  readonly chartRevision: number
  readonly water: ReadonlySet<number>
  readonly points: readonly MapPoint[]
  readonly changed: readonly FieldTile[]
  readonly region: string
}
export interface Vessel {
  readonly index: number
  readonly color: string
  readonly cart?: boolean
  readonly caption?: string
  readonly rider?: boolean
  readonly parked?: boolean
}
export interface Crossing {
  readonly path: readonly number[]
  readonly pace: number
}
export interface BattleProjection {
  readonly kind: import('./tactical.js').EncounterKind
  readonly actors: readonly number[]
  readonly special: boolean
  readonly shot: 'arrival' | 'victory' | null
  readonly turn: number
  readonly health: number
  readonly points: number
  readonly life: number
  readonly maxLife: number
  readonly braced: boolean
  readonly phase?: 'dawn' | 'dusk'
  readonly event: string
  readonly exposed: boolean
  readonly grid?: {
    readonly indices: readonly number[]
    readonly rows: readonly (readonly number[])[]
    readonly columns: readonly (readonly number[])[]
  }
  readonly path?: readonly number[]
  readonly charge?: readonly number[]
  readonly drag?: readonly number[]
  readonly burst?: readonly number[]
  readonly counter?: number | null
  readonly hit?: number | null
  readonly afterimage?: number
  readonly echoDamage?: number
  readonly crystal?: number
  readonly orders?: readonly (readonly [number, number])[]
}
export interface FieldFrame {
  readonly river?: 'mill' | 'light'
  readonly mill?: boolean
  readonly hint?: { readonly key: string; readonly tile: number; readonly text: string }
  readonly region?: import('./atlas.js').AtlasRegionId
  readonly battle?: BattleProjection
  readonly collision?: number
  readonly convoy?: boolean
  readonly onboard?: boolean
  readonly fleet?: readonly Vessel[]
  readonly lines?: readonly { readonly path: readonly number[]; readonly color: string }[]
  readonly dungeon?: boolean
  readonly world?: FieldWorld
  readonly id: string
  readonly width: number
  readonly height: number
  readonly player: number
  readonly tiles: readonly FieldTile[]
  readonly lesson: number | null
}

export interface FieldHooks {
  readonly activate: (index: number, secondary: boolean) => void
  readonly projected: (index: number, x: number, y: number, size: number) => void
  readonly changed: () => void
  readonly blocked: () => boolean
}

export interface FieldSettings {
  readonly fontSize: number
  readonly uiSize: number
  readonly fps: number
  readonly leftPan: boolean
  readonly cameraFollow: boolean
  readonly north: boolean
  readonly markers: boolean
  readonly music: number
  readonly effects: number
}

export interface Field {
  volley(shots: readonly import('./wildlife.js').GuardShot[]): void
  residents(): ReadonlyMap<number, number>
  greet(meeting: { id: number; cell: number } | null): void
  readonly element: HTMLElement
  readonly top: boolean
  readonly follow: boolean
  configure(settings: FieldSettings): void
  draw(frame: FieldFrame, settings: FieldSettings): void
  stopWalk(): number | null
  walk(path: readonly number[]): Promise<void>
  portrait(
    slot: HTMLElement | null,
    worn: readonly string[],
    beast?: import('./wildlife.js').Specimen,
  ): void
  turnPortrait(direction: number): void
  populate(animals: readonly import('./wildlife.js').Animal[], changed?: readonly FieldTile[]): void
  clash(state: import('./wildlife.js').Contact | null): void
  face(action: 'follow' | 'top' | 'in' | 'out'): void
  pan(key: string, held: boolean): void
  survey(
    canvas: HTMLCanvasElement,
    mini: boolean,
  ): { x: number; z: number; w: number; h: number } | undefined
  aim(x: number, z: number): void
  sail(paths: readonly Crossing[]): Promise<void>
  point(index: number): { x: number; y: number } | null
  hit(x: number, y: number): number | null
  shift(permutation: readonly number[], active: readonly number[]): Promise<void>
  hints(area: readonly number[], path: readonly number[]): void
  focus(index: number | null): void
  dispose(): void
}

export interface Presentation {
  configure(settings: FieldSettings): void
  dispose(): void
}
export function openTitle(
  canvas: HTMLCanvasElement,
  frame: FieldFrame,
  settings: FieldSettings,
): Presentation
export function openBoards(host: HTMLElement, settings: FieldSettings): Presentation
export const soundtrack: import('./audio.js').Soundtrack
export function createField(hooks: FieldHooks, initial: FieldFrame): Field
