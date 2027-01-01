import type { CampaignStageProgress } from '../types/campaign.js'
import type { Expedition } from '../types/variants.js'

/** Only committed arrivals and cleared rooms may interrupt interaction with the board. */
export function encounterShot(
  run: Expedition,
  progress: CampaignStageProgress,
): 'arrival' | 'victory' | 'passage' | null {
  const { phase, encounter, departure } = run
  if (phase === 'boss' && encounter?.turn === 1) {
    if (
      departure.campaign &&
      progress.scenes.includes(
        encounter.kind === 'tide'
          ? 'sail-rise'
          : encounter.kind === 'keelcrab'
            ? 'wreck-crab'
            : 'pass-guardian',
      )
    )
      return null
    return 'arrival'
  }
  if (phase !== 'won' && phase !== 'reward') return null
  if (encounter?.health === 0) return 'victory'
  return phase === 'won' && departure.campaign && !encounter ? 'passage' : null
}
