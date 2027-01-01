import { riverControls } from './pressure-view.js'
import { causewayControls, causewayObjective } from './causeway-view.js'
import { convoyControls, convoyObjective } from './convoy-view.js'
import { floorObjectiveComplete } from '../game/floor-circuits.js'
import { recollectionFloorCopy } from './recollection-copy.js'
import { signalCopy } from './signal-copy.js'
import { railObjective } from './rail-view.js'
import { powerObjective } from './power-view.js'
import { matrixBoardFrame } from './matrix-board.js'
import { boardZoomTemplate } from './board-zoom.js'
import { mineCounterTemplate } from './mine-counter.js'
import { sharedStyles } from './shared-styles.js'
import { gameplayStyles } from './gameplay-styles.js'
import { expeditionReadings } from './echo-board.js'
import { expeditionSonarCharges } from '../game/expedition-sonar.js'
import { message } from '../i18n.js'
import { activeTitleTemplate } from './title-template.js'
import type { BoardInputMode } from '../types/ui.js'
import { boardControlsTemplate } from './board-controls.js'
import { reachableCells } from '../game/expedition.js'
import { professionSkillTemplate } from './profession-skill-template.js'
import { VARIANT_TIERS, expeditionFloors } from '../game/variant-difficulty.js'
import type { VariantDifficulty } from '../types/variant-difficulty.js'
import { stats } from '../game/engine.js'
import { translations } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { Expedition, Twin, VariantRecord } from '../types/variants.js'
import type { VariantDescription } from '../types/variant-ui.js'
import { difficultyCopy, relicCopy, variantCopy } from './variant-copy.js'
import { spriteImage, coinImage } from './dungeon-sprites.js'
import type { DungeonSprite, DungeonTool } from '../types/dungeon-ui.js'
import { relicSprite } from './relic-presentation.js'
import { expeditionReward, expeditionRewardPercent } from '../game/expedition-rewards.js'
import { vitalityTemplate } from './vitality-template.js'
import { escapeHtml } from './presentation.js'
import { tacticalTemplate, tacticalControlsTemplate } from './tactical-template.js'
import { tacticalCopy } from './tactical-copy.js'
import { icon } from '../icons.js'
import { mirrorBoardLabel } from './mirror-board.js'
import { tidePlaybar } from './tide-board.js'
import { magneticPlaybar } from './magnetic-board.js'

/** Render one accessible choice card; its ID is a finite catalog value. */
export function choice(
  control: string,
  description: VariantDescription,
  selected: boolean,
  disabled = false,
  sprite: DungeonSprite | null = null,
): string {
  return `<button class="choice-card ${sharedStyles['choice-card']}" data-control="${control}" aria-pressed="${selected}" ${disabled ? 'disabled' : ''}>
    ${sprite ? spriteImage(sprite) : ''}<strong>${description.name}</strong><span>${description.note}</span></button>`
}

/** Render a compact statistic with a readable label. */
function metric(label: string, value: number | string): string {
  return `<div class="variant-metric"><span>${label}</span><strong>${value}</strong></div>`
}

/** Render recent local results, preserving the separate ruleset's units. */
function recordList(
  language: Language,
  records: readonly VariantRecord[],
  expedition: boolean,
): string {
  const t = variantCopy(language)
  const common = translations[language]

  return `<section class="variant-records ${sharedStyles['variant-records']}">${
    records.length === 0
      ? `<p>${t.noRecords}</p>`
      : `<ol>${records
          .map(
            (
              record,
            ) => `<li><time>${escapeHtml(new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric' }).format(new Date(record.date)))}</time>
    <span>${record.outcome === 'won' ? common.won : record.outcome === 'retreated' ? t.retreated : common.lost}</span>
    <span>${record.steps} ${t.steps}${expedition ? ` · ${t.floor} ${record.depth} · +${record.earned} ${t.supplies}` : ''}</span></li>`,
          )
          .join('')}</ol>`
  }</section>`
}

/** Render the common board frame; BoardView owns the actual grid cells. */
export function boardFrame(side: 'a' | 'b', label: string, controls = ''): string {
  return `<section class="variant-board-panel" aria-label="${label}"><div class="board-frame-heading ${sharedStyles['board-frame-heading']}"><h2>${label}</h2>${controls}</div><div class="board-viewport"><div class="board" data-side="${side}" role="grid" aria-label="${label}"></div></div></section>`
}

/** Render expedition resources, inter-floor choices, and the active board placeholder. */
export function expeditionTemplate(
  language: Language,
  run: Expedition,
  earned: number,
  inputMode: BoardInputMode,
): string {
  const t = variantCopy(language)
  const common = translations[language]
  const terminal = run.phase === 'lost' || run.phase === 'won' || run.phase === 'retreated'
  const rate = expeditionRewardPercent(run.departure) / 100
  const exitReady = reachableCells(run).has(run.exit) && floorObjectiveComplete(run)
  const status =
    run.phase === 'won'
      ? run.departure.campaign === 'white-sail-v1'
        ? message(language, 'sail.title')
        : run.departure.campaign === 'waterwheel-v1'
          ? message(language, 'wheel.title')
          : t.won
      : run.phase === 'lost'
        ? t.lost
        : run.phase === 'retreated'
          ? run.departure.campaign
            ? message(language, 'campaign.abandoned')
            : t.retreated
          : run.phase === 'reward'
            ? t.reward
            : run.phase === 'boss'
              ? tacticalCopy(language, run.encounter?.kind).name
              : exitReady
                ? t.exitReady
                : t.exploring
  const relics = run.relics
    .map((relic) => {
      const description = relicCopy(language, relic)
      let used = ''

      if (run.runTriggers.includes(relic)) used = t.relicUsedRun
      else if (run.floorTriggers.includes(relic)) used = t.relicUsedFloor
      else if (run.encounter?.turnTriggers.includes(relic)) used = t.relicUsedTurn

      const badge = used
        ? `<small class="relic-trigger ${gameplayStyles['relic-trigger']}">${used}</small>`
        : ''

      return `<li>${spriteImage(relicSprite(relic))}<strong>${description.name}</strong><span>${description.note}</span>${badge}</li>`
    })
    .join('')

  return `
    ${run.phase === 'boss' || ((run.pressure || run.convoy || run.causeway) && run.phase === 'exploring') ? '' : `<p class="variant-status ${sharedStyles['variant-status']}" role="status" tabindex="-1">${status}</p>`}
    ${terminal ? `<button class="primary-button ${sharedStyles['primary-button']}" data-control="result">${t.viewResult} · +${earned}</button>` : ''}
    ${run.phase === 'reward' ? `<button class="primary-button ${sharedStyles['primary-button']}" data-control="rewards">${run.offers.length ? t.chooseRelic : t.nextFloor}</button><button class="secondary-button ${sharedStyles['secondary-button']} retreat-button ${gameplayStyles['retreat-button']}" data-control="retreat"><span aria-hidden="true">↶</span>${run.departure.campaign ? message(language, 'campaign.abandon') : t.retreat}</button>` : ''}
    ${run.causeway ? causewayObjective(language, run) : run.convoy ? convoyObjective(language, run) : run.rail ? railObjective(language, run) : run.power || run.pressure ? powerObjective(language, run) : run.circuits ? signalObjective(language, run) : run.departure.campaign && !run.encounter ? `<p class="variant-note">${message(language, 'campaign.objective', { count: run.collected.length, total: run.treasures.length })}</p>` : ''}<div class="board-play-area"><div class="expedition-layout">${run.encounter?.kind === 'tide' ? `<div class="tide-stage">${tidePlaybar(language, run)}${boardFrame('a', `${t.floor} ${run.floor}`, boardZoomTemplate(t.zoom))}</div>` : run.encounter?.kind === 'matrix' ? matrixBoardFrame(language, { ...run, encounter: run.encounter }) : run.encounter?.kind === 'mirror' ? `<div class="mirror-boards"><div class="mirror-active" data-realm="${run.encounter.active}">${boardFrame('a', mirrorBoardLabel(language, run, true), boardZoomTemplate(t.zoom))}</div><div class="mirror-comparison">${boardFrame('b', mirrorBoardLabel(language, run, false))}</div></div>` : run.encounter?.kind === 'clock' ? `<div class="clock-stage">${boardFrame('a', `${t.floor} ${run.floor}`, boardZoomTemplate(t.zoom))}</div>` : run.encounter?.kind === 'magnetic' ? `<div class="magnetic-stage">${magneticPlaybar(language, run)}${boardFrame('a', `${t.floor} ${run.floor}`, boardZoomTemplate(t.zoom))}</div>` : boardFrame('a', `${t.floor} ${run.floor}`, boardZoomTemplate(t.zoom))}<aside class="run-sidebar ${gameplayStyles['run-sidebar']}"><section class="run-overview ${gameplayStyles['run-overview']}">${activeTitleTemplate(language, run.departure.title)}<p class="variant-note ${sharedStyles['variant-note']}">${run.departure.campaign ? '' : `${t.difficulty} · ${difficultyCopy(language, run.departure.difficulty)} · `}${run.game.config.width} × ${run.game.config.height}</p><div class="variant-metrics ${sharedStyles['variant-metrics']}">${metric(t.floor, `${run.floor} / ${expeditionFloors(run.departure)}`)}${metric(t.loot, run.loot)}${metric(t.steps, run.steps)}</div>
    <p class="variant-note ${sharedStyles['variant-note']} reward-rate">${t.rewardRate} ×${rate}</p>
    ${vitalityTemplate(language, run)}</section>${tacticalTemplate(language, run)}${expeditionReadings(language, run)}
      ${
        run.phase === 'exploring' || run.phase === 'boss'
          ? `<div class="variant-toolbar ${sharedStyles['variant-toolbar']}"><div class="action-dock ${gameplayStyles['action-dock']} expedition-dock" aria-label="${t.equipment}">
      <p class="dock-target-hint ${gameplayStyles['dock-target-hint']} tool-hint" role="status"></p>
      ${run.pressure ? riverControls(language, run) : ''}
      ${run.causeway ? causewayControls(language, run) : ''}
      ${run.convoy ? convoyControls(language, run) : ''}
      ${run.phase === 'boss' ? tacticalControlsTemplate(language, run) : ''}
      ${
        run.convoy
          ? ''
          : `${run.departure.equipment.includes('sonar') || run.encounter?.kind === 'echo' ? toolButton('sonar', message(language, 'sonar-equipment.name'), expeditionSonarCharges(run)) : ''}${toolButton('probe', t.probes, run.probes)}${toolButton('scan', t.scans, run.scans)}
      ${run.encounter?.kind === 'keelcrab' ? '' : professionSkillTemplate(language, run)}${boardControlsTemplate(language, inputMode, 'data-control')}`
      }</div>
      ${run.probeReport ? `<p class="probe-result" role="status">${message(language, 'variant-copy.probe-found-count-mines', { count: run.probeReport.mines })}</p>` : ''}
      <button class="secondary-button ${sharedStyles['secondary-button']} retreat-button ${gameplayStyles['retreat-button']}" data-control="retreat"><span aria-hidden="true">↶</span>${run.departure.campaign ? message(language, 'campaign.abandon') : t.retreat}</button></div>`
          : ''
      }
      <details class="relic-menu ${gameplayStyles['relic-menu']} tw:my-3 tw:mx-0 tw:overflow-hidden tw:rounded-2xl tw:border tw:border-solid tw:border-[#d7dfd2] tw:bg-[#fffef9]" data-relic-menu><summary class="tw:flex tw:min-h-[58px] tw:cursor-pointer tw:list-none tw:items-center tw:justify-between tw:gap-3.5 tw:px-4 tw:py-3 tw:hover:bg-accent-soft tw:focus-visible:bg-accent-soft"><span class="tw:flex tw:items-center tw:gap-[9px] tw:text-[13px] tw:font-semibold">${spriteImage('treasure')}${t.relics}</span><strong>${run.relics.length}</strong></summary>${relics ? `<ul class="relic-list ${gameplayStyles['relic-list']}">${relics}</ul>` : `<p class="variant-note ${sharedStyles['variant-note']}">${t.noRelics}</p>`}</details>

      <ul class="scan-results ${sharedStyles['scan-results']}">${run.scannedRows.map((row) => `<li>${common.row} ${row + 1}: <strong>${run.game.cells.slice(row * run.game.config.width, (row + 1) * run.game.config.width).filter((cell) => cell.mine).length}</strong> ${t.rowMines}</li>`).join('')}</ul>
    </aside></div></div>`
}

/** Present existing offers in a modal without changing reward or advancement rules. */
export function relicRewardTemplate(language: Language, run: Expedition): string {
  const t = variantCopy(language)
  const choices = run.offers
    .map((relic) =>
      choice(`relic:${relic}`, relicCopy(language, relic), false, false, relicSprite(relic)),
    )
    .join('')

  return `<button class="dialog-close ${sharedStyles['dialog-close']} icon-button ${sharedStyles['icon-button']}" data-control="cancel" aria-label="${translations[language].close}">${icon('close')}</button>
    <p class="eyebrow ${sharedStyles['eyebrow']}">${t.floor} ${run.floor} / ${expeditionFloors(run.departure)}</p>
    <h2 id="expedition-dialog-title" tabindex="-1" autofocus>${t.floorCleared}</h2>
    <p class="dialog-intro ${sharedStyles['dialog-intro']}">${run.offers.length ? t.reward : t.nextFloor}</p>
    ${choices ? `<div class="choice-grid ${sharedStyles['choice-grid']}">${choices}</div>` : `<button class="primary-button ${sharedStyles['primary-button']}" data-control="descend">${t.nextFloor}</button>`}`
}

/** Display an already committed settlement; opening or closing this view never grants supplies. */
export function expeditionResultTemplate(language: Language, run: Expedition): string {
  const t = variantCopy(language)
  const reward = expeditionReward(run)
  const title =
    run.phase === 'won'
      ? run.departure.campaign === 'white-sail-v1'
        ? message(language, 'sail.title')
        : run.departure.campaign === 'waterwheel-v1'
          ? message(language, 'wheel.title')
          : t.won
      : run.phase === 'lost'
        ? t.lost
        : run.departure.campaign
          ? message(language, 'campaign.abandoned')
          : t.retreated
  const number = new Intl.NumberFormat(language)

  return `<button class="dialog-close ${sharedStyles['dialog-close']} icon-button ${sharedStyles['icon-button']}" data-control="cancel" aria-label="${translations[language].close}">${icon('close')}</button>
    <p class="eyebrow ${sharedStyles['eyebrow']}">${t.floor} ${run.floor} / ${expeditionFloors(run.departure)}</p>
    <h2 id="expedition-dialog-title" tabindex="-1" autofocus>${title}</h2>
    <div class="settlement-total ${gameplayStyles['settlement-total']}">${coinImage()}<span>${t.earned}</span><strong>+${number.format(reward.total)}</strong></div>
    ${run.departure.campaign === 'waterwheel-v1' && run.phase === 'won' ? `<section class="wreck-unlock">${spriteImage('tidekeeper')}<strong>${message(language, 'wheel.next')}</strong></section>` : ''}
    ${run.departure.campaign === 'white-sail-v1' && run.phase === 'won' ? `<section class="wreck-unlock">${spriteImage('river-dock')}<strong>${message(language, 'sail.next')}</strong></section>` : ''}
    ${run.departure.campaign === 'broken-causeway-v1' && run.phase === 'won' ? `<section class="wreck-unlock">${spriteImage('river-dock')}<strong>${message(language, 'causeway.reward')}</strong></section>` : ''}
    ${run.departure.campaign === 'wreck-harbor-v3' && run.phase === 'won' ? `<section class="wreck-unlock">${spriteImage('keelcrab')}<strong>${message(language, 'convoy.reward')}</strong></section><section class="wreck-unlock">${spriteImage('pilot-bell')}<div><strong>${message(language, 'pilot-bell.reward')}</strong><p>${message(language, 'pilot-bell.note')}</p><small>${message(language, 'pilot-bell.workshop')}</small></div></section>` : ''}
    <p class="dialog-intro ${sharedStyles['dialog-intro']} reward-breakdown">${t.rewardBase} ${number.format(reward.base)} + ${t.rewardBonus} ${number.format(reward.bonus)} = ${number.format(reward.total)}</p>
    <button class="primary-button ${sharedStyles['primary-button']}" data-control="camp">${run.departure.campaign ? message(language, 'campaign.exit') : t.camp}</button>`
}

/** Present both boards at once, with responsive stacking on narrow screens. */
export function twinTemplate(language: Language, state: Twin, inputMode: BoardInputMode): string {
  const t = variantCopy(language)
  const common = translations[language]
  const status =
    state.phase === 'ready'
      ? t.ready
      : state.phase === 'won'
        ? common.won
        : state.phase === 'lost'
          ? common.lost
          : common.playing

  return `${difficultyTemplate(language, state.difficulty, false)}<div class="variant-metrics ${sharedStyles['variant-metrics']}">${metric(t.steps, state.moves)}${metric('A · ' + common.progress, `${stats(state.a).revealed} / ${state.a.cells.length - state.a.config.mines}`)}${metric('B · ' + common.progress, `${stats(state.b).revealed} / ${state.a.cells.length - state.a.config.mines}`)}</div>
    <p class="variant-status ${sharedStyles['variant-status']}" role="status" tabindex="-1">${status}</p>
    <button class="free-reset" data-control="restart" aria-label="${common.restart}" title="${common.restart}">${icon('reset')}<span>${common.restart}</span></button>
    ${state.a.phase === 'won' || state.b.phase === 'won' ? `<p class="variant-note ${sharedStyles['variant-note']}">${t.safePartner}</p>` : ''}
    <div class="board-play-area"><div class="action-dock ${gameplayStyles['action-dock']} compact-dock ${gameplayStyles['compact-dock']}">${boardControlsTemplate(language, inputMode, 'data-control')}</div><div class="twin-layout">${boardFrame('a', 'A', `<div class="tw:flex tw:items-center tw:gap-3">${mineCounterTemplate(language, state.a, 'a')}${boardZoomTemplate(t.zoom)}</div>`)}${boardFrame('b', 'B', mineCounterTemplate(language, state.b, 'b'))}</div></div>`
}

/** Render a square, explicitly targeted inventory button with a persistent charge badge. */
function toolButton(tool: DungeonTool, label: string, count: number): string {
  return `<button class="inventory-tool ${sharedStyles['inventory-tool']} dock-slot" data-control="${tool}" data-tool="${tool}" aria-label="${label}: ${count}" title="${label}" aria-pressed="false" ${count === 0 ? 'disabled' : ''}>${spriteImage(tool === 'scan' ? 'scanner' : tool === 'anchor' ? 'tide-anchor' : tool)}<span class="tool-count ${sharedStyles['tool-count']}">${count}</span><span class="tool-label ${sharedStyles['tool-label']}">${label}</span></button>`
}

/** Keep results in distinct tier sections so unlike board sizes are never presented as peers. */
export function variantRecords(
  language: Language,
  records: readonly VariantRecord[],
  expedition: boolean,
): string {
  if (records.length === 0) return recordList(language, records, expedition)

  const difficulties: readonly (VariantDifficulty | undefined)[] = [
    ...VARIANT_TIERS.map((tier) => tier.id),
    undefined,
  ]

  return difficulties
    .map((difficulty) => {
      const matching = records.filter((record) => record.difficulty === difficulty)
      return matching.length
        ? `<h3>${difficultyCopy(language, difficulty)}</h3>${recordList(language, matching, expedition)}`
        : ''
    })
    .join('')
}

/** Expose dimensions before departure with wrapping buttons instead of a browser select. */
export function difficultyTemplate(
  language: Language,
  selected: VariantDifficulty | undefined,
  expedition: boolean,
): string {
  const t = variantCopy(language)

  return `<fieldset class="variant-difficulty ${sharedStyles['variant-difficulty']}"><legend>${t.difficulty}${selected ? '' : ` · ${t.legacyDifficulty}`}</legend><div>${VARIANT_TIERS.map(
    (tier) => {
      const size = expedition ? tier.size : tier.twin.width
      return `<button data-control="difficulty:${tier.id}" aria-pressed="${selected === tier.id}"><strong>${difficultyCopy(language, tier.id)}</strong><span>${size} × ${size}${expedition ? ` · ${tier.floors} ${t.floor}` : ''}</span></button>`
    },
  ).join('')}</div></fieldset>`
}

/** Keep the active objective short and place the rule beside its interactive relay icons. */
function signalObjective(language: Language, run: Expedition): string {
  const t = signalCopy(language)
  const active = run.circuits?.relays.some((relay) => relay.active && !relay.optional)
  const recollection = run.departure.recollection ? recollectionFloorCopy(language, 'relay') : null
  const record = run.circuits?.record

  return `<section class="signal-objective" aria-live="polite"><strong>${recollection?.name ?? t.floors[run.floor - 1]}</strong><p>${active ? (recollection?.note ?? t.solve) : t.complete}</p>${recollection ? `<span>${message(language, 'recollection.relays-progress', { count: run.circuits!.relays.filter((relay) => !relay.active).length, total: run.circuits!.relays.length })}</span>` : ''}${record !== undefined && record !== null ? `<span>${t.record} · ${run.circuits?.recordTaken ? '✓' : t.optional}</span>` : ''}</section>`
}
