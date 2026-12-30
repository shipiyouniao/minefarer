import type { PressureFloor } from './pressure.js'
import type { CausewayFloor } from './causeway.js'
import type { ConvoyFloor } from './convoy.js'
import type { RecollectionSelection } from './recollection.js'
import type { FloorRail } from './floor-rail.js'
import type { BattleLesson } from './battle-lesson.js'
import type { ExpeditionSonar } from './echo.js'
import type { CampaignRevision, CampaignSave } from './campaign.js'
import type { FloorCircuits } from './floor-circuits.js'
import type { FloorTide } from './floor-tide.js'
import type { FloorPower } from './floor-power.js'
import type { VariantDifficulty } from './variant-difficulty.js'
import type { TacticalEncounter } from './tactical.js'
import type { Vitality } from './vitality.js'
import type { Game } from './game.js'
import type {
  CombatEquipment,
  CombatPurchase,
  CombatRelic,
  CombatTraining,
} from './combat-build.js'
import type { RelicPack, ExpansionRelic } from './relic-packs.js'
import type { MilestoneProgress, MilestoneRelic } from './milestones.js'
import type { TitleId, TitleProgress } from './titles.js'
import type { CampLoadout, StoryProgress } from './story.js'

/** Rulesets are independent of classic difficulty and have separate save slots. */
export type Ruleset = 'classic' | 'expedition' | 'twin' | 'sonar' | 'survey'

/** The board receiving a twin-board action. */
export type BoardSide = 'a' | 'b'

/** Career choices include information, protection and milestone-exclusive movement skills. */
export type Profession =
  | 'explorer'
  | 'surveyor'
  | 'engineer'
  | 'archaeologist'
  | 'alchemist'
  | 'sentinel'
  | 'waymarker'
  | 'riftwalker'
  | 'rescuer'

/** Camp equipment consumes a three-point departure budget. */
export type Equipment =
  'probe' | 'scanner' | 'guard' | 'field-radio' | 'sonar' | 'pilot-bell' | CombatEquipment

/** Relics persist only within the current expedition. */
export type Relic =
  | 'lantern'
  | 'lens'
  | 'aegis'
  | 'purse'
  | 'compass'
  | 'salvage'
  | ExpansionRelic
  | CombatRelic
  | MilestoneRelic

/** Progression purchases unlock options rather than unlimited stat increases. */
export type Upgrade =
  | 'sonar'
  | 'surveyor'
  | 'engineer'
  | 'archaeologist'
  | 'alchemist'
  | 'sentinel'
  | 'workshop'
  | 'archive'
  | RelicPack
  | CombatPurchase

/** Persistent camp progress, updated atomically with run settlement. */
export interface Camp {
  readonly battleLesson?: BattleLesson
  /** Story rewards are licenses, separate from purchasable upgrades. */
  readonly storyProfessions?: readonly 'rescuer'[]
  readonly storyEquipment?: readonly 'pilot-bell'[]
  readonly milestones?: MilestoneProgress
  readonly supplies: number
  readonly upgrades: readonly Upgrade[]
  readonly completed: number
}

/** A replayable departure captures the camp options available when it began. */
export interface Departure {
  readonly explorationRewards?: true
  readonly recollection?: RecollectionSelection
  readonly campaign?: CampaignRevision
  readonly title: TitleId | null
  readonly milestoneRelics?: readonly MilestoneRelic[]
  readonly training: readonly CombatTraining[]
  readonly battleRelics: boolean
  readonly packs: readonly RelicPack[]
  readonly difficulty: VariantDifficulty
  readonly seed: number
  readonly profession: Profession
  readonly equipment: readonly Equipment[]
  readonly archive: boolean
}

/** A complete floor state; reachability is derived from revealed safe cells. */
export interface Expedition extends Vitality {
  readonly meal?: import('./pastimes.js').Dish
  readonly prism?: import('./prism.js').Prism
  readonly mirrorMask?: number
  readonly aligned?: true
  readonly causeway?: CausewayFloor
  readonly convoy?: ConvoyFloor
  readonly pressure?: PressureFloor
  readonly current?: FloorTide
  readonly rail?: FloorRail
  readonly power?: FloorPower
  readonly circuits?: FloorCircuits
  /** Carried between floors; serialized state is always reconstructed from intents. */
  readonly signalRecord?: boolean
  readonly sonar: ExpeditionSonar
  readonly titleProgress: TitleProgress
  readonly encounter: TacticalEncounter | null
  /** Rebuilt from accepted skill intents; reset only on entering another floor. */
  readonly waymark?: { readonly index: number; readonly room: string } | undefined
  readonly rift?: undefined | { readonly from: number; readonly to: number; readonly room: string }
  readonly skillUsed: boolean
  readonly departure: Departure
  readonly floor: number
  readonly game: Game
  readonly entrance: number
  readonly exit: number
  readonly walls: readonly number[]
  readonly player: number
  /** Distinct squares physically visited in this room; starting square does not count as travel. */
  readonly travelled: readonly number[]
  /** Preserve ordinary-room travel on entering a boss arena without mixing coordinate spaces. */
  readonly priorTravel: number
  readonly treasures: readonly number[]
  readonly collected: readonly number[]
  readonly relics: readonly Relic[]
  /** Claimed effects cannot pay out again by walking, flagging or repeating a discovery. */
  readonly floorTriggers: readonly Relic[]
  readonly runTriggers: readonly Relic[]
  readonly offers: readonly Relic[]
  readonly scannedRows: readonly number[]
  readonly confirmedMines: readonly number[]
  /** Confirmed hazards actually triggered, including hits absorbed by shields. */
  readonly triggeredMines: readonly number[]
  readonly surveyedCells: readonly number[]
  readonly probeReport: ProbeReport | null
  readonly probes: number
  readonly scans: number
  readonly loot: number
  readonly steps: number
  readonly phase: 'exploring' | 'boss' | 'reward' | 'won' | 'lost' | 'retreated'
}

/** Explicit run intents; all effects can be replayed without browser state. */
export type ExpeditionAction =
  | { readonly type: 'meal'; readonly dish: import('./pastimes.js').Dish }
  | { readonly type: 'bridge-reset' }
  | { readonly type: 'bridge'; readonly from: number; readonly to: number }
  | { readonly type: 'bridge-pick'; readonly board: number }
  | { readonly type: 'convoy'; readonly orders: readonly number[] }
  | { readonly type: 'convoy-undo' | 'convoy-reset' }
  | {
      readonly type:
        | 'sail'
        | 'reveal'
        | 'flag'
        | 'mark-safe'
        | 'chord'
        | 'move'
        | 'probe'
        | 'interact'
        | 'sonar'
        | 'anchor'
        | 'attune'
        | 'mark-crystal'
      readonly index: number
    }
  | { readonly type: 'sweep'; readonly row: number }
  | { readonly type: 'relic'; readonly relic: Relic }
  | { readonly type: 'skill'; readonly index?: number }
  | {
      readonly type: 'retreat' | 'haul' | 'descend' | 'attack' | 'brace' | 'end-turn' | 'shift'
    }

/** Both layouts are generated together, excluding overlapping mines. */
export interface Twin {
  readonly difficulty?: VariantDifficulty
  readonly seed: number
  readonly firstClick: number | null
  readonly a: Game
  readonly b: Game
  readonly moves: number
  readonly phase: 'ready' | 'playing' | 'won' | 'lost'
}

/** A twin board intent can never refer to an arbitrary board name. */
export interface TwinAction {
  readonly side: BoardSide
  readonly type: 'reveal' | 'flag' | 'mark-safe' | 'chord'
  readonly index: number
}

/** Results use moves/depth instead of mixing unlike modes into classic time records. */
export interface VariantRecord {
  readonly difficulty?: VariantDifficulty
  readonly date: string
  readonly outcome: 'won' | 'lost' | 'retreated'
  readonly steps: number
  readonly depth: number
  readonly earned: number
}

/** Batch digging may expose or cross stairs; only a direct action commits entry. */
export type ExitIntent = 'enter' | 'stay'

/** Replay envelopes never trust serialized mines, clues, charges, or rewards. */
export interface ExpeditionJournal {
  readonly rulesRevision: number
  /** Extraction value only; never used to reconstruct an active run's resources. */
  readonly returnSupplies: number
  readonly departure: Departure
  readonly actions: readonly ExpeditionAction[]
}

/** One atomic value prevents refresh from awarding a settled run twice. */
export interface ExpeditionSave {
  readonly recollection?: RecollectionSelection
  readonly campaign?: CampaignSave

  readonly story?: StoryProgress
  readonly loadout?: CampLoadout
  readonly difficulty?: VariantDifficulty
  readonly version: 4
  readonly camp: Camp
  readonly journal: ExpeditionJournal | null
  readonly records: readonly VariantRecord[]
}

/** The last area probe reports its center and total mines, including earlier confirmations. */
export interface ProbeReport {
  readonly center: number
  readonly mines: number
}

/** Twin games have their own schema, seed, action history and records. */
export interface TwinSave {
  readonly rules?: 'difficulty-v1'
  readonly difficulty?: VariantDifficulty
  readonly version: 1
  readonly seed: number
  readonly actions: readonly TwinAction[]
  readonly records: readonly VariantRecord[]
  readonly settled: boolean
}

/** Only these typed envelopes may cross the special-mode storage boundary. */
export type VariantSave = ExpeditionSave | TwinSave

/** Lifecycle owned by the top-level ruleset router. */
export interface MountedGame {
  /** Persist current progress and release browser resources. */
  dispose(): void
}

/** Storage normalization reports recovery separately from durable gameplay state. */
export interface ExpeditionLoad {
  readonly save: ExpeditionSave
  readonly migrated: boolean
  readonly recovered: boolean
  readonly returnedSupplies: number | null
}
