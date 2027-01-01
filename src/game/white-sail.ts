import type { CampaignStageProgress } from '../types/campaign.js'
import type { Expedition } from '../types/variants.js'

export const WHEEL_SCENES = ['wheel-entry', 'wheel-shaft', 'wheel-flood'] as const
export const SAIL_SCENES = ['sail-rise', 'sail-release'] as const

/** A cleared journal may be reopened from the field. Never replay a cold start over a victory. */
export function riverFinale(
  run: Expedition | null,
  p: CampaignStageProgress,
): (typeof WHEEL_SCENES)[number] | (typeof SAIL_SCENES)[number] | null {
  if (p.id !== 'waterwheel' && p.id !== 'white-sail') return null
  const wheel = p.id === 'waterwheel'
  if (p.cleared || run?.phase === 'won') {
    const end = wheel ? 'wheel-flood' : 'sail-release'
    return p.scenes.includes(end) ? null : end
  }
  if (!run || run.phase === 'retreated' || run.phase === 'lost') return null
  const now = wheel ? (run.floor === 1 ? 'wheel-entry' : 'wheel-shaft') : 'sail-rise'
  return p.scenes.includes(now) ? null : now
}
