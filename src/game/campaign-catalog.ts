import type {
  CampaignRevision,
  CampaignSave,
  CampaignStage,
  CampaignStageId,
  CampaignStageProgress,
} from '../types/campaign.js'

export const CAMPAIGN_STAGES: readonly CampaignStage[] = [
  {
    id: 'waterwheel',
    afterScene: 'lane-end',
    entrance: { scene: 'upstream-steps', index: 50, fact: 'lane-cleared' },
    bounds: { width: 33, height: 27 },
    revision: 'waterwheel-v1',
    prerequisite: 'borrowed-lane',
    floors: 2,
    outcome: 'mill-open',
    reward: 320,
    entryTask: 'free-skiffs',
    lesson: false,
  },
  {
    id: 'white-sail',
    afterScene: 'wheel-flood',
    boss: 'tide',
    entrance: { scene: 'upstream-steps', index: 102, fact: 'mill-open' },
    bounds: { width: 13, height: 11 },
    revision: 'white-sail-v1',
    prerequisite: 'waterwheel',
    floors: 1,
    outcome: 'tide-relieved',
    reward: 480,
    entryTask: 'raise-chain',
    lesson: false,
  },
  {
    id: 'borrowed-lane',
    entrance: { scene: 'upstream-steps', index: 24, fact: 'causeway-cleared' },
    bounds: { width: 39, height: 29 },
    revision: 'borrowed-lane-v1',
    prerequisite: 'broken-causeway',
    floors: 1,
    outcome: 'lane-cleared',
    reward: 260,
    entryTask: 'cross-causeway',
    lesson: false,
  },
  {
    id: 'broken-causeway',
    entrance: { scene: 'split-bank', index: 45, fact: 'pressure-cove-cleared' },
    bounds: { width: 23, height: 23 },
    revision: 'broken-causeway-v1',
    prerequisite: 'pressure-cove',
    floors: 3,
    outcome: 'causeway-cleared',
    reward: 220,
    entryTask: 'investigate-pressure',
    lesson: false,
  },
  {
    id: 'wreck-harbor',
    boss: 'keelcrab',
    entrance: { scene: 'driftwood-bank', index: 118, fact: 'wreck-rumor' },
    bounds: { width: 29, height: 23 },
    revision: 'wreck-harbor-v3',
    prerequisite: 'pressure-cove',
    floors: 5,
    outcome: 'wreck-silenced',
    reward: 800,
    entryTask: 'investigate-pressure',
    lesson: false,
  },
  {
    id: 'pressure-cove',
    entrance: { scene: 'old-ferry', index: 85, fact: 'ferry-channel-cleared' },
    bounds: { width: 19, height: 19 },
    revision: 'pressure-cove-v4',
    prerequisite: 'reed-channels',
    floors: 3,
    outcome: 'pressure-cove-cleared',
    reward: 180,
    entryTask: 'reach-tower',
    lesson: false,
  },
  {
    id: 'reed-channels',
    entrance: { scene: 'reed-camp', index: 50, fact: 'ferry-lead' },
    bounds: { width: 19, height: 19 },
    revision: 'reed-channels-v3',
    prerequisite: 'northwest-bastion',
    floors: 3,
    outcome: 'ferry-channel-cleared',
    reward: 160,
    entryTask: 'reach-tower',
    lesson: false,
  },
  {
    id: 'tower-galleries',
    entrance: { scene: 'tower-landing', index: null, fact: null },
    bounds: { width: 9, height: 9 },
    revision: 'tower-road-v4',
    prerequisite: null,
    floors: 3,
    reward: 50,
    entryTask: 'reach-tower',
    lesson: true,
  },
  {
    id: 'tower-relay',
    afterScene: 'tower-response',
    entrance: { scene: 'tower-landing', index: null, fact: null },
    bounds: { width: 9, height: 9 },
    revision: 'tower-relay-v1',
    prerequisite: 'tower-galleries',
    floors: 3,
    reward: 80,
    entryTask: 'reach-tower',
    lesson: false,
  },
  {
    id: 'ridge-observatory',
    entrance: { scene: 'north-road', index: 86, fact: 'ridge-route' },
    bounds: { width: 13, height: 13 },
    revision: 'ridge-observatory-v1',
    prerequisite: 'tower-relay',
    floors: 3,
    outcome: 'ridge-surveyed',
    reward: 100,
    entryTask: 'reach-tower',
    lesson: false,
  },
  {
    id: 'old-waterway',
    entrance: { scene: 'north-road', index: 81, fact: 'ridge-surveyed' },
    bounds: { width: 19, height: 17 },
    revision: 'old-waterway-v1',
    prerequisite: 'ridge-observatory',
    floors: 3,
    outcome: 'beacon-recovered',
    reward: 140,
    entryTask: 'reach-tower',
    lesson: false,
  },
  {
    id: 'tower-control',
    entrance: { scene: 'tower-landing', index: 34, fact: 'beacon-recovered' },
    bounds: { width: 19, height: 19 },
    revision: 'tower-control-v1',
    prerequisite: 'old-waterway',
    floors: 3,
    outcome: 'west-line-restored',
    reward: 180,
    entryTask: 'reach-tower',
    lesson: false,
  },
  {
    id: 'northwest-bastion',
    boss: 'bastion',
    entrance: { scene: 'blockade-pass', index: 16, fact: 'west-shortcut' },
    bounds: { width: 19, height: 17 },
    revision: 'northwest-bastion-v1',
    prerequisite: 'tower-control',
    floors: 3,
    outcome: 'chapter-one-cleared',
    reward: 240,
    entryTask: 'reach-tower',
    lesson: false,
  },
  {
    id: 'quarry-rescue',
    entrance: { scene: 'quarry-yard', index: 25, fact: 'lift-discovered' },
    bounds: { width: 17, height: 17 },
    revision: 'quarry-rescue-v1',
    prerequisite: 'tower-galleries',
    floors: 3,
    outcome: 'toma-rescued',
    reward: 120,
    entryTask: 'survey-road',
    lesson: false,
  },
]

/** Reject arbitrary route keys before selecting a save slot. */
export function parseCampaignStage(value: string | null): CampaignStageId | null {
  if (value === 'waterwheel' || value === 'white-sail') return value
  if (value === 'borrowed-lane') return value
  if (value === 'broken-causeway') return value
  if (value === 'wreck-harbor') return value
  return value === 'quarry-rescue' ||
    value === 'pressure-cove' ||
    value === 'reed-channels' ||
    value === 'tower-galleries' ||
    value === 'tower-relay' ||
    value === 'ridge-observatory' ||
    value === 'old-waterway' ||
    value === 'tower-control' ||
    value === 'northwest-bastion'
    ? value
    : null
}

/** Resolve finite content identities in either routing or replay context. */
export function campaignStage(id: CampaignStageId | CampaignRevision): CampaignStage {
  const stage = CAMPAIGN_STAGES.find((entry) => entry.id === id || entry.revision === id)
  if (!stage) throw new RangeError('Unknown campaign stage')

  return stage
}

/** Unvisited stages have no journal or rewards; callers never share mutable defaults. */
export function campaignProgress(
  save: CampaignSave | undefined,
  id: CampaignStageId,
): CampaignStageProgress {
  return (
    save?.stages.find((entry) => entry.id === id) ?? {
      id,
      journal: null,
      records: [],
      cleared: false,
      lesson: campaignStage(id).lesson ? 0 : 4,
      scenes: [],
      recordSaved: false,
    }
  )
}

/** Replace one stage while retaining every other stage's independent history. */
export function updateCampaign(
  save: CampaignSave | undefined,
  progress: CampaignStageProgress,
): CampaignSave {
  return {
    schemaVersion: 1,
    stages: [...(save?.stages ?? []).filter((entry) => entry.id !== progress.id), progress],
  }
}
