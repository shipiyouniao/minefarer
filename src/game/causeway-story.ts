import type { CampaignSceneId, CampaignStageProgress } from '../types/campaign.js'
import type { Expedition } from '../types/variants.js'

export const LANE_SCENES: readonly CampaignSceneId[] = [
  'lane-entry',
  'lane-first',
  'lane-clear',
  'lane-lend',
  'lane-end',
]

/** Check the actual moorings, not an assumed west-to-east order. The long plank
 * can only be collected after the clearance exchange. */
function laneScene(
  run: Expedition | null,
  progress: CampaignStageProgress,
): CampaignSceneId | null {
  if (progress.cleared || run?.phase === 'won')
    return progress.scenes.includes('lane-end') ? null : 'lane-end'
  const floor = run?.causeway
  if (!run || !floor?.lane || run.phase !== 'exploring') return null
  const away = floor.lane.moorings.filter((i) => run.travelled.includes(i)).length
  const seen = progress.scenes
  if (!seen.includes('lane-entry')) return 'lane-entry'
  if (away === 1 && !seen.includes('lane-first')) return 'lane-first'
  if (away !== 2) return null
  if (!seen.includes('lane-clear')) return 'lane-clear'
  const long = floor.planks[1]
  if (long && long.position.kind !== 'shore' && !seen.includes('lane-lend')) return 'lane-lend'
  return null
}

export const CAUSEWAY_SCENES: readonly CampaignSceneId[] = [
  'causeway-entry',
  'causeway-lengths',
  'causeway-crossing',
  'causeway-end',
]

/** Introductory exchanges follow reached floors; an interrupted ending resumes only after victory. */
export function pendingCausewayScene(
  run: Expedition | null,
  progress: CampaignStageProgress,
): CampaignSceneId | null {
  if (progress.id === 'borrowed-lane') return laneScene(run, progress)
  if (progress.id !== 'broken-causeway' || run?.phase === 'lost' || run?.phase === 'retreated')
    return null
  const scene =
    progress.cleared || run?.phase === 'won'
      ? 'causeway-end'
      : run
        ? CAUSEWAY_SCENES[run.floor - 1]
        : null
  return scene && !progress.scenes.includes(scene) ? scene : null
}
