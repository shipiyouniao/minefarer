import { decodeRecollection } from './recollection-decoder.js'
import {
  decodeCampaign,
  campaignWasRecovered,
  campaignReturnedSupplies,
} from './campaign-decoder.js'
import { storyRewardCamp } from '../game/story-rewards.js'
import { parseBattleLesson } from '../game/battle-lesson.js'
import { campaignStage } from '../game/campaign-catalog.js'
import { MILESTONES } from '../game/milestones.js'
import { decodeStory } from './story-decoder.js'
import type { CampLoadout } from '../types/story.js'
import { parseTitle } from '../game/title-effects.js'
import { expeditionConfig, parseVariantDifficulty, twinConfig } from '../game/variant-difficulty.js'
import { parseRelicPack, RELIC_PACKS } from '../game/relic-packs.js'
import { UPGRADES } from '../game/camp-progression.js'
import { parseMilestone, parseMilestoneRelic, MILESTONE_RELICS } from '../game/milestones.js'
import type { MilestoneProgress, MilestoneRelic } from '../types/milestones.js'
import type { EncounterKind } from '../types/tactical.js'
import {
  parseCombatEquipment,
  parseCombatPurchase,
  parseCombatTraining,
} from '../game/combat-build.js'
import type { CombatTraining } from '../types/combat-build.js'
import { encounterTier } from '../game/encounter-tiers.js'
import { EXPEDITION_RULES_REVISION, OLD_EXPEDITION_COMPENSATION } from './expedition-format.js'
import type { ExpeditionLoad } from '../types/variants.js'
import type { RelicPack } from '../types/relic-packs.js'
import type { Config } from '../types/game.js'
import { JsonObjectReader, parseJson } from './json-reader.js'
import type { JsonValue } from '../types/json.js'
import type {
  Camp,
  Departure,
  Equipment,
  ExpeditionAction,
  ExpeditionJournal,
  ExpeditionSave,
  Profession,
  Relic,
  TwinAction,
  TwinSave,
  Upgrade,
  VariantRecord,
} from '../types/variants.js'

export const MAX_ACTIONS = 20000

/** Decode finite identifiers once at the external boundary. */
export function parseProfession(value: string | null): Profession | null {
  switch (value) {
    case 'rescuer':
    case 'waymarker':
    case 'riftwalker':
    case 'explorer':
    case 'surveyor':
    case 'engineer':
    case 'archaeologist':
    case 'alchemist':
    case 'sentinel':
      return value
    default:
      return null
  }
}

/** Accept only the declared exploration tools and combat equipment. */
export function parseEquipment(value: string | null): Equipment | null {
  return value === 'pilot-bell' ||
    value === 'sonar' ||
    value === 'probe' ||
    value === 'scanner' ||
    value === 'guard' ||
    value === 'field-radio'
    ? value
    : parseCombatEquipment(value)
}

/** Accept only defined permanent camp purchases. */
export function parseUpgrade(value: string | null): Upgrade | null {
  return value === 'surveyor' ||
    value === 'engineer' ||
    value === 'archaeologist' ||
    value === 'alchemist' ||
    value === 'sentinel' ||
    value === 'sonar' ||
    value === 'workshop' ||
    value === 'archive'
    ? value
    : (parseRelicPack(value) ?? parseCombatPurchase(value))
}

/** Decode relic IDs without allowing arbitrary catalog keys. */
export function parseRelic(value: string | null): Relic | null {
  switch (value) {
    case 'chest-beacon':
    case 'pulse-coil':
    case 'last-bastion':
    case 'hunter-seal':
    case 'fault-map':
    case 'abyss-hourglass':
    case 'trail-heart':
    case 'survey-token':
    case 'lantern':
    case 'lens':
    case 'aegis':
    case 'purse':
    case 'compass':
    case 'salvage':
    case 'field-notes':
    case 'rangefinder':
    case 'reactive-shell':
    case 'rescue-ribbon':
    case 'field-dressing':
    case 'second-wind':
    case 'supply-cache':
    case 'cache-guard':
    case 'trail-thread':
    case 'landmark-lens':
    case 'probe-recycler':
    case 'spare-coil':
    case 'skill-capacitor':
    case 'emergency-gears':
    case 'marching-boots':
    case 'shelter-cloak':
    case 'breach-sigil':
    case 'duelist-edge':
    case 'reserve-watch':
    case 'second-hand':
    case 'tempered-edge':
    case 'layered-armor':
    case 'tactics-hourglass':
      return value
    default:
      return null
  }
}

/** Bound whole numeric fields before using them for loops, seeds or indices. */
function integer(value: number | null, maximum: number): value is number {
  return value !== null && Number.isInteger(value) && value >= 0 && value <= maximum
}

/** Recover additive progress fields independently; valid camp money and claims survive damage. */
function decodeMilestones(value: JsonValue, completed: number): MilestoneProgress {
  const reader = JsonObjectReader.from(value)
  /** Recover each bounded counter independently so one malformed field does not erase other progress. */
  const count = (key: string): number => {
    const value = reader?.number(key) ?? null
    return integer(value, 1e9) ? value : 0
  }
  const claimed = (reader?.array('claimed') ?? []).flatMap((value) => {
    const id = parseMilestone(typeof value === 'string' ? value : undefined)
    return id ? [id] : []
  })
  const relics = (reader?.array('relics') ?? []).flatMap((value) => {
    const id = parseRelic(typeof value === 'string' ? value : null)
    return id ? [id] : []
  })
  const bossKinds: EncounterKind[] = []
  for (const value of reader?.array('bossKinds') ?? [])
    if (
      (value === 'bastion' ||
        value === 'brood' ||
        value === 'mirror' ||
        value === 'magnetic' ||
        value === 'clock' ||
        value === 'echo' ||
        value === 'matrix' ||
        value === 'tide' ||
        value === 'keelcrab') &&
      !bossKinds.includes(value)
    )
      bossKinds.push(value)

  const rawAttempt = JsonObjectReader.from(reader?.value('attempt'))
  const kind = rawAttempt?.string('kind')
  const seed = rawAttempt?.number('seed') ?? null
  const floor = rawAttempt?.number('floor') ?? null
  const failed = rawAttempt?.value('failed')
  const attempt: MilestoneProgress['attempt'] =
    rawAttempt &&
    integer(seed, 0xffffffff) &&
    integer(floor, 1000) &&
    typeof failed === 'boolean' &&
    (kind === 'bastion' ||
      kind === 'brood' ||
      kind === 'mirror' ||
      kind === 'magnetic' ||
      kind === 'clock' ||
      kind === 'echo' ||
      kind === 'matrix' ||
      kind === 'tide' ||
      kind === 'keelcrab')
      ? {
          seed,
          floor,
          kind,
          failed,
          hurt: rawAttempt.value('hurt') !== false,
          glass: rawAttempt.value('glass') !== false,
          blasted: rawAttempt.value('blasted') === true,
        }
      : undefined
  const title = parseTitle(reader?.string('title'))
  const challenges = (reader?.array('challenges') ?? []).flatMap((value) => {
    const entry = MILESTONES.find((item) => item.id === value && item.metric === 'challenge')
    return entry ? [entry.id] : []
  })

  return {
    attempt,
    challenges,
    title:
      title &&
      claimed.includes(title) &&
      MILESTONES.some((entry) => entry.id === title && entry.kind === 'achievements')
        ? title
        : null,
    travel: count('travel'),
    chests: count('chests'),
    floors: count('floors'),
    bosses: count('bosses'),
    skills: count('skills'),
    wins: Math.max(completed, count('wins')),
    abyssWins: count('abyssWins'),
    claimed: [...new Set(claimed)],
    relics: [...new Set(relics)],
    bossKinds,
    ...(reader?.value('hatchling') === true ? { hatchling: true } : {}),
  }
}

/** Build a camp value from currency, ownership and successful expedition count. */
function decodeCamp(reader: JsonObjectReader | null): Camp | null {
  if (!reader) return null

  const supplies = reader.number('supplies')
  const completed = reader.number('completed')
  const values = reader.array('upgrades')
  if (
    !integer(supplies, Number.MAX_SAFE_INTEGER) ||
    !integer(completed, 1e6) ||
    !values ||
    values.length > UPGRADES.length
  )
    return null

  const upgrades: Upgrade[] = []

  for (const value of values) {
    const upgrade = parseUpgrade(typeof value === 'string' ? value : null)
    if (!upgrade || upgrades.includes(upgrade)) return null

    upgrades.push(upgrade)
  }

  const progress = reader.value('milestones')

  return {
    supplies,
    completed,
    upgrades,
    ...(reader.string('battleLesson')
      ? { battleLesson: parseBattleLesson(reader.string('battleLesson')) }
      : {}),
    ...(reader.array('storyProfessions')?.includes('rescuer')
      ? { storyProfessions: ['rescuer'] as const }
      : {}),
    ...(reader.array('storyEquipment')?.includes('pilot-bell')
      ? { storyEquipment: ['pilot-bell'] as const }
      : {}),
    ...(progress === undefined ? {} : { milestones: decodeMilestones(progress, completed) }),
  }
}

/** Decode only current departure options; obsolete runs never enter the game engine. */
function decodeDeparture(reader: JsonObjectReader | null): Departure | null {
  if (!reader) return null

  const originalCampaign = reader.string('campaign')
  const campaign = originalCampaign === 'tower-road-v3' ? 'tower-road-v4' : originalCampaign
  if (
    reader.value('campaign') !== undefined &&
    campaign !== 'waterwheel-v1' &&
    campaign !== 'white-sail-v1' &&
    campaign !== 'borrowed-lane-v1' &&
    campaign !== 'broken-causeway-v1' &&
    campaign !== 'pressure-cove-v4' &&
    campaign !== 'wreck-harbor-v3' &&
    campaign !== 'reed-channels-v3' &&
    campaign !== 'tower-road-v4' &&
    campaign !== 'tower-relay-v1' &&
    campaign !== 'ridge-observatory-v1' &&
    campaign !== 'old-waterway-v1' &&
    campaign !== 'tower-control-v1' &&
    campaign !== 'quarry-rescue-v1' &&
    campaign !== 'northwest-bastion-v1'
  )
    return null

  const recollection = decodeRecollection(reader.value('recollection'))
  if (reader.value('recollection') !== undefined && (!recollection || campaign !== null))
    return null

  const rawTitle = reader.value('title')
  const title = parseTitle(reader.string('title'))
  if (rawTitle !== null && title === null) return null

  const seed = reader.number('seed')
  const difficulty = parseVariantDifficulty(reader.string('difficulty'))
  const profession = parseProfession(reader.string('profession'))
  const archive = reader.value('archive')
  if (
    reader.value('explorationRewards') !== undefined &&
    reader.value('explorationRewards') !== true
  )
    return null
  const battleRelics = reader.value('battleRelics')
  const values = reader.array('equipment')
  const trainingValues = reader.array('training')
  const packValues = reader.array('packs')
  if (
    !integer(seed, 0xffffffff) ||
    !difficulty ||
    (campaign !== null && (difficulty !== 'relaxed' || seed !== 0)) ||
    !profession ||
    typeof archive !== 'boolean' ||
    typeof battleRelics !== 'boolean' ||
    !values ||
    values.length > 3 ||
    !trainingValues ||
    trainingValues.length > 2 ||
    !packValues ||
    packValues.length > RELIC_PACKS.length
  )
    return null

  const equipment: Equipment[] = []
  const training: CombatTraining[] = []
  const packs: RelicPack[] = []
  for (const value of values) {
    const item = parseEquipment(typeof value === 'string' ? value : null)
    if (!item || equipment.includes(item)) return null

    equipment.push(item)
  }

  for (const value of trainingValues) {
    const item = parseCombatTraining(typeof value === 'string' ? value : null)
    if (!item || training.includes(item)) return null

    training.push(item)
  }

  for (const value of packValues) {
    const item = parseRelicPack(typeof value === 'string' ? value : null)
    if (!item || packs.includes(item)) return null

    packs.push(item)
  }

  const rawMilestones = reader.value('milestoneRelics')
  const milestoneRelics: MilestoneRelic[] = []
  if (rawMilestones !== undefined) {
    const values = reader.array('milestoneRelics')
    if (!values || values.length > MILESTONE_RELICS.length) return null

    for (const value of values) {
      const relic = parseMilestoneRelic(typeof value === 'string' ? value : null)
      if (!relic || milestoneRelics.includes(relic)) return null

      milestoneRelics.push(relic)
    }
  }

  return {
    ...(campaign === 'waterwheel-v1' ||
    campaign === 'white-sail-v1' ||
    campaign === 'borrowed-lane-v1' ||
    campaign === 'broken-causeway-v1' ||
    campaign === 'wreck-harbor-v3' ||
    campaign === 'pressure-cove-v4' ||
    campaign === 'reed-channels-v3' ||
    campaign === 'tower-road-v4' ||
    campaign === 'tower-relay-v1' ||
    campaign === 'ridge-observatory-v1' ||
    campaign === 'old-waterway-v1' ||
    campaign === 'tower-control-v1' ||
    campaign === 'quarry-rescue-v1' ||
    campaign === 'northwest-bastion-v1'
      ? { campaign }
      : {}),
    ...(recollection ? { recollection } : {}),
    seed,
    title,
    difficulty,
    profession,
    archive,
    equipment,
    training,
    packs,
    ...(reader.value('explorationRewards') === true ? { explorationRewards: true as const } : {}),
    battleRelics,
    ...(rawMilestones === undefined ? {} : { milestoneRelics }),
  }
}

/** Decode the payload selected by each expedition command discriminant. */
function decodeExpeditionAction(value: JsonValue, config: Config): ExpeditionAction | null {
  const reader = JsonObjectReader.from(value)
  if (!reader) return null

  const type = reader.string('type')

  switch (type) {
    case 'meal': {
      const dish = reader.string('dish')
      return dish === 'soup' || dish === 'grill' || dish === 'pickle' || dish === 'feast'
        ? { type, dish }
        : null
    }
    case 'bridge': {
      const from = reader.number('from'),
        to = reader.number('to')
      return integer(from, config.width * config.height - 1) &&
        integer(to, config.width * config.height - 1)
        ? { type, from, to }
        : null
    }
    case 'bridge-pick': {
      const board = reader.number('board')
      return integer(board, 1) ? { type, board } : null
    }
    case 'convoy': {
      const orders = reader.array('orders')
      return orders &&
        orders.length >= 2 &&
        orders.length <= 4 &&
        orders.every(
          (index) => typeof index === 'number' && integer(index, config.width * config.height - 1),
        )
        ? { type, orders: orders as number[] }
        : null
    }
    case 'convoy-undo':
    case 'bridge-reset':
    case 'convoy-reset':
      return { type }
    case 'sail':
    case 'anchor':
    case 'attune':
    case 'mark-crystal':
    case 'reveal':
    case 'move':
    case 'sonar':
    case 'probe':
    case 'interact':
    case 'mark-safe':
    case 'chord':
    case 'flag': {
      const index = reader.number('index')
      return integer(index, config.width * config.height - 1) ? { type, index } : null
    }
    case 'sweep': {
      const row = reader.number('row')
      return integer(row, config.height - 1) ? { type, row } : null
    }
    case 'skill': {
      if (reader.value('index') === undefined) return { type }

      const index = reader.number('index')

      return integer(index, config.width * config.height - 1) ? { type, index } : null
    }
    case 'haul':
    case 'descend':
    case 'attack':
    case 'brace':
    case 'end-turn':
    case 'shift':
    case 'retreat':
      return { type }
    case 'relic': {
      const relic = parseRelic(reader.string('relic'))
      return relic ? { type, relic } : null
    }
    default:
      return null
  }
}

/** Decode a bounded replay journal, rejecting the whole run when any intent is malformed. */
export function decodeJournal(reader: JsonObjectReader | null): ExpeditionJournal | null {
  if (!reader || reader.number('rulesRevision') !== EXPEDITION_RULES_REVISION) return null

  const returnSupplies = reader.number('returnSupplies')
  if (!integer(returnSupplies, 10000)) return null

  const departure = decodeDeparture(reader.child('departure'))
  const values = reader.array('actions')
  if (!departure || !values || values.length > MAX_ACTIONS) return null

  const actions: ExpeditionAction[] = []
  const ordinary = expeditionConfig(departure, 1)
  const arena = encounterTier(departure.difficulty).config
  const naval = departure.recollection?.bosses.includes('keelcrab')
    ? campaignStage('wreck-harbor').bounds
    : { width: 0, height: 0 }
  // Decode the broad dimension envelope; replay still validates each action against its actual room.
  const bounds = departure.campaign
    ? { ...ordinary, ...campaignStage(departure.campaign).bounds }
    : {
        ...ordinary,
        width: Math.max(ordinary.width, arena.width, naval.width),
        height: Math.max(ordinary.height, arena.height, naval.height),
      }

  for (const value of values) {
    const action = decodeExpeditionAction(value, bounds)
    if (!action) return null

    if (
      reader.child('departure')?.string('campaign') === 'tower-road-v3' &&
      (action.type === 'relic' || action.type === 'descend')
    )
      return null

    actions.push(action)
  }

  return { departure, actions, rulesRevision: EXPEDITION_RULES_REVISION, returnSupplies }
}

/** Retain a bounded list of fully valid records; no player-provided HTML is stored. */
export function decodeRecords(values: readonly JsonValue[] | null): VariantRecord[] | null {
  if (!values || values.length > 60) return null

  const records: VariantRecord[] = []

  for (const value of values) {
    const reader = JsonObjectReader.from(value)
    if (!reader) return null

    const difficulty = parseVariantDifficulty(reader.string('difficulty'))
    if (reader.value('difficulty') !== undefined && !difficulty) return null

    const date = reader.string('date')
    const outcome = reader.string('outcome')
    const steps = reader.number('steps')
    const depth = reader.number('depth')
    const earned = reader.number('earned')
    if (
      !date ||
      date.length > 40 ||
      !Number.isFinite(Date.parse(date)) ||
      (outcome !== 'won' && outcome !== 'lost' && outcome !== 'retreated') ||
      !integer(steps, MAX_ACTIONS) ||
      !integer(depth, 12) ||
      !integer(earned, 10000)
    )
      return null

    records.push({ date, outcome, steps, depth, earned, ...(difficulty ? { difficulty } : {}) })
  }

  return records
}

/** Reject oversized or incompatible envelopes before allocating replay work. */
function envelope(text: string | null, version = 1): JsonObjectReader | null {
  if (!text || text.length > 1500000) return null

  const reader = JsonObjectReader.from(parseJson(text))

  return reader?.number('version') === version ? reader : null
}

/** Normalize only the durable envelope; no retired generator or action replay is needed. */
export function loadExpeditionSave(text: string | null): ExpeditionLoad | null {
  const reader = envelope(text, 4) ?? envelope(text, 3) ?? envelope(text, 2) ?? envelope(text, 1)
  if (!reader) return null

  const camp = decodeCamp(reader.child('camp'))
  const records = decodeRecords(reader.array('records'))
  if (!camp || !records) return null

  const difficulty = parseVariantDifficulty(reader.string('difficulty'))
  const journalValue = reader.value('journal')
  const raw = reader.child('journal')
  const oldEnvelope = reader.number('version') !== 4
  const revision = raw?.number('rulesRevision') ?? null
  const oldRules =
    !oldEnvelope && raw !== null && integer(revision, 1e6) && revision !== EXPEDITION_RULES_REVISION
  let returnedSupplies: number | null = null
  if (oldEnvelope && journalValue !== null && journalValue !== undefined)
    returnedSupplies = OLD_EXPEDITION_COMPENSATION
  else if (raw && oldRules) {
    const checkpoint = raw.number('returnSupplies')
    returnedSupplies = integer(checkpoint, 10000) ? checkpoint : 0
  }

  const candidate = oldEnvelope || oldRules ? null : decodeJournal(raw)
  const journal = candidate?.departure.campaign ? null : candidate
  const recovered = returnedSupplies === null && journalValue !== null && !journal
  const story = decodeStory(reader.value('story'))
  const loadout = decodeLoadout(reader.child('loadout'))
  const campaignReader = reader.child('campaign')
  const campaign = decodeCampaign(campaignReader, {
    journal: decodeJournal,
    records: decodeRecords,
  })
  const campaignSupplies = campaignReturnedSupplies(campaignReader, campaign)
  if (campaignSupplies > 0) returnedSupplies = (returnedSupplies ?? 0) + campaignSupplies

  // Both recovery paths share the same saturating credit and atomic envelope write.
  if (returnedSupplies !== null)
    returnedSupplies = Math.min(returnedSupplies, Number.MAX_SAFE_INTEGER - camp.supplies)

  const recollection = decodeRecollection(reader.value('recollection'))
  const save: ExpeditionSave = {
    ...(recollection ? { recollection } : {}),
    version: 4,
    ...(campaign ? { campaign } : {}),
    camp: storyRewardCamp(
      returnedSupplies === null ? camp : { ...camp, supplies: camp.supplies + returnedSupplies },
      campaign,
    ),
    journal,
    records,
    ...(story ? { story } : {}),
    ...(loadout ? { loadout } : {}),
    ...(difficulty ? { difficulty } : {}),
  }

  return {
    save,
    migrated: oldEnvelope || oldRules,
    recovered: recovered || campaignWasRecovered(campaignReader, campaign),
    returnedSupplies,
  }
}

/** Decode camp choices separately from immutable active-departure snapshots. */
function decodeLoadout(reader: JsonObjectReader | null): CampLoadout | null {
  const profession = parseProfession(reader?.string('profession') ?? null)
  const equipment = (reader?.array('equipment') ?? []).map((v) =>
    parseEquipment(typeof v === 'string' ? v : null),
  )

  return profession && equipment.length <= 3 && equipment.every((v): v is Equipment => v !== null)
    ? { profession, equipment: [...new Set(equipment)] }
    : null
}

/** Expose normalized save data to callers that do not need recovery presentation metadata. */
export function decodeExpeditionSave(text: string | null): ExpeditionSave | null {
  return loadExpeditionSave(text)?.save ?? null
}

/** Decode paired board intents without accepting alternate board identifiers. */
function decodeTwinAction(value: JsonValue, config: Config): TwinAction | null {
  const reader = JsonObjectReader.from(value)
  if (!reader) return null

  const side = reader.string('side')
  const type = reader.string('type')
  const index = reader.number('index')

  return (side === 'a' || side === 'b') &&
    (type === 'reveal' || type === 'flag' || type === 'mark-safe' || type === 'chord') &&
    integer(index, config.width * config.height - 1)
    ? { side, type, index }
    : null
}

/** Decode the twin schema independently of classic and expedition persistence. */
export function decodeTwinSave(text: string | null): TwinSave | null {
  const reader = envelope(text)
  if (!reader) return null

  const seed = reader.number('seed')
  const settled = reader.value('settled')
  const rules = reader.value('rules')
  const difficulty = parseVariantDifficulty(reader.string('difficulty'))
  if (
    rules === 'difficulty-v1'
      ? !difficulty
      : rules !== undefined || reader.value('difficulty') !== undefined
  )
    return null

  const records = decodeRecords(reader.array('records'))
  const values = reader.array('actions')
  if (
    !integer(seed, 0xffffffff) ||
    typeof settled !== 'boolean' ||
    !records ||
    !values ||
    values.length > MAX_ACTIONS
  )
    return null

  const actions: TwinAction[] = []

  for (const value of values) {
    const action = decodeTwinAction(value, twinConfig(difficulty ?? undefined))
    if (!action) return null

    actions.push(action)
  }

  return {
    version: 1,
    seed,
    actions,
    records,
    settled,
    ...(difficulty ? { rules: 'difficulty-v1', difficulty } : {}),
  }
}
