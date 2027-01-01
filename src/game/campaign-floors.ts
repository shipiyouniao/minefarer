import { pressureLayout } from './pressure-layout.js'
import { wheelLayout } from './waterwheel.js'
import { sailArena } from './tide-battle.js'
import { borrowedLane } from './borrowed-lane.js'
import { causewayLayout } from './causeway-layout.js'
import { keelcrabLayout } from './keelcrab-battle.js'
import { convoyLayout, WRECK_BOSS_FLOOR } from './convoy-layout.js'
import { ferryLayout } from './ferry-layout.js'
import { railLayout } from './rail-layout.js'
import { controlLayout, blockadeLayout } from './chapter-layout.js'
import { campaignLayout } from './campaign-layout.js'
import { signalLayout } from './signal-layout.js'
import { observatoryLayout } from './observatory-layout.js'
import { waterwayLayout } from './waterway-layout.js'
import type { CampaignRevision } from '../types/campaign.js'
import type { DungeonLayout } from '../types/dungeon-generation.js'

/** Resolve authored providers before the shared expedition engine creates an attempt. */
export function campaignFloor(revision: CampaignRevision, floor: number): DungeonLayout {
  switch (revision) {
    case 'waterwheel-v1':
      return wheelLayout(floor)
    case 'white-sail-v1': {
      const { game, entrance, boss, walls } = sailArena()
      return { game, entrance, exit: boss, walls, treasures: [] }
    }
    case 'borrowed-lane-v1':
      return borrowedLane()
    case 'broken-causeway-v1':
      return causewayLayout(floor)
    case 'wreck-harbor-v3':
      return floor < WRECK_BOSS_FLOOR ? convoyLayout(floor) : keelcrabLayout()
    case 'pressure-cove-v4':
      return pressureLayout(floor)
    case 'reed-channels-v3':
      return ferryLayout(floor)
    case 'quarry-rescue-v1':
      return railLayout(floor)
    case 'tower-road-v4':
      return campaignLayout(floor)
    case 'tower-relay-v1':
      return signalLayout(floor)
    case 'ridge-observatory-v1':
      return observatoryLayout(floor)
    case 'tower-control-v1':
      return controlLayout(floor)
    case 'northwest-bastion-v1':
      return blockadeLayout(floor)
    case 'old-waterway-v1':
      return waterwayLayout(floor)
  }
}
