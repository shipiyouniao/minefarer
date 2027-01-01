import { pastime, emptyBook } from '../game/pastimes.js'
import { improve, extensionCost } from '../game/house.js'
import { fit, gear, STARTER } from '../game/adventurer.js'
import type { GearId } from '../types/adventurer.js'
import { recordStoryFacts, storyTaskReward } from '../game/story-quests.js'
import type { CampaignSceneId } from '../types/campaign.js'
import type { CampaignStageId } from '../types/campaign.js'
import type { WaterwaySceneId } from '../types/waterway.js'
import type { ObservatorySceneId } from '../types/observatory.js'
import { STORY_REVISION } from '../game/story-content.js'
import { campaignProgress, updateCampaign } from '../game/campaign-catalog.js'
import type { CampaignStageProgress } from '../types/campaign.js'
import { allowedDeparture, buyUpgrade, EMPTY_CAMP } from '../game/expedition.js'
import { claimMilestone, equipTitle } from '../game/milestones.js'
import { VariantRepository } from '../persistence/variant-repository.js'
import type { MilestoneId } from '../types/milestones.js'
import type { CampLoadout, StoryProgress, StoryTask } from '../types/story.js'
import type { Camp, ExpeditionSave, Upgrade } from '../types/variants.js'

export const EMPTY_STORY: StoryProgress = {
  facts: [],
  dialogue: { completed: [], active: null },
  accepted: [],
  pinned: [],
  mapOwned: false,
  arrived: false,
  completed: [],
  claimed: [],
  campPosition: 31,
  journal: null,
}

/** Own shared camp mutations, preserving both independent attempts in the existing namespace. */
export class CampSession {
  private readonly repository: VariantRepository

  /** Normalize legacy envelopes before a new story write can bypass their settlement. */
  constructor(repository: VariantRepository) {
    this.repository = repository
    this.read()
  }

  /** Always read the latest whole envelope before applying a permanent mutation. */
  private read(): ExpeditionSave {
    const save = this.repository.expedition() ?? {
      version: 4,
      camp: EMPTY_CAMP,
      journal: null,
      records: [],
    }
    if (this.repository.migrated || this.repository.recovered) this.repository.saveExpedition(save)

    return save
  }

  /** Return the same wallet, licenses and milestones used by the roguelite. */
  get camp(): Camp {
    return this.read().camp
  }

  /** A rescued resident and optional record are permanent stage outcomes in the shared camp. */
  get signalRescue(): CampaignStageProgress {
    return campaignProgress(this.read().campaign, 'tower-relay')
  }

  /** Keep observatory outcomes available after settlement removes the active journal. */
  get observatory(): CampaignStageProgress {
    return campaignProgress(this.read().campaign, 'ridge-observatory')
  }

  /** The drainage expedition keeps its own attempt and once-only ending ledger. */
  get waterway(): CampaignStageProgress {
    return campaignProgress(this.read().campaign, 'old-waterway')
  }

  /** Read a stage without copying its journal into another campaign or the roguelite. */
  stageProgress(id: CampaignStageId): CampaignStageProgress {
    return campaignProgress(this.read().campaign, id)
  }

  /** Restore task acceptance from durable discoveries, including already settled saves. */
  acceptDiscoveredRoutes(): void {
    let story = this.story
    const tasks: readonly StoryTask[] = [
      ...(story.facts?.includes('tide-relieved') &&
      this.stageProgress('white-sail').scenes.includes('sail-release')
        ? ['goose-cart' as const]
        : []),
      ...(story.facts?.includes('mill-open') &&
      this.stageProgress('waterwheel').scenes.includes('wheel-flood')
        ? ['still-tide' as const]
        : []),
      ...(story.facts?.includes('lane-cleared') &&
      this.stageProgress('borrowed-lane').scenes.includes('lane-end')
        ? ['raise-chain' as const]
        : []),
      ...(story.facts?.includes('causeway-cleared') &&
      this.stageProgress('broken-causeway').scenes.includes('causeway-end')
        ? ['free-skiffs' as const]
        : []),
      ...(story.facts?.includes('pressure-cove-cleared') &&
      this.stageProgress('pressure-cove').scenes.includes('pressure-end')
        ? ['cross-causeway' as const]
        : []),
      ...(story.facts?.includes('ferry-channel-cleared') &&
      this.stageProgress('reed-channels').scenes.includes('ferry-end')
        ? ['investigate-pressure' as const]
        : []),
      ...(story.facts?.includes('ferry-lead') ? ['investigate-ferry' as const] : []),
      ...(story.facts?.includes('chapter-one-cleared') ? ['settle-reed-camp' as const] : []),
      ...(story.facts?.includes('lift-discovered') ? ['rescue-toma' as const] : []),
      ...(story.facts?.includes('beacon-recovered') ? ['restore-west-line' as const] : []),
      ...(story.facts?.includes('west-line-restored') ? ['open-blockade' as const] : []),
    ]
    const fresh = tasks.filter(
      (task) => !story.accepted?.includes(task) && !story.completed.includes(task),
    )
    if (!fresh.length) return

    story = recordStoryFacts(
      {
        ...story,
        accepted: [...(story.accepted ?? []), ...fresh],
        pinned: [...(story.pinned ?? []), ...fresh],
      },
      [],
    )
    this.saveStory(story)
  }

  /** Accept the optional invitation once, together with its task and physical route. */
  acceptWreckRumor(): void {
    const save = this.read()
    const progress = campaignProgress(save.campaign, 'pressure-cove')
    if (!progress.cleared || progress.scenes.includes('wreck-rumor')) return
    const story = save.story ?? EMPTY_STORY
    this.repository.saveExpedition({
      ...save,
      story: recordStoryFacts(
        {
          ...story,
          accepted: [...new Set([...(story.accepted ?? []), 'silence-wreck' as const])],
          pinned: [...new Set([...(story.pinned ?? []), 'silence-wreck' as const])],
        },
        ['wreck-rumor'],
      ),
      campaign: updateCampaign(save.campaign, {
        ...progress,
        scenes: [...progress.scenes, 'wreck-rumor'],
      }),
    })
  }

  /** Finish a recovered stage scene without repeating settlement or changing another stage. */
  completeStageScene(id: CampaignStageId, scene: CampaignSceneId): void {
    const save = this.read()
    const progress = campaignProgress(save.campaign, id)
    if (!progress.cleared || progress.scenes.includes(scene)) return

    this.repository.saveExpedition({
      ...save,
      campaign: updateCampaign(save.campaign, { ...progress, scenes: [...progress.scenes, scene] }),
    })
  }

  /** Accept the route at the survey site, including when loading an earlier completed survey. */
  acceptWaterwayRoute(): void {
    const story = this.story
    if (
      !this.observatory.cleared ||
      !story.facts?.includes('ridge-surveyed') ||
      story.accepted?.includes('find-beacon') ||
      story.completed.includes('find-beacon')
    )
      return

    this.saveStory({
      ...story,
      accepted: [...(story.accepted ?? []), 'find-beacon'],
      pinned: [...new Set([...(story.pinned ?? []), 'find-beacon' as const])],
    })
  }

  /** Camp conversations can be replayed without changing the settled stage reward. */
  completeWaterwayScene(scene: WaterwaySceneId): void {
    const save = this.read()
    const progress = campaignProgress(save.campaign, 'old-waterway')
    if (!progress.cleared || progress.scenes.includes(scene)) return

    this.repository.saveExpedition({
      ...save,
      campaign: updateCampaign(save.campaign, { ...progress, scenes: [...progress.scenes, scene] }),
    })
  }

  /** Finishing Nia's camp conversation accepts the route once, without granting currency. */
  acceptRidgeRoute(): void {
    if (!this.signalRescue.cleared || this.story.facts?.includes('ridge-route')) return

    const story = this.story

    this.saveStory(
      recordStoryFacts(
        {
          ...story,
          accepted: [...new Set([...(story.accepted ?? []), 'survey-ridge' as const])],
          pinned: [...new Set([...(story.pinned ?? []), 'survey-ridge' as const])],
        },
        ['ridge-route'],
      ),
    )
  }

  /** Recovery and later camp conversation share the same once-only performance ledger. */
  completeObservatoryScene(scene: ObservatorySceneId): void {
    const save = this.read()
    const progress = campaignProgress(save.campaign, 'ridge-observatory')
    if (!progress.cleared || progress.scenes.includes(scene)) return

    this.repository.saveExpedition({
      ...save,
      campaign: updateCampaign(save.campaign, {
        ...progress,
        scenes: [...progress.scenes, scene],
      }),
    })
  }

  /** Recover an interrupted ending without rebuilding the retired run or repeating settlement. */
  completeSignalRescue(): void {
    const save = this.read()
    const progress = campaignProgress(save.campaign, 'tower-relay')
    if (!progress.cleared || progress.scenes.includes('rescued')) return

    this.repository.saveExpedition({
      ...save,
      campaign: updateCampaign(save.campaign, {
        ...progress,
        scenes: [...progress.scenes, 'rescued'],
      }),
    })
  }

  /** Story attempts never borrow the roguelite journal slot. */
  get story(): StoryProgress {
    return this.read().story ?? EMPTY_STORY
  }

  /** Fall back only when a saved selection cannot be equipped under current camp rules. */
  get loadout(): CampLoadout {
    return this.equipped(this.read())
  }

  /** Freeze all story HUD values at one read of this slot, including pending stage performances. */
  snapshot(): Pick<
    import('../types/story.js').StoryViewState,
    'progress' | 'camp' | 'loadout' | 'campaign'
  > {
    const save = this.read()
    return {
      progress: save.story ?? EMPTY_STORY,
      camp: save.camp,
      loadout: this.equipped(save),
      ...(save.campaign ? { campaign: save.campaign } : {}),
    }
  }

  /** A locked item must never displace the basic explorer on either view. */
  private equipped(save: ExpeditionSave): CampLoadout {
    const loadout = save.loadout

    return loadout && allowedDeparture(save.camp, loadout.profession, loadout.equipment)
      ? loadout
      : { profession: 'explorer', equipment: [] }
  }

  /** Choose the next departure without changing an already active challenge snapshot. */
  selectLoadout(loadout: CampLoadout): boolean {
    const save = this.read()
    if (!allowedDeparture(save.camp, loadout.profession, loadout.equipment)) return false

    this.repository.saveExpedition({ ...save, loadout })

    return true
  }

  /** Purchase through the shared catalog and price table. */
  purchase(upgrade: Upgrade): boolean {
    return this.changeCamp((camp) => buyUpgrade(camp, upgrade))
  }

  /** Ordinary rewards stay idempotent across camp entry points. */
  claim(id: MilestoneId): boolean {
    return this.changeCamp((camp) => claimMilestone(camp, id))
  }

  /** Camp title selection affects only future departures. */
  title(id: MilestoneId | null): boolean {
    return this.changeCamp((camp) => equipTitle(camp, id))
  }

  /** Commit a pure permanent transition beside the latest story and challenge journals. */
  private changeCamp(change: (camp: Camp) => Camp): boolean {
    const save = this.read()
    const camp = change(save.camp)
    if (camp === save.camp) return false

    this.repository.saveExpedition({ ...save, camp })

    return true
  }

  /** Retire old terrain once; camp access is restored without paying a second arrival reward. */
  retireStoryWorld(active: boolean): void {
    const save = this.read()
    const story = save.story ?? EMPTY_STORY
    const progress = {
      ...story,
      arrived: true,
      journal: null,
      world: { revision: STORY_REVISION, active: null, hasVisited: false, scenes: [] },
      facts: [...new Set([...(story.facts ?? []), 'camp-reached' as const])],
      completed: [...new Set([...story.completed, 'reach-camp' as const])],
      claimed: [...new Set([...story.claimed, 'reach-camp' as const])],
      dialogue: { completed: story.dialogue?.completed ?? [], active: null },
    }

    delete progress.route
    delete progress.routeLegacy
    this.repository.saveExpedition({
      ...save,
      story: progress,
      camp: {
        ...save.camp,
        supplies: Math.min(Number.MAX_SAFE_INTEGER, save.camp.supplies + (active ? 200 : 0)),
      },
    })
  }

  /** Validate a workshop visit against the current save slot before paying for anything. */
  craft(action: Exclude<import('../types/pastimes.js').CraftAction, { type: 'serve' }>): boolean {
    const save = this.read(),
      story = save.story
    if (!story) return false
    const result = pastime(story, save.camp.supplies, action)
    if (!result) return false
    this.repository.saveExpedition({
      ...save,
      story: { ...story, hero: result.hero },
      camp: { ...save.camp, supplies: save.camp.supplies - result.price },
    })
    return true
  }
  /** Save the wallet and household together so switching slots never transfers vegetables or fees. */
  house(action: import('../types/town.js').HouseAction, now: number): boolean {
    const save = this.read(),
      story = save.story
    if (!story) return false
    const house = improve(story, save.camp.supplies, action, now)
    if (!house) return false
    const book = story.hero?.pastimes ?? emptyBook
    const harvested = house.radishes > (story.hero?.house?.radishes ?? 0)
    const hero = {
      ...(story.hero ?? STARTER),
      house,
      ...(harvested ? { pastimes: { ...book, harvests: Math.min(999, book.harvests + 1) } } : {}),
    }
    const trail = story.trail
    this.repository.saveExpedition({
      ...save,
      camp: {
        ...save.camp,
        supplies: save.camp.supplies - (action.type === 'extend' ? extensionCost : 0),
      },
      story: {
        ...story,
        hero,
        ...(action.type === 'eat' && trail
          ? { trail: { ...trail, health: trail.health + 1 } }
          : {}),
      },
    })
    return true
  }

  /** Buying a permanent piece and paying the smith are one atomic change to the shared envelope. */
  forge(id: GearId): boolean {
    const save = this.read(),
      story = save.story
    if (!story) return false
    const hero = story.hero ?? STARTER,
      cost = gear(id).cost
    if (id === 'paring' || (gear(id).slot === 'weapon' && !story.completed.includes('meet-guide')))
      return false
    if (hero.forged.includes(id) || save.camp.supplies < cost) return false
    const made = { ...hero, forged: [...hero.forged, id] }
    this.repository.saveExpedition({
      ...save,
      camp: { ...save.camp, supplies: save.camp.supplies - cost },
      story: { ...story, hero: fit(made, id) },
    })
    return true
  }

  /** Change permanent field gear without changing the expedition charm budget. */
  wear(id: GearId): boolean {
    const save = this.read(),
      story = save.story
    if (!story?.hero) return false
    const next = fit(story.hero, id)
    if (next === story.hero) return false
    this.repository.saveExpedition({ ...save, story: { ...story, hero: next } })
    return true
  }

  /** Claim completed story rewards and checkpoint shared progress in one storage write. */
  saveStory(story: StoryProgress, compensation = 0): void {
    const save = this.read()
    const previous = save.story ?? EMPTY_STORY
    const claimed = [...previous.claimed]
    let earned = compensation
    for (const id of story.completed) {
      if (claimed.includes(id)) continue

      claimed.push(id)
      earned += storyTaskReward(id)
    }

    const completed: StoryTask[] = [...new Set([...previous.completed, ...story.completed])]

    this.repository.saveExpedition({
      ...save,
      story: { ...story, arrived: story.arrived || previous.arrived, completed, claimed },
      camp: {
        ...save.camp,
        supplies: Math.min(Number.MAX_SAFE_INTEGER, save.camp.supplies + earned),
      },
    })
  }
}
