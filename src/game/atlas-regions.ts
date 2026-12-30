import { campaignStage } from './campaign-catalog.js'
import type { Expedition } from '../types/variants.js'
import type { AtlasRegion, AtlasRegionId, AtlasRegionConnection } from '../types/atlas.js'
import type { StoryScene } from '../types/story.js'

/** Only authored regions are named; the remaining world is unsurveyed space, not fake content. */
export const ATLAS_REGIONS: readonly AtlasRegion[] = [
  { id: 'woodland', x: 66, y: 72, width: 18, height: 22, entrance: 'camp' },
  { id: 'reedbank', x: 48, y: 57, width: 18, height: 24, entrance: 'reed-camp' },
]

/** Chapter Two begins beyond the northwest pass; all earlier scenes belong to the woodlands. */
export function atlasRegionForScene(scene: StoryScene['id']): AtlasRegionId {
  if (scene === 'split-bank' || scene === 'upstream-steps') return 'reedbank'
  return scene === 'reed-camp' || scene === 'old-ferry' || scene === 'driftwood-bank'
    ? 'reedbank'
    : 'woodland'
}

export const ATLAS_REGION_CONNECTIONS: readonly AtlasRegionConnection[] = [
  { from: 'woodland', to: 'reedbank', via: { x: 58, y: 61 } },
]

/** A campaign stores a revision, so use its entrance to select the regional music. */
export function atlasRegionForFloor(run: Expedition): AtlasRegionId {
  if (run.departure.campaign)
    return atlasRegionForScene(campaignStage(run.departure.campaign).entrance.scene)
  return run.current || run.pressure || run.causeway || run.convoy ? 'reedbank' : 'woodland'
}
