import { ferryStops } from './old-ferry.js'
import type { StoryProgress, StoryScene, StoryTask } from '../types/story.js'

/** Task locations follow accepted world outcomes and remain independent of atlas display order. */
export function storyTaskLocation(progress: StoryProgress, task: StoryTask): StoryScene['id'] {
  switch (task) {
    case 'goose-cart':
      return 'reed-camp'
    case 'raise-chain':
    case 'still-tide':
    case 'free-skiffs':
      return 'upstream-steps'
    case 'cross-causeway':
      return 'split-bank'
    case 'silence-wreck': {
      // While the log names a household or a delivery, show that town on the map.
      const stop = ferryStops(progress)[0]
      return !stop ? 'driftwood-bank' : stop === 'post' ? 'camp' : 'reed-camp'
    }
    case 'investigate-pressure':
      return 'old-ferry'
    case 'investigate-ferry':
    case 'settle-reed-camp':
      return 'reed-camp'
    case 'rescue-toma':
      return 'quarry-yard'
    case 'restore-west-line':
    case 'reach-tower':
      return 'tower-landing'
    case 'open-blockade':
      return progress.facts?.includes('west-shortcut') ? 'blockade-pass' : 'northwest-bridge'
    case 'survey-ridge':
    case 'find-beacon':
    case 'survey-road':
      return 'north-road'
    case 'repair-lift':
      return progress.facts?.includes('spindle-secured') ? 'north-road' : 'quarry-machine'
    case 'lost-satchel':
      return 'trail'
    default:
      return 'camp'
  }
}
