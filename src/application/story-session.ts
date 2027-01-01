import { TOMA_CAMP_CELL } from '../game/rail-story.js'
import { buildings } from '../game/towns.js'
import { keelRoute, recordKeel } from '../game/old-ferry.js'
import { dispatchCart, departPass } from '../game/post-cart.js'
import { pastime } from '../game/pastimes.js'
import { monsterXP } from '../game/adventurer.js'
import type { Skirmish } from '../game/wildlife.js'
import type { Passage } from '../types/countryside.js'
import { globalCell, steps } from '../game/countryside.js'
import { canCross } from '../game/trail.js'
import { NORTHWEST_PORTALS } from '../game/northwest-world.js'
import { STARTER } from '../game/adventurer.js'
import type { RegionalPerformanceId } from '../types/recollection.js'
import {
  regionalCamp,
  isRegionalCamp,
  campResidents,
  RECOLLECTION_LANTERN_CELL,
} from '../game/regional-camps.js'
import { northwestPortals, readyForValley } from '../game/northwest-world.js'
import {
  canEnterNorthRoad,
  canEnterQuarry,
  canUseHaulTrack,
  canUseStoryLift,
} from '../game/story-world-access.js'
import { STORY_SCENES } from '../game/story-content.js'
import { checkpointStory, restoreStoryWorld, storyWorldScenes } from '../game/story-checkpoint.js'
import { recordStoryFacts, storyTaskIntroduced } from '../game/story-quests.js'
import { CampSession } from './camp-session.js'
import { CAMP_SCENE, QUARRY_GATE, STORY_REVISION } from '../game/story-content.js'
import {
  actStory,
  buildStoryBoard,
  createStoryRun,
  legacyStoryRoute,
  revealBorder,
  storyPath,
} from '../game/story.js'
import { adjacentSteps } from '../game/variant-board.js'
import type {
  StoryAction,
  StoryDialogueId,
  StoryProgress,
  StoryRun,
  StoryTask,
} from '../types/story.js'

/** Own authored progression independently of a paused roguelite attempt. */
export class StorySession {
  readonly camp: CampSession
  private current: StoryRun | null = null

  /** Restore current content only; retire old attempts to camp with one compensation. */
  constructor(camp: CampSession) {
    this.camp = camp
    camp.acceptWaterwayRoute()
    camp.acceptDiscoveredRoutes()

    const story = camp.story
    if (story.world) {
      if (story.world.revision !== STORY_REVISION) {
        const active = story.world.active !== null

        camp.retireStoryWorld(active)

        return
      }

      this.current = restoreStoryWorld(story.world)

      return
    }

    if (story.journal && story.journal.revision !== STORY_REVISION) {
      camp.retireStoryWorld(true)
      return
    }

    const atCamp = story.arrived && !story.journal
    const history = atCamp ? story.route : story.journal
    let run =
      story.routeLegacy || (atCamp && !history)
        ? legacyStoryRoute(story.completed.includes('lost-satchel'))
        : createStoryRun()
    for (const action of history?.actions ?? []) {
      const next = actStory(run, action)
      if (next === run) break

      run = next
    }

    if (atCamp) {
      const checkpoint = checkpointStory(run)
      const progress = { ...story, journal: null, world: { ...checkpoint, active: null } }

      delete progress.route
      delete progress.routeLegacy
      camp.saveStory(progress)
    } else {
      this.current = run
      this.persist()
    }
  }

  /** Null identifies the persistent camp scene. */
  get run(): StoryRun | null {
    return this.current
  }

  /** A world exchange grants no currency and cannot be completed from another map. */
  completeRegionalScene(scene: RegionalPerformanceId): boolean {
    const progress = this.camp.story
    if (
      this.current ||
      progress.campId !== 'reed-camp' ||
      !progress.facts?.includes('chapter-one-cleared')
    )
      return false
    if (scene === 'ferry-lead' && !progress.facts?.includes('reed-camp-settled')) return false
    if (scene === 'recollection-light' && progress.campPosition !== RECOLLECTION_LANTERN_CELL)
      return false
    this.camp.saveStory(
      recordStoryFacts(progress, [
        scene === 'reed-arrival'
          ? 'reed-camp-settled'
          : scene === 'ferry-lead'
            ? 'ferry-lead'
            : 'recollection-awakened',
      ]),
    )
    this.camp.acceptDiscoveredRoutes()
    return true
  }

  /** The southern camp gate reopens the preserved route, without awarding arrival again. */
  leaveCamp(): boolean {
    const progress = this.camp.story
    if (
      this.current ||
      !progress.arrived ||
      regionalCamp(progress.campId).id !== 'camp' ||
      progress.campPosition !== buildStoryBoard(CAMP_SCENE).exit
    )
      return false

    const world = progress.world
    const saved =
      world &&
      (world.scenes.length === 0
        ? legacyStoryRoute(progress.completed.includes('lost-satchel'))
        : restoreStoryWorld(world, 'approach'))
    if (!saved) return false

    this.current = { ...saved, health: 3, player: saved.board.exit, phase: 'exploring' }
    this.persist()

    return true
  }

  /** Enter the northern world road after the guide has supplied its map. */
  enterNorthRoad(): boolean {
    const progress = this.camp.story
    if (
      this.current ||
      regionalCamp(progress.campId).id !== 'camp' ||
      progress.campPosition !== 13 ||
      !canEnterNorthRoad(progress) ||
      !progress.world
    )
      return false

    const saved = restoreStoryWorld(progress.world, 'north-road')
    const initial = saved ?? { ...createStoryRun(3), visited: storyWorldScenes(progress.world) }

    this.current = {
      ...initial,
      player: initial.board.entrance,
      health: 3,
      phase: 'exploring',
    }
    this.persist()

    return true
  }

  /** Save each accepted interaction before its presentation animation begins. */
  dispatch(action: StoryAction): boolean {
    if (!this.current) return false

    const next = actStory(this.current, action)
    if (next === this.current) return false

    this.current = next
    this.persist()

    return true
  }

  /** Settle each actual kill, even when another animal is still fighting. */
  settleFight(battle: Skirmish): boolean {
    const progress = this.camp.story,
      hero = progress.hero ?? STARTER
    if (!progress.trail || progress.trail.position === null || battle.lossRecorded) return false
    battle.trail.stamina = battle.hp && battle.life ? battle.life : undefined
    battle.trail.wildlife = battle.population.save()
    const kills = battle.claim()
    if (kills.length) {
      const xp = kills.reduce(
        (sum, d) => sum + monsterXP(42 + d.level * 3, d.level, battle.stats.level),
        0,
      )
      this.camp.saveStory(
        {
          ...progress,
          trail: battle.trail.checkpoint(),
          hero: {
            ...hero,
            combatXP: hero.combatXP + xp,
            bestiary: [...new Set([...(hero.bestiary ?? []), ...kills.map((d) => d.id)])],
          },
        },
        kills.reduce((sum, d) => sum + 9 + d.level * 3, 0),
      )
    }
    if (!battle.life) {
      battle.lossRecorded = true
      const left = progress.trail.health - 1
      this.saveTrail({ ...battle.trail.checkpoint(), position: null, health: left > 0 ? left : 3 })
      return true
    }
    if (!kills.length) this.saveTrail(battle.trail.checkpoint())
    return !!kills.length
  }

  /** Apply a border reveal only after the outdoor approach animation has finished. */
  revealFromTrail(locals: readonly number[], health: number): number {
    if (!this.current || !locals.length) return health
    this.current = revealBorder({ ...this.current, health }, locals)
    return this.current.health
  }

  /** Consume the meal and heal the currently active scene in the same checkpoint. */
  serve(dish: import('../types/pastimes.js').Dish): boolean {
    if (this.current && this.current.phase !== 'exploring') return false
    const progress = this.camp.story
    const life = this.current?.health ?? progress.trail?.health ?? 3
    if (!progress.trail || life >= 3) return false
    const trail = { ...progress.trail, health: life }
    const result = pastime({ ...progress, trail }, 0, { type: 'serve', dish })
    if (!result) return false
    const next = this.current ? { ...this.current, health: life + 1 } : null
    this.camp.saveStory({
      ...progress,
      hero: result.hero,
      trail: { ...trail, health: life + 1 },
      ...(next ? { world: checkpointStory(next) } : {}),
    })
    this.current = next
    return true
  }
  /** Outdoor progress and one-time rewards share the same write as the current hearts. */
  saveTrail(memory: import('../types/story.js').TrailMemory, reward = 0): void {
    const progress = this.camp.story
    if (this.current && this.current.phase !== 'fallen')
      this.current = { ...this.current, health: memory.health }
    this.camp.saveStory(
      {
        ...progress,
        trail: memory,
        ...(this.current ? { world: checkpointStory(this.current) } : {}),
      },
      reward,
    )
  }

  /** Finish the chapter at Nia’s side. The choice and the chapter share a single save write. */
  leaveValley(expected: import('../types/adventurer.js').Keel | undefined): boolean {
    const p = this.camp.story
    const stage = this.camp.stageProgress('white-sail')
    const nia = regionalCamp('reed-camp').nia
    if (
      this.current ||
      p.campId !== 'reed-camp' ||
      !p.arrived ||
      p.trail?.position != null ||
      !stage.cleared ||
      !stage.scenes.includes('sail-release') ||
      !p.facts?.includes('tide-relieved') ||
      p.facts.includes('chapter-two-cleared') ||
      p.hero?.keel !== expected ||
      !adjacentSteps(buildStoryBoard(regionalCamp('reed-camp').scene).game, nia).includes(
        p.campPosition,
      )
    )
      return false
    this.camp.saveStory(
      recordStoryFacts(
        p,
        keelRoute(expected) ? ['chapter-two-cleared'] : ['chapter-two-cleared', 'ferry-sold'],
      ),
    )
    return true
  }

  /** Record only the conversation the player finished at the active counter. */
  settleKeel(
    visit: import('../types/adventurer.js').KeelVisit,
    expected: import('../types/adventurer.js').Keel | undefined,
    confirm = false,
  ): boolean {
    const progress = this.camp.story
    if (this.current || !progress.arrived || progress.hero?.keel !== expected) return false
    const next = recordKeel(progress, visit, confirm)
    if (!next) return false
    this.camp.saveStory(next)
    return true
  }

  /** The post car and the meal cart compete for one trip. */
  dispatchCart(move: import('../types/adventurer.js').Dispatch): boolean {
    const current = this.camp.story
    if (this.current || !current.arrived || regionalCamp(current.campId).id !== 'camp') return false
    const position = current.trail?.position
    if (move === 'mail' || move === 'supper') {
      const trade = move === 'mail' ? 'post' : 'kitchen'
      const shop = buildings.find((b) => b.city === 'camp' && b.trade === trade)
      if (!shop?.counters.some((c) => c.service === position)) return false
    } else if (
      position != null ||
      !adjacentSteps(buildStoryBoard(CAMP_SCENE).game, current.campPosition).includes(
        TOMA_CAMP_CELL,
      )
    )
      return false

    const next = dispatchCart(current, move)
    if (!next) return false
    this.camp.saveStory(next)
    return true
  }

  /** Change the active puzzle only after an outdoor walk reaches its district.
   * The trail coordinate stays authoritative until a footstep actually lands on authored ground. */
  arriveOnFoot(
    link: Passage,
    memory: import('../types/story.js').TrailMemory,
    reward = 0,
  ): boolean {
    const old = this.camp.story
    const from = this.current?.board.scene.id ?? regionalCamp(old.campId).id
    if (
      from !== link.from ||
      memory.position === null ||
      !old.world ||
      !canCross(link, old) ||
      (this.current && !storyPath(this.current.board, this.current.player, link.start)) ||
      this.current?.phase === 'fallen'
    )
      return false
    const dest = link.to
    const portal = NORTHWEST_PORTALS.find((p) => p.scene === from && p.destination === dest)
    const arrival = portal?.outcome ? [portal.outcome] : []
    const world = this.current ? checkpointStory(this.current) : old.world
    const travel = {
      ...(dest === 'reed-camp' ? departPass(old) : old),
      world,
      journal: null,
      trail: memory,
    }
    if (isRegionalCamp(dest)) {
      const delivered = old.facts?.includes('satchel-secured')
      this.current = null
      this.camp.saveStory(
        recordStoryFacts(
          {
            ...travel,
            world: { ...world, active: null },
            arrived: true,
            campId: dest,
            campPosition: link.end,
            trail: { ...memory, health: 3 },
          },
          [
            ...arrival,
            ...(dest === 'camp' ? ['camp-reached' as const] : []),
            ...(delivered ? ['satchel-delivered' as const] : []),
          ],
        ),
        reward,
      )
    } else {
      const saved = restoreStoryWorld(world, dest) ?? {
        ...createStoryRun(STORY_SCENES.findIndex((s) => s.id === dest)),
        visited: storyWorldScenes(world),
      }
      const cell = saved.board.game.cells[link.end]
      if (!cell || cell.visibility !== 'revealed' || saved.board.walls.includes(link.end))
        return false
      this.current = {
        ...saved,
        player: link.end,
        health: memory.health,
        phase: 'exploring',
        rescuedSupplies: !!old.facts?.includes('satchel-secured') || saved.rescuedSupplies,
      }
      this.camp.saveStory(
        recordStoryFacts(
          { ...travel, world: checkpointStory(this.current), arrived: false },
          arrival,
        ),
        reward,
      )
    }
    this.camp.acceptDiscoveredRoutes()
    return true
  }

  /** Transfer a footstep onto a surveyed cell without resolving a portal, pickup or NPC. */
  standOnGround(index: number, approach?: readonly number[]): boolean {
    const p = this.camp.story
    if (p.trail?.position == null && !approach) return false
    const run = this.current
    const board = run?.board ?? buildStoryBoard(regionalCamp(p.campId).scene)
    if (
      board.walls.includes(index) ||
      board.game.cells[index]?.visibility !== 'revealed' ||
      (!run && campResidents(p, this.camp.signalRescue.cleared).includes(index))
    )
      return false
    if (approach) {
      const start = p.trail?.position ?? globalCell(board.scene, run?.player ?? p.campPosition)
      if (
        approach[0] !== start ||
        approach.at(-1) !== globalCell(board.scene, index) ||
        approach.some((n, k) => k > 0 && !steps(approach[k - 1]!).includes(n))
      )
        return false
    }
    const landed = p.trail ? { ...p, trail: { ...p.trail, position: null } } : p
    if (run) {
      if (run.phase !== 'exploring' || (!approach && !storyPath(board, run.player, index)))
        return false
      this.current = {
        ...run,
        player: index,
        collected: run.collected || index === run.board.treasure,
      }
      // Landing directly on the lift still counts as finding it, even without another local step.
      this.persist(landed)
    } else this.camp.saveStory({ ...landed, campPosition: index })
    return true
  }

  /** Return to an unlocked camp without losing explored scenes or replaying arrival dialogue. */
  fastTravelCamp(destination: 'camp' | 'reed-camp'): boolean {
    const progress = this.camp.story
    if (
      !progress.mapOwned ||
      !progress.world ||
      (this.current && this.current.phase !== 'exploring') ||
      progress.dialogue?.active
    )
      return false
    const unlocked =
      destination === 'reed-camp'
        ? readyForValley(progress)
        : progress.completed.includes('reach-camp') || progress.facts?.includes('camp-reached')
    if (!unlocked) return false
    const world = this.current ? checkpointStory(this.current) : progress.world
    this.current = null
    this.camp.saveStory({
      ...(destination === 'reed-camp'
        ? recordStoryFacts(departPass(progress), ['reed-camp-reached'])
        : progress),
      arrived: true,
      campId: destination,
      ...(progress.trail ? { trail: { ...progress.trail, position: null, health: 3 } } : {}),
      campPosition: buildStoryBoard(regionalCamp(destination).scene).entrance,
      journal: null,
      world: { ...world, active: null },
    })
    return true
  }

  /** Cross a named world doorway while retaining explored cells and independent campaign attempts. */
  travelNorthwest(): boolean {
    const progress = this.camp.story
    const run = this.current
    if (run && run.phase !== 'exploring') return false

    const portal = northwestPortals(
      run?.board.scene.id ?? regionalCamp(progress.campId).id,
      progress,
    ).find((entry) => entry.index === (run?.player ?? progress.campPosition))
    if (!portal || !progress.world) return false

    const world = run ? checkpointStory(run) : progress.world
    const crossing = portal.destination === 'reed-camp' ? departPass(progress) : progress
    const story = portal.outcome ? recordStoryFacts(crossing, [portal.outcome]) : crossing
    if (isRegionalCamp(portal.destination)) {
      this.current = null
      this.camp.saveStory({
        ...story,
        arrived: true,
        campPosition: portal.arrival,
        campId: portal.destination,
        journal: null,
        world: { ...world, active: null },
      })

      return true
    }

    const saved = restoreStoryWorld(world, portal.destination)
    const initial = saved ?? {
      ...createStoryRun(STORY_SCENES.findIndex((scene) => scene.id === portal.destination)),
      visited: storyWorldScenes(world),
    }

    this.current = {
      ...initial,
      player: portal.arrival,
      health: run?.health ?? 3,
      phase: 'exploring',
    }
    this.camp.saveStory(story)
    this.persist()

    return true
  }

  /** Physical world doorways share their prerequisite checks with durable repair outcomes. */
  travelWorld(): boolean {
    if (this.travelNorthwest()) return true

    const run = this.current
    if (!run || run.phase !== 'exploring' || run.floor < 3 || run.floor > 7) return false

    const progress = this.camp.story
    let floor: number | null = null
    let target: number | null = null
    if (run.floor === 3) {
      if (run.player === run.board.entrance) return this.dispatch({ type: 'return' })

      if (run.player === QUARRY_GATE && canEnterQuarry(progress)) floor = 4

      if (run.player === run.board.exit && progress.facts?.includes('spindle-secured')) {
        if (!progress.facts.includes('lift-restored')) {
          this.camp.saveStory(recordStoryFacts(progress, ['lift-restored']))
          return true
        }
        if (canUseStoryLift(progress)) floor = 7
      }
    } else if (run.player === run.board.entrance) {
      floor = run.floor === 7 ? 3 : run.floor - 1
      target = run.floor === 4 ? QUARRY_GATE : createStoryRun(floor).board.exit
    } else if (run.player === run.board.exit && run.floor < 6) floor = run.floor + 1
    else if (run.floor === 6 && run.player === run.board.exit) {
      // The repaired haul track is a physical shortcut, available after recovering the spindle.
      if (!canUseHaulTrack(run.collected, run.operated)) return false

      floor = 3
      target = createStoryRun(3).board.exit
    }

    if (floor === null) return false

    const { visited = [], ...snapshot } = run
    const saved = visited.find((scene) => scene.floor === floor) ?? createStoryRun(floor)

    this.current = {
      ...saved,
      player: target ?? saved.board.entrance,
      health: run.health,
      phase: 'exploring',
      visited: [
        ...visited.filter((scene) => scene.floor !== floor && scene.floor !== run.floor),
        snapshot,
      ],
    }
    this.persist()

    return true
  }

  /** Accept only the objective introduced by the current scene's completed dialogue. */
  acceptTask(): StoryTask | null {
    const progress = this.camp.story
    const event = !this.current
      ? 'arrival'
      : this.current.floor === 0
        ? 'wake'
        : this.current.floor === 1
          ? 'trail'
          : null
    const id = event ? storyTaskIntroduced(event, progress) : null
    if (!id || progress.accepted?.includes(id) || progress.completed.includes(id)) return null

    this.camp.saveStory({
      ...progress,
      accepted: [...(progress.accepted ?? []), id],
      pinned: [...(progress.pinned ?? []), id],
    })

    return id
  }

  /** Tracking affects only the sidebar, never objective progression or rewards. */
  togglePin(id: StoryTask): void {
    const progress = this.camp.story
    if (!progress.accepted?.includes(id) || progress.completed.includes(id)) return

    const pinned = progress.pinned ?? []

    this.camp.saveStory({
      ...progress,
      pinned: pinned.includes(id) ? pinned.filter((task) => task !== id) : [...pinned, id],
    })
  }

  /** Persist the current sentence without coupling progression to localized text. */
  checkpointDialogue(id: StoryDialogueId, beat: number): void {
    const progress = this.camp.story
    if (progress.dialogue?.completed.includes(id)) return

    this.camp.saveStory({
      ...progress,
      dialogue: { completed: progress.dialogue?.completed ?? [], active: { id, beat } },
    })
  }

  /** Quest acceptance, map handover and event completion share one atomic save. */
  completeDialogue(id: StoryDialogueId): StoryTask | null {
    if (
      id === 'north-road-report' &&
      (this.current ||
        !this.camp.story.facts?.includes('lift-discovered') ||
        !adjacentSteps(buildStoryBoard(CAMP_SCENE).game, this.camp.story.campPosition).includes(51))
    )
      return null

    const progress =
      id === 'north-road-report'
        ? recordStoryFacts(this.camp.story, ['road-reported'])
        : this.camp.story
    if (progress.dialogue?.completed.includes(id)) return null

    const accept = storyTaskIntroduced(id, progress)
    const hero = progress.hero ?? STARTER
    const gift =
      id === 'guide' && progress.completed.includes('meet-guide') && !hero.forged.includes('paring')

    this.camp.saveStory({
      ...progress,
      ...(gift
        ? {
            hero: {
              ...hero,
              forged: [...hero.forged, 'paring'],
              worn: hero.worn.some((i) => i === 'knife' || i === 'sabre')
                ? hero.worn
                : [...hero.worn, 'paring'],
            },
          }
        : {}),
      accepted: accept ? [...(progress.accepted ?? []), accept] : (progress.accepted ?? []),
      pinned: accept ? [...(progress.pinned ?? []), accept] : (progress.pinned ?? []),
      mapOwned: progress.mapOwned || (id === 'guide' && progress.completed.includes('meet-guide')),
      dialogue: { completed: [...(progress.dialogue?.completed ?? []), id], active: null },
    })

    return accept
  }

  /** The guide hands over the map after the player finishes the camp conversation. */
  receiveMap(): void {
    const progress = this.camp.story
    if (progress.completed.includes('meet-guide'))
      this.camp.saveStory({ ...progress, mapOwned: true })
  }

  /** Approach the guide from a neighboring tile so both characters remain visible. */
  campPath(index: number): readonly number[] | null {
    const progress = this.camp.story
    const board = buildStoryBoard(regionalCamp(progress.campId).scene)
    const residents = campResidents(progress, this.camp.signalRescue.cleared)
    const player =
      board.walls.includes(progress.campPosition) || residents.includes(progress.campPosition)
        ? board.entrance
        : progress.campPosition
    if (!progress.arrived) return null

    const resident = residents.includes(index)
    const targets = resident ? adjacentSteps(board.game, index) : [index]
    const paths = targets.flatMap((target) => {
      const path = storyPath({ ...board, walls: [...board.walls, ...residents] }, player, target)
      return path ? [path] : []
    })

    return paths.sort((a, b) => a.length - b.length)[0] ?? null
  }

  /** Persist movement through already established safe camp paths. */
  moveCamp(index: number): boolean {
    const path = this.campPath(index)
    if (!path) return false

    const progress = this.camp.story
    this.camp.saveStory({
      ...progress,
      campPosition: path.at(-1)!,
      ...(progress.trail ? { trail: { ...progress.trail, position: null, health: 3 } } : {}),
    })

    return true
  }

  /** A conversation after physical arrival completes the camp's first main objective. */
  meetGuide(): void {
    const progress = this.camp.story
    const board = buildStoryBoard(CAMP_SCENE)
    if (
      regionalCamp(progress.campId).id !== 'camp' ||
      !progress.arrived ||
      !adjacentSteps(board.game, progress.campPosition).includes(51)
    )
      return

    this.camp.saveStory(recordStoryFacts(progress, ['guide-met']))
  }

  /** Arrival, journal removal and one-time rewards share a single storage write. */
  private persist(previous = this.camp.story): void {
    const run = this.current
    if (!run) return

    const old = { ...previous }

    delete old.route
    delete old.routeLegacy

    const arrived = run.phase === 'arrived'
    const progress: StoryProgress = {
      ...old,
      arrived,
      ...(arrived ? { campId: 'camp' as const } : {}),
      journal: null,
      world: checkpointStory(arrived ? { ...run, health: 3 } : run),
      ...(arrived && run.board.scene.id === 'north-road' ? { campPosition: 13 } : {}),
    }

    this.camp.saveStory(
      recordStoryFacts(progress, [
        ...((run.floor === 1 && run.collected) || run.rescuedSupplies
          ? ['satchel-secured' as const]
          : []),
        ...(run.board.scene.id === 'quarry-machine' && run.collected
          ? ['spindle-secured' as const]
          : []),
        ...(run.board.scene.id === 'tower-landing' && run.player === run.board.exit
          ? ['tower-reached' as const]
          : []),
        ...(arrived ? ['camp-reached' as const] : []),
        ...(run.board.scene.id === 'north-road' && run.player === run.board.exit
          ? ['lift-discovered' as const]
          : []),
        ...(arrived && run.rescuedSupplies ? ['satchel-delivered' as const] : []),
      ]),
    )
    this.camp.acceptDiscoveredRoutes()
    if (arrived) this.current = null
  }
}
