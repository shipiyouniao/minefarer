import {
  sailRiverBoat,
  haulRiverBoat,
  riverSurveyPath,
  riverSoundingCells,
  aboardRiverBoat,
} from './pressure.js'
import { dine } from './trail-meals.js'
import { placePrism, starlight } from './prism.js'
import { advanceCurrent } from './floor-tide.js'
import {
  layCausewayPlank,
  pickCausewayPlank,
  causewayPickupPath,
  causewaySpans,
  resetCausewayPlanks,
} from './causeway.js'
import { enterTide, sailArena } from './tide-battle.js'
import { enterKeelcrab } from './keelcrab-battle.js'
import { launchConvoy, rewindConvoy } from './convoy.js'
import { WRECK_BOSS_FLOOR } from './convoy-layout.js'
import { generateRecollectionFloor, recollectionFloorKind } from './recollection-layout.js'
import { enterChapterGuardian } from './chapter-guardian.js'
import { campaignFloor } from './campaign-floors.js'
import { interactRail, railControl } from './floor-rail.js'
import { interactPower, powerControl } from './floor-power.js'
import { collectSignalRecord, floorObjectiveComplete, interactRelay } from './floor-circuits.js'
import {
  EMPTY_EXPEDITION_SONAR,
  useExpeditionSonar,
  rechargeExpeditionSonar,
  echoObscured,
  refreshExpeditionReadings,
} from './expedition-sonar.js'
import { upgradeCost } from './camp-progression.js'
import {
  applyTitleEntry,
  applyTitleSkill,
  applyTitleTreasure,
  titleHealth,
  titleOfferBonus,
} from './title-effects.js'
import { hasFieldRadio, ownsProfession } from './milestones.js'
import { walkingNeighbors } from './mobility-skills.js'
import { enterEncounter, isEncounterFloor } from './encounter-roster.js'
import { occupied } from './dungeon-occupancy.js'
import { actBattle } from './battle-turns.js'
import { shareMirrorKnowledge } from './mirror-state.js'
import { professionResources, professionOfferCount } from './professions.js'
import { useProfessionSkill } from './profession-skills.js'
import {
  TREASURE_SUPPLIES,
  PURSE_SUPPLIES,
  EXIT_SUPPLIES,
  expeditionReward,
} from './expedition-rewards.js'
import {
  COMBAT_EQUIPMENT,
  damageExpedition,
  healExpedition,
  startingHealth,
  parseCombatEquipment,
} from './combat-build.js'
import { relicPool } from './relic-packs.js'
import { applyDiscoveryRelics, applyDamageRelics, applyTreasureRelics } from './relic-effects.js'
import { applyToolRelics, recordTravel } from './exploration-relics.js'
import { generateDungeon } from './dungeon-generator.js'
import { probeDungeon, scanDungeon, scoutExit } from './dungeon-discovery.js'
import { act } from './engine.js'
import { revealDungeon } from './dungeon-reveal.js'
import { releaseSkiffs } from './borrowed-lane.js'
import { chordExpedition } from './dungeon-chord.js'
import { adjacentSteps, shuffled } from './variant-board.js'
import { approachPath, walkingPath } from './dungeon-path.js'
import { expeditionConfig, expeditionFloors } from './variant-difficulty.js'
import type {
  Camp,
  Departure,
  Equipment,
  Expedition,
  ExpeditionAction,
  ExitIntent,
  Profession,
  Relic,
  Upgrade,
} from '../types/variants.js'

export { upgradeCost, UPGRADES } from './camp-progression.js'

export const EMPTY_CAMP: Camp = { supplies: 0, upgrades: [], completed: 0 }
export const EQUIPMENT: readonly Equipment[] = [
  'probe',
  'scanner',
  'guard',
  ...COMBAT_EQUIPMENT,
  'field-radio',
  'sonar',
  'pilot-bell',
]

/** Reserve two points for shields and heavy combat gear; other equipment costs one. */
export function equipmentCost(equipment: Equipment): number {
  return equipment === 'pilot-bell' ||
    equipment === 'guard' ||
    equipment === 'steel-blade' ||
    equipment === 'plated-vest' ||
    equipment === 'field-boots'
    ? 2
    : 1
}

/** Check departure choices against actual camp unlocks and the shared three-point budget. */
export function allowedDeparture(
  camp: Camp,
  profession: Profession,
  equipment: readonly Equipment[],
): boolean {
  return (
    ownsProfession(camp, profession) &&
    (equipment.length === 0 || camp.upgrades.includes('workshop')) &&
    new Set(equipment).size === equipment.length &&
    (!equipment.includes('sonar') || camp.upgrades.includes('sonar')) &&
    (!equipment.includes('field-radio') || hasFieldRadio(camp)) &&
    (!equipment.includes('pilot-bell') || !!camp.storyEquipment?.includes('pilot-bell')) &&
    equipment.every(
      (item) => !parseCombatEquipment(item) || camp.upgrades.includes(parseCombatEquipment(item)!),
    ) &&
    // Do not spend loadout points on protection already at the departure cap.
    (!equipment.includes('guard') || professionResources(profession).shields < 2) &&
    equipment.reduce((total, item) => total + equipmentCost(item), 0) <= 3
  )
}

/** Equipment licenses require the workshop; training and other unlocks remain independent. */
export function equipmentPurchaseLocked(camp: Camp, upgrade: Upgrade): boolean {
  return (
    (upgrade === 'sonar' || parseCombatEquipment(upgrade) !== null) &&
    !camp.upgrades.includes('workshop')
  )
}

/** Purchase an unowned camp facility without modifying the original camp. */
export function buyUpgrade(camp: Camp, upgrade: Upgrade): Camp {
  const cost = upgradeCost(upgrade)
  return equipmentPurchaseLocked(camp, upgrade) ||
    camp.upgrades.includes(upgrade) ||
    camp.supplies < cost
    ? camp
    : { ...camp, supplies: camp.supplies - cost, upgrades: [...camp.upgrades, upgrade] }
}

/** Build fresh terrain and reset floor-local discoveries without touching permanent resources. */
function createFloor(departure: Departure, floor: number): Expedition {
  const seed = (departure.seed + Math.imul(floor, 0x9e3779b9)) >>> 0
  const config = expeditionConfig(departure, floor)
  const layout = departure.campaign
    ? campaignFloor(departure.campaign, floor)
    : departure.recollection
      ? generateRecollectionFloor(
          recollectionFloorKind(departure.recollection, departure.seed, floor),
          seed,
          config,
        )
      : generateDungeon(seed, config.mines, config.width, config.height)
  const run: Expedition = {
    ...layout,
    encounter: null,
    sonar: { ...EMPTY_EXPEDITION_SONAR, charges: departure.equipment.includes('sonar') ? 2 : 0 },
    departure,
    floor,
    player: layout.entrance,
    travelled: [layout.entrance],
    priorTravel: 0,
    collected: [],
    relics: [],
    floorTriggers: [],
    runTriggers: [],
    titleProgress: { chests: 0, floorChest: false },
    skillUsed: false,
    offers: [],
    scannedRows: [],
    confirmedMines: [],
    triggeredMines: [],
    surveyedCells: [],
    probeReport: null,
    probes: 0,
    scans: 0,
    health: startingHealth(departure, floor),
    maxHealth: startingHealth(departure, floor),
    shields: 0,
    loot: 0,
    steps: 0,
    phase: 'exploring',
  }

  const prism = placePrism(run)
  const initial =
    run.circuits || run.power || run.rail || run.pressure
      ? { ...run, game: revealDungeon(run, run.entrance) }
      : run
  return prism ? { ...initial, prism } : initial
}

/** Start a run with bounded career tools and the selected equipment allocation. */
export function createExpedition(departure: Departure): Expedition {
  const run = createFloor(departure, 1)
  const resources = professionResources(departure.profession)

  const equipped: Expedition = {
    ...run,
    probes: Math.min(
      4,
      resources.probes +
        Number(departure.equipment.includes('probe')) +
        Number(departure.title === 'field-unscathed'),
    ),
    scans: Math.min(
      4,
      resources.scans +
        Number(departure.equipment.includes('scanner')) +
        Number(departure.equipment.includes('pilot-bell')) +
        Number(departure.title === 'depth-pioneer'),
    ),
    shields: Math.min(
      2,
      resources.shields +
        Number(departure.equipment.includes('guard')) +
        Number(departure.equipment.includes('pilot-bell')),
    ),
  }
  return departure.campaign === 'white-sail-v1'
    ? applyTitleEntry(enterTide(equipped, sailArena()))
    : equipped
}

/** Find every revealed safe cell connected to the player by orthogonal steps. */
export function reachableCells(run: Expedition): Set<number> {
  const found = new Set<number>([run.player])
  const queue = [run.player]

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor]
    if (index === undefined) continue

    for (const other of walkingNeighbors(run, index)) {
      const cell = run.game.cells[other]
      if (
        !found.has(other) &&
        !occupied(run, other) &&
        cell &&
        !cell.mine &&
        cell.visibility === 'revealed'
      ) {
        found.add(other)
        queue.push(other)
      }
    }
  }

  return found
}

/** Expose reachable ground frontiers or water within the current berth's sounding area. */
export function frontierCells(run: Expedition): Set<number> {
  const frontier = new Set<number>()
  if (run.pressure) {
    for (const index of riverSoundingCells(run))
      if (run.game.cells[index]?.visibility === 'hidden') frontier.add(index)
  }

  for (const index of reachableCells(run)) {
    for (const other of adjacentSteps(run.game, index)) {
      if (
        !occupied(run, other) &&
        run.game.cells[other]?.visibility === 'hidden' &&
        (!run.pressure?.water.includes(other) || riverSurveyPath(run, other))
      )
        frontier.add(other)
    }
  }

  return frontier
}

/** Award treasures physically visited along this walk; revealing one does not collect it. */
function collectTreasures(run: Expedition, path: readonly number[]): Expedition {
  // Append new chests in walking order so first-chest effects follow the actual route.
  const collected = [
    ...new Set([...run.collected, ...path.filter((index) => run.treasures.includes(index))]),
  ]
  const fresh = collected.filter((index) => !run.collected.includes(index)).length

  return applyTitleTreasure(
    run,
    applyTreasureRelics(
      run,
      recordTravel(
        {
          ...collectSignalRecord(run, path),
          collected,
          loot:
            run.loot + fresh * (run.relics.includes('purse') ? PURSE_SUPPLIES : TREASURE_SUPPLIES),
        },
        path,
      ),
    ),
  )
}

/** Offer distinct unowned relics within the career's limit, deterministically for this floor. */
function relicOffers(run: Expedition): Relic[] {
  const pool = relicPool(run.departure)

  return shuffled(
    pool.filter((relic) => !run.relics.includes(relic)),
    run.departure.seed ^ run.floor,
  ).slice(0, Math.min(5, professionOfferCount(run.departure) + titleOfferBonus(run)))
}

/** Approach a frontier and resolve damage without changing the mine layout or safe route. */
function revealFrontier(run: Expedition, index: number): Expedition {
  if (!frontierCells(run).has(index)) return run

  const path = approachPath(run, index)
  if (!path) return run

  const cell = run.game.cells[index]
  if (!cell) return run

  const approached = collectTreasures({ ...run, player: path.at(-1) ?? run.player }, path)

  if (cell.mine) {
    const vitality = damageExpedition(approached, 5)
    const reacted = applyDamageRelics(approached, { ...approached, ...vitality }, index)
    const survived = reacted.health > 0

    // Survival confirms the hazard, never erases it or moves the player onto it.

    return {
      ...reacted,
      triggeredMines: [...new Set([...reacted.triggeredMines, index])],
      game: survived
        ? reacted.game.cells[index]?.visibility === 'flagged'
          ? reacted.game
          : act(reacted.game, { type: 'flag', index })
        : revealDungeon(reacted, index),
      confirmedMines: survived
        ? [...new Set([...reacted.confirmedMines, index])]
        : reacted.confirmedMines,
      phase: survived ? 'exploring' : 'lost',
      steps: run.steps + 1,
    }
  }

  // A chest reached on the approach may have surveyed clues; preserve those discoveries.

  const game = revealDungeon(approached, index)

  return collectTreasures(
    {
      ...approached,
      game,
      player: run.pressure?.water.includes(index) ? approached.player : index,
      phase: game.phase === 'lost' ? 'lost' : 'exploring',
      steps: run.steps + 1,
    },
    run.pressure?.water.includes(index) ? [] : [index],
  )
}

/** Walk through known floor cells; the action orchestrator owns explicit stair entry. */
function movePlayer(run: Expedition, index: number): Expedition {
  const path = walkingPath(run, index)
  if (!path || (path.length === 1 && index !== run.exit)) return run

  return collectTreasures({ ...run, player: index, steps: run.steps + 1 }, path)
}

/** Commit an exit reward only for a living explorer that actually reached the stairs. */
function finishAtExit(run: Expedition): Expedition {
  if (run.phase !== 'exploring' || run.player !== run.exit) return run

  if (!floorObjectiveComplete(run)) return run

  if (!run.encounter && isEncounterFloor(run)) return applyTitleEntry(enterEncounter(run))

  return completeFloor(run)
}

/** Grant one ordinary exit payment after an unguarded exit or a defeated guardian. */
function completeFloor(run: Expedition): Expedition {
  return {
    ...run,
    // Leaving exploration makes this recovery a one-time reward, including the final exit.
    health: healExpedition(run, 1).health,
    loot: run.loot + EXIT_SUPPLIES,
    phase: run.floor === expeditionFloors(run.departure) ? 'won' : 'reward',
    offers: run.convoy ? [] : relicOffers(run),
  }
}

/** Carry the build between floors while resetting local clues, treasures and route geometry. */
function takeRelic(run: Expedition, relic: Relic): Expedition {
  if (run.phase !== 'reward' || !run.offers.includes(relic)) return run

  return advanceFloor(run, relic)
}

/** Continue an exhausted catalog without granting a duplicate relic or getting stuck. */
function advanceFloor(run: Expedition, relic?: Relic): Expedition {
  const relics = relic ? [...run.relics, relic] : run.relics
  const next = createFloor(run.departure, run.floor + 1)
  const growth = titleHealth(run.departure, next.floor) - titleHealth(run.departure, run.floor)
  let result: Expedition = {
    ...next,
    ...(run.signalRecord ? { signalRecord: true } : {}),
    relics,
    sonar: { ...run.sonar, loan: 0, loanProgress: 0, readings: [] },
    runTriggers: run.runTriggers,
    titleProgress: { ...run.titleProgress, floorChest: false },
    health: run.health + growth,
    maxHealth: run.maxHealth + growth,
    loot: run.loot,
    steps: run.steps,
    probes: Math.min(4, run.probes + Number(relics.includes('lantern'))),
    scans: Math.min(4, run.scans + Number(relics.includes('lens'))),
    shields: Math.min(2, run.shields + Number(relic === 'aegis')),
  }

  if (relics.includes('compass')) result = scoutExit(result)

  const entered =
    result.departure.campaign === 'wreck-harbor-v3' && result.floor === WRECK_BOSS_FLOOR
      ? enterKeelcrab(result)
      : enterChapterGuardian(result)

  return entered === result ? result : applyTitleEntry(entered)
}

/** Pure expedition transition, including explicit extraction and inter-floor reward selection. */
function transitionExpedition(run: Expedition, action: ExpeditionAction): Expedition {
  if (run.phase === 'lost' || run.phase === 'won' || run.phase === 'retreated') return run

  if (run.convoy && run.phase === 'exploring') {
    if (action.type === 'retreat') return { ...run, phase: 'retreated' }
    if (action.type === 'convoy-undo' || action.type === 'convoy-reset')
      return rewindConvoy(run, action.type === 'convoy-reset')
    if (action.type !== 'convoy') return run
    const next = launchConvoy(run, action.orders)
    return next !== run && next.convoy!.boats.every((boat) => boat.arrived)
      ? completeFloor(next)
      : next
  }

  if (action.type === 'sail') {
    const sailed = sailRiverBoat(run, action.index)
    return sailed === run ? run : finishAtExit(collectTreasures(sailed, sailed.pressure!.voyage))
  }
  if (action.type === 'haul') {
    const returned = haulRiverBoat(run)
    return returned === run ? run : collectTreasures(returned, returned.pressure!.voyage)
  }

  if (action.type === 'retreat') return { ...run, phase: 'retreated' }

  if (action.type === 'descend')
    return run.phase === 'reward' && run.offers.length === 0 ? advanceFloor(run) : run

  if (action.type === 'relic') return takeRelic(run, action.relic)

  if (run.phase !== 'exploring') return run

  if (action.type === 'bridge-reset') return resetCausewayPlanks(run)

  if (action.type === 'bridge') {
    const path = causewaySpans(run).find(
      (span) => span.from === action.from && span.to === action.to,
    )?.approach
    return path ? layCausewayPlank(collectTreasures(run, path), action.from, action.to) : run
  }
  if (action.type === 'bridge-pick') {
    const path = causewayPickupPath(run, action.board)
    return path ? pickCausewayPlank(collectTreasures(run, path), action.board) : run
  }

  if (action.type === 'interact' && run.prism?.mirrors.includes(action.index)) {
    const p = run.prism,
      path = walkingPath(run, action.index)
    if (!path || run.aligned) return run
    return collectTreasures(
      {
        ...run,
        player: action.index,
        steps: run.steps + 1,
        mirrorMask: (run.mirrorMask ?? p.initial) ^ (1 << p.mirrors.indexOf(action.index)),
      },
      path,
    )
  }
  if (action.type === 'interact')
    return railControl(run, action.index)
      ? interactRail(run, action.index)
      : powerControl(run, action.index)
        ? interactPower(run, action.index)
        : interactRelay(run, action.index)

  switch (action.type) {
    case 'skill': {
      const used = useProfessionSkill(run, action.index)
      // A movement skill cannot leave the passenger on water without its hull.
      if (
        run.pressure &&
        used.player !== run.player &&
        (aboardRiverBoat(run) || run.pressure.water.includes(used.player))
      )
        return run

      return used.player !== run.player ? collectTreasures(used, [used.player]) : used
    }
    case 'reveal':
      return revealFrontier(run, action.index)
    case 'move':
      return movePlayer(run, action.index)
    case 'mark-safe':
    case 'flag': {
      if (
        occupied(run, action.index) ||
        run.confirmedMines.includes(action.index) ||
        run.surveyedCells.includes(action.index)
      )
        return run

      const game = act(run.game, { type: action.type, index: action.index })

      return game === run.game ? run : { ...run, game, steps: run.steps + 1 }
    }
    case 'sonar':
      return useExpeditionSonar(run, action.index)
    case 'sweep':
      return scanDungeon(run, action.row)
    case 'probe':
      return probeDungeon(run, action.index)
    default:
      return run
  }
}

/** Apply the accepted intent, then process each newly earned discovery reaction once. */
export function actExpedition(run: Expedition, action: ExpeditionAction): Expedition {
  return resolveExpedition(run, action)
}

/** Optional playback observer. Each successful quick-open uses the board as it stood at that step. */
export function resolveExpedition(
  run: Expedition,
  action: ExpeditionAction,
  onReveal?: (before: Expedition, index: number, after: Expedition) => void,
): Expedition {
  if (action.type === 'meal') return dine(run, action.dish)
  if (action.type === 'chord' && echoObscured(run, action.index)) return run

  const next =
    action.type === 'chord'
      ? chordExpedition(run, action.index, (before, reveal) => {
          // Quick-open cannot enter the stairs implicitly.
          const after = applyExpedition(before, reveal, 'stay')
          if (after !== before && reveal.type === 'reveal') onReveal?.(before, reveal.index, after)
          return after
        })
      : applyExpedition(run, action, 'enter')

  return rechargeExpeditionSonar(run, refreshExpeditionReadings(run, next), action)
}

/** Share post-action reactions between direct actions and each quick-open reveal. */
function applyExpedition(
  run: Expedition,
  action: ExpeditionAction,
  exitIntent: ExitIntent,
): Expedition {
  let next =
    run.phase === 'boss'
      ? actBattle(run, action, transitionExpedition)
      : transitionExpedition(run, action)

  if (next !== run && next.causeway?.lane) next = releaseSkiffs(next)
  if (
    exitIntent === 'enter' &&
    run.phase === 'exploring' &&
    next !== run &&
    (action.type === 'move' || action.type === 'reveal') &&
    action.index === run.exit
  ) {
    // Credit the old room before a boss entry replaces its cells and starts a separate loan.
    // The outer recharge rejects room changes, so this excavation cannot be counted twice.
    if (
      !next.encounter &&
      next.phase === 'exploring' &&
      next.player === next.exit &&
      isEncounterFloor(next)
    )
      next = rechargeExpeditionSonar(run, next, action)
    next = finishAtExit(next)
  }

  if (
    next !== run &&
    next.phase === 'exploring' &&
    next.prism &&
    !next.aligned &&
    starlight(next, next.prism).solved
  )
    next = {
      ...next,
      aligned: true,
      health: healExpedition(next, 1).health,
      probes: Math.min(4, next.probes + 1),
      shields: Math.min(2, next.shields + 1),
    }
  next = advanceCurrent(run, next)

  // Combat completion is the only way to collect the guarded floor's ordinary exit reward.

  if (next.phase === 'boss' && next.encounter?.health === 0) {
    next = completeFloor({
      ...next,
      health: next.maxHealth,
      shields: Math.min(2, next.shields + 1),
    })
  }

  return applyTitleSkill(
    run,
    shareMirrorKnowledge(applyDiscoveryRelics(run, applyToolRelics(run, next, action), action)),
    action,
  )
}

/** Settle secured loot: success/extraction retain everything, defeat retains a bounded fraction. */
export function expeditionEarnings(run: Expedition): number {
  return expeditionReward(run).total
}
