import { message } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { StoryScene } from '../types/story.js'

/** Scene names are shared by physical doors, quest destinations and atlas nodes. */
export function worldSceneName(language: Language, id: StoryScene['id']): string {
  switch (id) {
    case 'split-bank':
      return message(language, 'causeway.bank')
    case 'upstream-steps':
      return message(language, 'causeway.upstream')
    case 'driftwood-bank':
      return message(language, 'convoy.bank')
    case 'awakening':
      return message(language, 'story.awakening')
    case 'trail':
      return message(language, 'story.trail')
    case 'approach':
      return message(language, 'story.approach')
    case 'reed-camp':
      return message(language, 'recollection.camp')
    case 'old-ferry':
      return message(language, 'ferry.destination')
    case 'camp':
      return message(language, 'story.camp')
    case 'north-road':
      return message(language, 'story.north-road')
    case 'quarry-yard':
      return message(language, 'story.quarry-yard')
    case 'quarry-passage':
      return message(language, 'story.quarry-passage')
    case 'quarry-machine':
      return message(language, 'story.quarry-machine')
    case 'tower-landing':
      return message(language, 'story.tower-landing')
    case 'northwest-bridge':
      return message(language, 'finale.bridge')
    case 'blockade-pass':
      return message(language, 'finale.pass')
  }
}

/** Field caches, minimap and chart share the same map key and display name. */
export function sightName(l: Language, kind: import('../types/countryside.js').SightKind): string {
  switch (kind) {
    case 'eyrie':
      return message(l, 'field.sight-eyrie')
    case 'kiln':
      return message(l, 'field.sight-kiln')
    case 'kite':
      return message(l, 'field.sight-kite')
    case 'crossing':
      return message(l, 'field.sight-crossing')
    case 'mill':
      return message(l, 'field.sight-mill')
    case 'oak':
      return message(l, 'field.sight-oak')
    case 'arch':
      return message(l, 'field.sight-arch')
    case 'bell':
      return message(l, 'field.sight-bell')
    case 'vane':
      return message(l, 'field.sight-vane')
    case 'crane':
      return message(l, 'field.sight-crane')
    case 'crystal':
      return message(l, 'field.sight-crystal')
    case 'gear':
      return message(l, 'field.sight-gear')
    case 'scope':
      return message(l, 'field.sight-scope')
    case 'ruin':
      return message(l, 'field.sight-ruin')
    case 'pikes':
      return message(l, 'field.sight-pikes')
    case 'beacon':
      return message(l, 'field.sight-beacon')
    case 'wheel':
      return message(l, 'field.sight-wheel')
    case 'hulk':
      return message(l, 'field.sight-hulk')
    case 'spire':
      return message(l, 'field.sight-spire')
    case 'willow':
      return message(l, 'field.sight-willow')
    case 'campfire':
      return message(l, 'field.sight-campfire')
    case 'viaduct':
      return message(l, 'field.sight-viaduct')
    case 'boat':
      return message(l, 'field.sight-boat')
    case 'cart':
      return message(l, 'field.sight-cart')
    case 'tent':
      return message(l, 'field.sight-tent')
    case 'obelisk':
      return message(l, 'field.sight-obelisk')
  }
}
