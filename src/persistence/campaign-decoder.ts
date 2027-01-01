import { WHEEL_SCENES, SAIL_SCENES } from '../game/white-sail.js'
import { EXPEDITION_RULES_REVISION } from './expedition-format.js'
import { CAUSEWAY_SCENES, LANE_SCENES } from '../game/causeway-story.js'
import { PRESSURE_SCENES } from '../game/pressure-story.js'
import { WRECK_SCENES } from '../game/wreck-story.js'
import { FERRY_SCENES } from '../game/ferry-story.js'
import { RAIL_SCENES } from '../game/rail-story.js'
import { campaignStage, parseCampaignStage } from '../game/campaign-catalog.js'
import { JsonObjectReader } from './json-reader.js'
import type { CampaignSave, CampaignStageId, CampaignStageProgress } from '../types/campaign.js'
import { SIGNAL_SCENES } from '../game/signal-story.js'
import { OBSERVATORY_SCENES } from '../game/observatory-story.js'
import { CONTROL_SCENES, BLOCKADE_SCENES } from '../game/chapter-finale.js'
import { WATERWAY_SCENES } from '../game/waterway-story.js'
import type { CampaignDecoders } from '../types/campaign.js'

/** Construct a stage record from validated intent history and finite content identities. */
function decodeStage(
  reader: JsonObjectReader,
  id: CampaignStageId,
  decoders: CampaignDecoders,
): CampaignStageProgress {
  const candidate = decoders.journal(reader.child('journal'))
  const journal = candidate?.departure.campaign === campaignStage(id).revision ? candidate : null
  const scenes = (
    id === 'waterwheel'
      ? WHEEL_SCENES
      : id === 'white-sail'
        ? SAIL_SCENES
        : id === 'borrowed-lane'
          ? LANE_SCENES
          : id === 'broken-causeway'
            ? CAUSEWAY_SCENES
            : id === 'wreck-harbor'
              ? WRECK_SCENES
              : id === 'pressure-cove'
                ? PRESSURE_SCENES
                : id === 'reed-channels'
                  ? FERRY_SCENES
                  : id === 'quarry-rescue'
                    ? RAIL_SCENES
                    : id === 'tower-control'
                      ? CONTROL_SCENES
                      : id === 'northwest-bastion'
                        ? BLOCKADE_SCENES
                        : id === 'old-waterway'
                          ? WATERWAY_SCENES
                          : id === 'ridge-observatory'
                            ? OBSERVATORY_SCENES
                            : SIGNAL_SCENES
  ).filter((scene) => reader.array('scenes')?.includes(scene))

  return {
    id,
    journal,
    records: decoders.records(reader.array('records')) ?? [],
    cleared: reader.value('cleared') === true,
    lesson:
      journal || reader.value('journal') === null
        ? Math.max(0, Math.min(4, Math.trunc(reader.number('lesson') ?? 0)))
        : 0,
    scenes:
      (id === 'reed-channels' || id === 'pressure-cove' || id === 'wreck-harbor') &&
      reader.value('journal') != null &&
      !journal &&
      reader.value('cleared') !== true
        ? []
        : [...new Set(scenes)],
    recordSaved: reader.value('recordSaved') === true,
  }
}

/** Migrate the old single slot once; subsequent writes contain only the stage catalog format. */
export function decodeCampaign(
  reader: JsonObjectReader | null,
  decoders: CampaignDecoders,
): CampaignSave | undefined {
  if (!reader) return undefined

  if (reader.value('schemaVersion') === undefined)
    return { schemaVersion: 1, stages: [decodeStage(reader, 'tower-galleries', decoders)] }

  if (reader.number('schemaVersion') !== 1) return undefined

  const stages: CampaignStageProgress[] = []
  for (const value of reader.array('stages') ?? []) {
    const entry = JsonObjectReader.from(value)
    const id = parseCampaignStage(entry?.string('id') ?? null)
    if (entry && id && !stages.some((stage) => stage.id === id))
      stages.push(decodeStage(entry, id, decoders))
  }

  return { schemaVersion: 1, stages }
}

/** Surface retired or malformed attempts without treating unvisited or settled slots as failures. */
export function campaignWasRecovered(
  reader: JsonObjectReader | null,
  campaign: CampaignSave | undefined,
): boolean {
  if (!reader) return false

  const legacy = reader.value('schemaVersion') === undefined
  const entries = legacy
    ? [reader]
    : (reader.array('stages') ?? []).map((value) => JsonObjectReader.from(value))

  return entries.some((entry) => {
    if (!entry || entry.value('journal') === null || entry.value('journal') === undefined)
      return false

    const id = legacy ? 'tower-galleries' : parseCampaignStage(entry.string('id'))

    return id !== null && !campaign?.stages.find((stage) => stage.id === id)?.journal
  })
}

/** Settle a retired stage's bounded checkpoint without loading its former game rules. */
export function campaignReturnedSupplies(
  reader: JsonObjectReader | null,
  campaign: CampaignSave | undefined,
): number {
  let supplies = 0
  const settled = new Set<CampaignStageId>()
  for (const value of reader?.array('stages') ?? []) {
    const entry = JsonObjectReader.from(value)
    const id = parseCampaignStage(entry?.string('id') ?? null)
    const journal = entry?.child('journal')
    const revision = journal?.child('departure')?.string('campaign')
    if (
      !id ||
      settled.has(id) ||
      !journal ||
      !revision ||
      campaign?.stages.find((stage) => stage.id === id)?.journal
    )
      continue
    const rulesRevision = journal.number('rulesRevision')
    const olderRules =
      rulesRevision !== null &&
      Number.isInteger(rulesRevision) &&
      rulesRevision >= 1 &&
      rulesRevision < EXPEDITION_RULES_REVISION
    if (revision === campaignStage(id).revision && !olderRules) continue
    settled.add(id)

    const checkpoint = journal.number('returnSupplies')
    if (
      checkpoint !== null &&
      Number.isInteger(checkpoint) &&
      checkpoint >= 0 &&
      checkpoint <= 10000
    )
      supplies += checkpoint
  }

  return supplies
}
