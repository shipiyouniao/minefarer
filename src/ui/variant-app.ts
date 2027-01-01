import { riverFinale } from '../game/white-sail.js'
import { riverLines } from './river-finale.js'
import { frameRoom } from './room-hud.js'
import type { Score } from '../platform/score.js'
import { mealButton } from './provisions.js'
import { guardianWindow, TurnWindow } from '../game/guardian-tempo.js'
import { AdventureField } from './adventure-field.js'
import { dungeonField } from './dungeon-field.js'
import type { Expedition } from '../types/variants.js'
import { followTile } from './board-viewport.js'
import { EncounterStage } from './encounter-stage.js'
import { riverCellAction } from '../game/pressure.js'
import {
  causewaySpans,
  causewayPickupPath,
  causewayWater,
  heldCausewayPlank,
} from '../game/causeway.js'
import { pendingCausewayScene } from '../game/causeway-story.js'
import {
  causewayGuide,
  causewayLines,
  renderCausewayPlan,
  mountCausewayLesson,
} from './causeway-view.js'
import type { CausewaySpan } from '../types/causeway.js'
import { convoyGuide, mountConvoy, mountConvoyLesson, animateConvoy } from './convoy-view.js'
import { keelcrabGuide, animateKeelcrab } from './keelcrab-view.js'
import { pendingWreckScene } from '../game/wreck-story.js'
import { wreckLines } from './wreck-copy.js'
import {
  pressureGuide,
  animatePressure,
  mountRiverLesson,
  renderRiverPlan,
  riverRejectionHint,
} from './pressure-view.js'
import { pendingPressureScene } from '../game/pressure-story.js'
import { pressureLines } from './pressure-copy.js'
import { pendingFerryScene } from '../game/ferry-story.js'
import { ferryLines } from './ferry-copy.js'
import { pendingSignalScene } from '../game/signal-story.js'
import { SignalPerformance } from './signal-performance.js'
import { signalCopy, signalLines } from './signal-copy.js'
import { railControl, interactRail } from '../game/floor-rail.js'
import { animateRailChange } from './rail-view.js'
import { railGuide } from './rail-guide.js'
import { pendingRailScene } from '../game/rail-story.js'
import { railLines } from './rail-copy.js'
import { powerControl, powerReadiness } from '../game/floor-power.js'
import { animatePowerChange } from './power-view.js'
import { campaignName } from './campaign-copy.js'
import { pendingFinaleScene } from '../game/chapter-finale.js'
import { finaleLines } from './finale-copy.js'
import { pendingWaterwayScene } from '../game/waterway-story.js'
import { waterwayLines } from './waterway-copy.js'
import { powerHint, observatoryLines } from './observatory-copy.js'
import { pendingObservatoryScene } from '../game/observatory-story.js'
import { relayReady } from '../game/floor-circuits.js'
import { animateCircuitChange } from './floor-circuit-view.js'
import { professionSkillCopy, professionSkillStatus } from './profession-skill-copy.js'
import { professionSkillAvailability } from '../game/profession-skills.js'
import { routeHref } from './navigation.js'
import { ExpeditionSession } from '../application/expedition-session.js'
import { TwinSession } from '../application/twin-session.js'
import { cueForVitality } from '../audio/cues.js'
import { approachPath } from '../game/dungeon-path.js'
import { expeditionEarnings } from '../game/expedition.js'
import { tacticalCellAction, tacticalPlan } from '../game/tactical-planning.js'
import { message, translations } from '../i18n.js'
import { VariantRepository } from '../persistence/variant-repository.js'
import type { InteractionCue, SoundEffects } from '../types/audio.js'
import type { DungeonTool } from '../types/dungeon-ui.js'
import type { Language } from '../types/localization.js'
import type { GameRepository } from '../types/storage.js'
import type { BoardInputMode, NavigationKey } from '../types/ui.js'
import type { VariantDifficulty } from '../types/variant-difficulty.js'
import type { VariantCommand, VariantInputActions } from '../types/variant-ui.js'
import type { BoardSide, ExpeditionAction } from '../types/variants.js'
import { battleGuide } from './battle-guide.js'
import { mountAnchoredLesson } from './anchored-lesson.js'
import { mountBattleLesson } from './battle-lesson.js'
import { powerGuide } from './power-guide.js'
import { secondaryBoardAction } from './board-actions.js'
import { nextBoardMode } from './board-controls.js'
import { boardHelpTemplate } from './board-help.js'
import { BossPrologue } from './boss-prologue.js'
import { battleHealthCopy } from './combat-build-copy.js'
import { MilestoneNotices } from './milestone-notices.js'
import { startTutorial } from './tutorial-player.js'
import { variantCopy } from './variant-copy.js'
import { VariantInput } from './variant-input.js'
import { expeditionTemplate, twinTemplate, variantRecords } from './variant-templates.js'
import { VariantView } from './variant-view.js'

/** Coordinates special-mode sessions with dedicated input and rendering adapters. */
export class VariantApp implements VariantInputActions {
  private riverSelection: number | null = null
  private riverLessonDismissed = false
  private convoyPlans: number[] = [0, 0]
  private convoySelected = 0
  private trackedBoat = -1
  private bridgeChoosing = false
  private bridgeSelection: CausewaySpan | null = null
  private bridgeLessonDismissed = new Set<number>()
  private convoyLessonDismissed = new Set<number>()
  private disposeConvoy: (() => void) | null = null
  private readonly root: HTMLElement
  private readonly session: ExpeditionSession | TwinSession
  private readonly repository: VariantRepository
  private readonly preferences: GameRepository
  private language: Language
  private readonly sounds: SoundEffects
  private readonly score: Score
  private readonly onLanguage: (language: Language) => void
  private view: VariantView
  private field: AdventureField | null = null
  private targeting = false
  private observed: readonly number[] = []
  private inspectedCell: number | null = null
  private readonly input: VariantInput
  private inputMode: BoardInputMode = 'reveal'
  private readonly bossTimer = new TurnWindow()
  private countdown: number | undefined
  private paused = false
  private pending: 'retreat' | 'restart' | null = null
  private pendingDifficulty: VariantDifficulty | null = null
  private disposeCampaignLesson: (() => void) | null = null
  private moving = false
  private turnPerformance = false
  private walkGeneration = 0
  private readonly notices = new MilestoneNotices()
  private readonly stage = new EncounterStage()
  private readonly prologue: BossPrologue
  private readonly signal: SignalPerformance

  /** Wire one active mode, sharing only browser preferences and the sound port. */
  constructor(
    root: HTMLElement,
    session: ExpeditionSession | TwinSession,
    repository: VariantRepository,
    preferences: GameRepository,
    language: Language,
    sounds: SoundEffects,
    score: Score,
    onLanguage: (language: Language) => void,
  ) {
    this.root = root
    this.session = session

    this.repository = repository
    this.preferences = preferences
    this.language = language
    this.sounds = sounds
    this.score = score
    this.prologue = new BossPrologue(sounds)
    this.signal = new SignalPerformance(sounds)
    this.onLanguage = onLanguage
    this.view = this.createView()
    this.input = new VariantInput(root, this)
    this.root.addEventListener('observation-close', this.refreshObservation)
    this.render()
  }

  /** Project a new floor only after the rules, translated landmarks and lesson have been mounted. */
  private mountFloor(run: Expedition | null, shot = false): void {
    this.observed = []
    const stage = this.root
      .querySelector<HTMLElement>('[data-side="a"]')
      ?.closest<HTMLElement>('.variant-board-panel')
    if (!stage || !run) {
      this.field?.dispose()
      this.field = null
      return
    }
    if (shot && run.encounter) stage.classList.add('guardian-shot')
    if (run.encounter) stage.dataset['guardian'] = run.encounter.kind
    this.inspectedCell = null
    if (!this.field) {
      this.root.classList.add('stage-loading')
      stage.dataset['loading'] = message(this.language, 'field.loading')
      this.field = new AdventureField(
        this.root,
        this.language,
        this.sounds,
        this.score,
        this.selectLanguage,
        (i, secondary) => {
          if (!this.moving) this.input.pick(i, secondary)
        },
        () => this.paused || !!this.root.querySelector('dialog[open]'),
        () => {
          if (this.session instanceof ExpeditionSession && this.session.run)
            frameRoom(this.root, this.session.run, this.language)
          this.root.querySelector('.dungeon-field')?.dispatchEvent(new Event('project-lesson'))
          if (this.session instanceof ExpeditionSession && this.session.run?.causeway)
            this.updateBridgeHint(this.session.run)
        },
      )
    }
    if (shot && run.encounter) {
      this.root.scrollTo(0, 0)
    }
    this.field.mount(
      stage,
      dungeonField(run, stage, this.language, this.convoyPlans, this.convoySelected, shot),
      this.language,
    )
    this.updateBridgeHint(run)
    if (!shot && this.session instanceof ExpeditionSession) {
      mealButton(
        stage,
        this.session,
        run,
        this.language,
        (dish) => {
          this.input.cancelTools()
          this.expedition({ type: 'meal', dish })
          this.render()
        },
        () =>
          this.paused ||
          this.moving ||
          this.turnPerformance ||
          this.view.dialogOpen ||
          !!this.root.querySelector('dialog[open]'),
      )
    }
    if (run.phase === 'exploring' && run.prism && run.aligned) {
      const stamp = document.createElement('span')
      stamp.className = 'sun-guide'
      stamp.textContent = message(this.language, 'field.sunGift')
      stage.append(stamp)
    }
    if (run.encounter && run.phase === 'boss' && !shot) {
      const headsUp = document.createElement('div')
      headsUp.className = 'field-tactical'
      const h = run.encounter,
        foe = h.kind === 'mirror' ? h[h.active] : h
      const enemy = this.root.querySelector(
        '.tactical-heading h3,.tactical-panel h3,.keelcrab-panel h3',
      )?.textContent
      headsUp.textContent =
        '♥ ' +
        run.health +
        '/' +
        run.maxHealth +
        '    ◆ ' +
        (enemy ? enemy + '  ' : '') +
        foe.health +
        '/' +
        foe.maxHealth
      stage.append(headsUp)
    }
  }
  /** The crab resolves a turn by sailing, so its timer belongs on the board itself. */
  private watchTurn(run: Expedition | null): void {
    window.clearInterval(this.countdown)
    this.countdown = undefined
    const e = run?.encounter
    const duration = e && run?.phase === 'boss' ? guardianWindow(e.kind) : null
    if (!run || !duration || !e) {
      this.bossTimer.enter('', 0)
      return
    }
    const key = [run.departure.seed, run.floor, e.kind, e.turn].join('/')
    this.bossTimer.enter(key, duration)
    const end =
      e.kind === 'keelcrab'
        ? (this.root.querySelector('[data-guardian=keelcrab]') ??
          this.root.querySelector('.keelcrab-heading'))
        : this.root.querySelector('button[data-control="end-turn"]')
    if (!end || this.paused) {
      this.bossTimer.advance(performance.now(), true)
      return
    }
    const badge = document.createElement('span')
    badge.className = 'guardian-window'
    badge.setAttribute('role', 'timer')
    end.append(badge)
    /** Paused time is never replayed after focus returns or the player leaves a menu. */
    const update = (): void => {
      const held =
        document.hidden ||
        !document.hasFocus() ||
        this.paused ||
        this.moving ||
        this.turnPerformance ||
        !end.isConnected ||
        this.view.dialogOpen ||
        this.root.classList.contains('stage-loading') ||
        Boolean(this.root.querySelector('dialog[open],.battle-lesson,.guardian-shot')) ||
        !!this.root.querySelector<HTMLElement>('.run-sidebar.is-shown+.room-blind')?.offsetWidth
      const expired = this.bossTimer.advance(performance.now(), held)
      badge.hidden = held
      const remaining = Math.ceil(this.bossTimer.remaining / 1000)
      if (badge.dataset['seconds'] !== String(remaining)) {
        badge.dataset['seconds'] = String(remaining)
        badge.textContent = message(this.language, 'field.bossActs', { n: remaining })
        badge.classList.toggle('imminent', remaining <= 5)
      }
      badge.style.setProperty('--remaining', String(this.bossTimer.remaining / duration))
      if (expired) {
        window.clearInterval(this.countdown)
        this.command({ type: 'end-turn' })
      }
    }
    this.countdown = window.setInterval(update, 100)
    update()
  }

  /** Describe the active control scheme after a deferred WebGL load. */
  private updateBridgeHint(run: Expedition): void {
    if (run.causeway && this.field?.mounted) {
      const hint = this.root.querySelector('.causeway-hint')
      if (hint && heldCausewayPlank(run) >= 0 && !this.bridgeChoosing)
        hint.textContent = causewaySpans(run).length
          ? message(this.language, 'field.quickSpan')
          : message(this.language, 'causeway.noSpan')
      if (run.floor === 1 && run.causeway.placements === 0) {
        const p = this.root.querySelector('.causeway-lesson p')
        if (p) p.textContent = message(this.language, 'field.quickSpan')
      }
    }
  }

  /** Keep the projected matrix clues in sync when Escape is handled by the keyboard grid. */
  private readonly refreshObservation = (): void => {
    if (this.session instanceof ExpeditionSession && this.field?.mounted && !this.moving)
      this.render()
  }

  /** Dragging a tool and tapping a tile use the same raycast as movement. */
  fieldHit(x: number, y: number): number | null {
    return this.field?.hit(x, y) ?? null
  }

  /** Keep walking on one surface and resolve only the active input generation. */
  private async walk(path: readonly number[]): Promise<boolean> {
    if (!this.field?.mounted) return this.view.walk(path)
    await this.field.walk(path)
    return true
  }

  /** Apply board input only while the board is visible and no modal owns interaction. */
  play(side: BoardSide, index: number, flag?: boolean): void {
    if (side === 'a' && this.view.observingCell(index)) {
      if (this.paused || this.view.dialogOpen || this.moving) return

      if (flag || (flag === undefined && this.inputMode === 'flag')) {
        this.input.cancelTools()
        this.expedition({ type: 'mark-crystal', index })
        this.render()
      } else void this.collectObserved(index)

      return
    }

    if (flag === undefined && (this.inputMode === 'mark-safe' || this.inputMode === 'chord')) {
      this.cellCommand(side, index, this.inputMode)
      return
    }

    flag ??= this.inputMode === 'flag'
    if (
      this.paused ||
      this.view.dialogOpen ||
      this.moving ||
      (this.session instanceof ExpeditionSession && side === 'b')
    ) {
      this.sounds.play('blocked')
      return
    }

    if (this.session instanceof ExpeditionSession && !flag) {
      this.root.querySelector('.field-choice')?.remove()
      const run = this.session.run
      if (run?.causeway && this.bridgeChoosing && !this.field?.mounted) {
        this.bridgeSelection = causewaySpans(run).find((span) => span.to === index) ?? null
        if (!this.bridgeSelection) this.sounds.play('blocked')
        this.render()
        return
      }
      if (run?.causeway && this.field?.mounted && this.handlePlank(run, index)) return
      if (run?.convoy) {
        const boat = run.convoy.boats.findIndex(
          (entry) => entry.position === index && !entry.arrived,
        )
        if (boat >= 0) this.convoySelected = boat
        else if (run.convoy.ports.includes(index)) this.convoyPlans[this.convoySelected] = index
        this.render()
        return
      }
      if (run?.pressure) {
        void this.performRiverAction(riverCellAction(run, index))
        return
      }

      if (run?.phase === 'boss') {
        const action = tacticalCellAction(run, index)
        const plan = tacticalPlan(run, action)

        this.view.previewRoute(index)
        if (!plan.allowed) {
          this.sounds.play('blocked')
          return
        }

        if (action.type !== 'move' && action.type !== 'reveal') {
          this.input.cancelTools()
          this.expedition(action)
          this.render()

          return
        }

        void this.walkAndPlay(index, plan.path, action.type === 'move')

        return
      }

      const path = run ? approachPath(run, index) : null
      const relay = run?.circuits?.relays.find((entry) => entry.index === index && entry.active)
      const power = run && powerControl(run, index)
      const rail = run && railControl(run, index)
      // A rejected winch operation must not animate an uncommitted player position.
      if (
        run &&
        rail &&
        run.game.cells[index]?.visibility === 'revealed' &&
        interactRail(run, index) === run
      ) {
        this.sounds.play('blocked')
        return
      }

      if (
        run &&
        power &&
        run.game.cells[index]?.visibility === 'revealed' &&
        powerReadiness(run, index) !== 'ready'
      ) {
        this.sounds.play('blocked')

        const hint = this.root.querySelector('.power-objective p')
        if (hint)
          hint.textContent = powerHint(
            this.language,
            powerReadiness(run, index),
            run.power?.purpose,
            run.departure.campaign === 'reed-channels-v3' ||
              run.departure.campaign === 'waterwheel-v1',
          )

        return
      }

      if (
        run &&
        relay &&
        run.game.cells[index]?.visibility === 'revealed' &&
        !relayReady(run, relay)
      ) {
        this.sounds.play('blocked')

        const hint = this.root.querySelector('.signal-objective p')
        if (hint) hint.textContent = signalCopy(this.language).solve

        return
      }

      if (
        !run ||
        !path ||
        (index === run.player &&
          index !== run.exit &&
          !relay &&
          !power &&
          !rail &&
          !(run.prism?.mirrors.includes(index) && !run.aligned))
      ) {
        this.sounds.play('blocked')
        return
      }

      void this.walkAndPlay(index, path, run.game.cells[index]?.visibility === 'revealed')

      return
    }

    this.commitPlay(side, index, flag)
  }

  /** One obvious action fires on arrival. A shared shore or plank offers a choice beside the hit. */
  private handlePlank(run: Expedition, i: number): boolean {
    const actions: { name: string; execute: () => void }[] = []
    const l = this.language
    for (const span of causewaySpans(run)) {
      if (span.to !== i && !span.water.includes(i)) continue
      const direction = span.to - span.from
      const vertical = Math.abs(direction) >= run.game.config.width
      const arrow = vertical ? (direction > 0 ? '↓' : '↑') : direction > 0 ? '→' : '←'
      actions.push({
        name: message(l, 'causeway.build') + ' ' + arrow,
        execute: () => {
          void this.performBridgeAction({ type: 'bridge', from: span.from, to: span.to })
        },
      })
    }
    for (const [j, plank] of run.causeway!.planks.entries()) {
      const p = plank.position
      if (
        p.kind === 'held' ||
        (p.kind === 'laid'
          ? !causewayWater(p.from, p.to, run.game.config.width).includes(i)
          : p.index !== i)
      )
        continue
      if (causewayPickupPath(run, j))
        actions.push({
          name: p.kind === 'laid' ? message(l, 'causeway.recover') : message(l, 'causeway.pick'),
          execute: () => {
            void this.performBridgeAction({ type: 'bridge-pick', board: j })
          },
        })
    }
    if (!actions.length) return false
    const cell = run.game.cells[i]!
    const path = run.player !== i ? approachPath(run, i) : null
    if (path)
      actions.push({
        name: cell.visibility === 'revealed' ? message(l, 'field.walk') : translations[l].reveal,
        execute: () => {
          void this.walkAndPlay(i, path, cell.visibility === 'revealed')
        },
      })
    if (actions.length === 1) {
      actions[0]!.execute()
      return true
    }
    this.field?.choice(i, actions)
    return true
  }

  /** Keep pointer shortcuts on the same guarded commands used by explicit board controls. */
  secondary(side: BoardSide, index: number): void {
    if (side === 'a' && this.view.observingCell(index)) {
      this.play(side, index, true)
      return
    }

    const game =
      this.session instanceof TwinSession ? this.session.state[side] : this.session.run?.game
    if (!game) return

    const action = secondaryBoardAction(game, index)
    if (action === 'flag') this.play(side, index, true)
    else if (action) this.cellCommand(side, index, action)
  }

  /** Keep player notes available without moving the character or spending AP. */
  annotate(side: BoardSide, index: number): void {
    this.cellCommand(side, index, 'mark-safe')
  }

  /** Dispatch a bounded batch whose individual reveals retain normal costs. */
  chord(side: BoardSide, index: number): void {
    if (!this.cellCommand(side, index, 'chord')) return

    const run = this.session instanceof ExpeditionSession ? this.session.run : null
    if (run && (run.phase === 'exploring' || run.phase === 'boss') && !this.view.dialogOpen)
      this.view.focusPlayer()
  }

  /** Apply extra cell commands only on the interactive, uncovered board. */
  private cellCommand(side: BoardSide, index: number, type: 'mark-safe' | 'chord'): boolean {
    if (
      this.paused ||
      this.view.dialogOpen ||
      this.moving ||
      (this.session instanceof ExpeditionSession && side === 'b')
    )
      return false

    this.input.cancelTools()
    if (this.session instanceof ExpeditionSession) this.expedition({ type, index })
    else {
      const changed = this.session.dispatch({ side, type, index })
      this.sounds.play(
        !changed
          ? 'blocked'
          : this.session.state.phase === 'lost'
            ? 'loss'
            : this.session.state.phase === 'won'
              ? 'win'
              : type === 'chord'
                ? 'reveal'
                : 'flag',
      )
    }

    this.render()

    return true
  }

  /** Commit one board action after any visible movement has completed. */
  private commitPlay(side: BoardSide, index: number, flag: boolean, move = false): void {
    const before =
      this.session instanceof TwinSession ? this.session.state[side] : this.session.run?.game
    const flagged = before?.cells[index]?.visibility === 'flagged'
    const previousRun = this.session instanceof ExpeditionSession ? this.session.run : null
    const changed =
      this.session instanceof TwinSession
        ? this.session.dispatch({ side, type: flag ? 'flag' : 'reveal', index })
        : this.session.dispatch({
            type: flag
              ? 'flag'
              : move &&
                  previousRun &&
                  ((previousRun.phase === 'exploring' &&
                    !previousRun.aligned &&
                    previousRun.prism?.mirrors.includes(index)) ||
                    railControl(previousRun, index) ||
                    powerControl(previousRun, index) ||
                    previousRun.circuits?.relays.some(
                      (entry) => entry.index === index && entry.active,
                    ))
                ? 'interact'
                : move
                  ? 'move'
                  : 'reveal',
            index,
          })
    if (!changed) {
      this.sounds.play('blocked')
      this.render()
      return
    }

    const phase =
      this.session instanceof TwinSession ? this.session.state.phase : this.session.run?.phase
    const currentRun = this.session instanceof ExpeditionSession ? this.session.run : null
    const vitalityCue = previousRun && currentRun ? cueForVitality(previousRun, currentRun) : null

    this.sounds.play(
      phase === 'lost'
        ? 'loss'
        : phase === 'won'
          ? 'win'
          : vitalityCue
            ? vitalityCue
            : flag
              ? flagged
                ? 'unflag'
                : 'flag'
              : move
                ? 'navigate'
                : 'reveal',
    )

    const railChanged =
      !!previousRun?.rail &&
      !!currentRun?.rail &&
      previousRun.rail !== currentRun.rail &&
      previousRun.floor === currentRun.floor
    const powerChanged =
      !!previousRun?.power &&
      !!currentRun?.power &&
      previousRun.power !== currentRun.power &&
      previousRun.floor === currentRun.floor
    const aligned = !!currentRun?.aligned && !previousRun?.aligned
    const switched =
      railChanged ||
      powerChanged ||
      (currentRun?.circuits?.relays.some(
        (relay) =>
          !relay.active &&
          previousRun?.circuits?.relays.find((entry) => entry.index === relay.index)?.active,
      ) ??
        false)
    if (switched) {
      this.turnPerformance = true
      this.moving = true
      this.sounds.play(
        railChanged
          ? currentRun?.rail?.travel.length
            ? 'cart-roll'
            : 'power-switch'
          : powerChanged
            ? 'power-switch'
            : 'confirm',
      )
    }

    this.render()
    if (aligned) this.sounds.play('win')
    if (switched) {
      const generation = this.walkGeneration
      void (
        this.field?.mounted && railChanged && currentRun?.rail
          ? this.field.sail([{ path: currentRun.rail.travel, pace: 1 }])
          : this.field?.mounted && previousRun && currentRun
            ? this.field.shift(
                currentRun.current?.cycle !== previousRun.current?.cycle
                  ? (currentRun.current?.permutation ?? [])
                  : [],
                [
                  index,
                  ...(currentRun.power?.receivers
                    .filter(
                      (r) =>
                        r.recorded &&
                        !previousRun.power?.receivers.some(
                          (q) => q.index === r.index && q.recorded,
                        ),
                    )
                    .map((r) => r.index) ?? []),
                ],
              )
            : railChanged
              ? animateRailChange(this.root, previousRun, currentRun)
              : powerChanged
                ? animatePowerChange(this.root, previousRun, currentRun)
                : animateCircuitChange(this.root, previousRun, currentRun)
      ).then(() => {
        if (generation !== this.walkGeneration) return

        this.turnPerformance = false
        this.moving = false
        this.render()
      })
    }
  }

  /** Keep the session atomic while an interruptible, visible path animation runs. */
  private async walkAndPlay(index: number, path: readonly number[], move: boolean): Promise<void> {
    this.input.cancelTools()

    const generation = ++this.walkGeneration

    this.moving = true
    this.sounds.play('navigate')

    const last = path.at(-1)
    const run = this.session instanceof ExpeditionSession ? this.session.run : null
    const approach =
      run && !move && !run.pressure && last !== index && this.field?.mounted
        ? [...path, index]
        : path
    const finished = await this.walk(approach)
    if (generation !== this.walkGeneration) return

    this.moving = false
    if (finished) this.commitPlay('a', index, false, move)
  }

  /** Walk/reveal and collect through the same checked, replayable actions as the tools. */
  private async collectObserved(index: number): Promise<void> {
    if (!(this.session instanceof ExpeditionSession)) return

    const run = this.session.run
    if (!run || run.encounter?.kind !== 'matrix') return

    const used = run.encounter.collected.includes(index) || run.encounter.empty.includes(index)
    if (run.player === index) {
      if (!used) this.useTool('attune', index)
      return
    }

    const action = tacticalCellAction(run, index)
    const plan = tacticalPlan(run, action)
    if (action.type !== 'move' && action.type !== 'reveal') return

    if (!plan.allowed || plan.cost + Number(!used) > run.encounter.points) {
      this.sounds.play('blocked')
      this.view.explainTactical(plan.allowed ? { ...plan, allowed: false, reason: 'points' } : plan)

      return
    }

    const generation = this.walkGeneration + 1

    await this.walkAndPlay(index, plan.path, action.type === 'move')

    const current = this.session.run
    if (
      !used &&
      generation === this.walkGeneration &&
      current &&
      !this.paused &&
      !this.view.dialogOpen &&
      this.view.observingCell(index) &&
      tacticalPlan(current, { type: 'attune', index }).allowed
    )
      this.useTool('attune', index)
  }

  /** Discard pending movement before replacing or hiding its board. */
  private cancelMovement(): void {
    const committed = this.turnPerformance

    const active = this.moving
    this.turnPerformance = false
    this.walkGeneration++
    this.moving = false
    for (const animation of this.root.getAnimations({ subtree: true }))
      if (['convoy-voyage', 'river-voyage', 'keelcrab-fx'].includes(animation.id))
        animation.cancel()
    this.root.querySelector('.keelcrab-fx')?.remove()
    if (active && this.field?.mounted) this.field.interrupt()
    this.view.cancelWalk()
    this.input.cancelTools()
    // Animated turns are committed before their animation; help and language changes must see them.
    if (committed) this.render()
  }

  /** Preview only an interactive expedition's explicit target area. */
  previewTool(tool: DungeonTool | null, index: number | null): void {
    if (tool && (this.paused || this.moving || this.view.dialogOpen)) return
    this.targeting = !!tool
    this.inspectedCell = null
    this.view.previewTool(tool, index)
    if (this.field?.mounted) {
      const area = [...this.root.querySelectorAll<HTMLElement>('[data-side="a"] .tool-target')].map(
        (e) => Number(e.dataset['cell']),
      )
      this.field.hints(area.length ? area : this.observed, [])
    }
  }

  /** Display a pointer or keyboard route only while interaction is available. */
  previewRoute(index: number | null): void {
    if (
      this.paused ||
      this.moving ||
      this.view.dialogOpen ||
      this.root.querySelector('dialog.field-settings[open]')
    )
      return
    if (this.field?.mounted && this.session instanceof ExpeditionSession && !this.targeting) {
      if (this.inspectedCell === index) return
      this.inspectedCell = index
      const run = this.session.run
      const path =
        index !== null && run && this.inputMode === 'reveal'
          ? run.encounter
            ? tacticalPlan(run, tacticalCellAction(run, index)).path
            : approachPath(run, index)
          : null
      this.field.hints(this.observed, run?.convoy ? [] : (path ?? []))
    }
    this.view.previewRoute(this.inputMode === 'reveal' ? index : null)
  }

  /** Consume a targeted tool through the replayable domain action. */
  useTool(tool: DungeonTool, index: number): void {
    if (!(this.session instanceof ExpeditionSession)) return

    const run = this.session.run
    if (!run || this.paused || this.moving || this.view.dialogOpen) return

    const plan =
      tool === 'attune' || tool === 'anchor' ? tacticalPlan(run, { type: tool, index }) : null

    this.expedition(
      tool === 'attune' || tool === 'anchor'
        ? { type: tool, index }
        : tool === 'sonar'
          ? { type: 'sonar', index }
          : tool === 'probe'
            ? { type: 'probe', index }
            : { type: 'sweep', row: Math.floor(index / run.game.config.width) },
    )
    this.render()
    if (plan && !plan.allowed) this.view.explainTactical(plan)
  }

  /** Route finite UI commands, preserving confirmation before destructive run replacement. */
  command(command: VariantCommand): void {
    const rewardAction =
      this.view.rewardOpen && (command.type === 'relic' || command.type === 'descend')
    const resultAction = this.view.resultOpen && command.type === 'camp'
    if (
      this.view.dialogOpen &&
      !(
        command.type === 'bridge-reset' && this.root.querySelector('dialog[open] .causeway-help')
      ) &&
      !rewardAction &&
      !resultAction &&
      !(
        command.type === 'tutorial' &&
        this.root.querySelector('dialog[open] .battle-guide [data-control="tutorial"]')
      ) &&
      command.type !== 'confirm' &&
      command.type !== 'cancel'
    )
      return

    if (
      this.paused &&
      command.type !== 'pause' &&
      command.type !== 'sound' &&
      command.type !== 'help' &&
      command.type !== 'records' &&
      command.type !== 'cancel' &&
      command.type !== 'confirm'
    )
      return

    if (command.type !== 'sound') this.sounds.play(command.type === 'cancel' ? 'dismiss' : 'tap')

    if (
      this.moving &&
      command.type !== 'sound' &&
      command.type !== 'pause' &&
      command.type !== 'help' &&
      command.type !== 'records'
    )
      return

    if (
      command.type !== 'probe' &&
      command.type !== 'scan' &&
      command.type !== 'sonar' &&
      command.type !== 'attune' &&
      command.type !== 'anchor'
    )
      this.cancelMovement()

    if (
      command.type === 'attune' &&
      this.session instanceof ExpeditionSession &&
      (this.session.run?.encounter?.points === 0 ||
        (this.session.run?.encounter?.kind === 'matrix' && this.session.run.encounter.exposed))
    )
      return

    switch (command.type) {
      case 'equip-title':
        if (this.session instanceof ExpeditionSession)
          this.result(this.session.equipTitle(command.value))
        break
      case 'claim-milestone':
        if (this.session instanceof ExpeditionSession)
          this.result(this.session.claim(command.value))
        break
      case 'rewards':
      case 'result':
        this.view.showExpeditionDialog()
        return
      case 'cycle-mode':
        this.inputMode = nextBoardMode(this.inputMode)
        break
      case 'prologue':
        if (this.session instanceof ExpeditionSession) {
          const run = this.session.run
          if (run?.departure.campaign === 'northwest-bastion-v1')
            this.signal.present(
              this.root,
              this.language,
              'pass-guardian',
              finaleLines(this.language, 'pass-guardian'),
              run.departure.profession,
              () => this.render(),
            )
          else if (run?.departure.campaign === 'white-sail-v1')
            this.signal.present(
              this.root,
              this.language,
              'sail-rise',
              riverLines(this.language, 'sail-rise'),
              run.departure.profession,
              () => this.render(),
            )
          else if (!run?.departure.recollection)
            this.prologue.present(this.root, run, this.language, false, true)
        }
        return
      case 'tutorial':
        if (this.session instanceof ExpeditionSession && this.session.run?.phase === 'boss') {
          this.view.closeDialog()
          this.session.setBattleLesson('points')
          this.render()
          // Help may open from the sidebar below the board; bring the real lesson back into view.
          this.root.querySelector('.variant-board-panel')?.scrollIntoView({ block: 'start' })

          return
        }
        if (
          this.session instanceof ExpeditionSession &&
          this.session.campaignMode &&
          this.session.stage.lesson &&
          this.session.run?.floor === 1 &&
          this.session.run.phase === 'exploring'
        ) {
          this.session.setCampaignLesson(0)
          this.render()

          return
        }
        this.view.showInformation('', '')
        startTutorial(
          this.root.querySelector<HTMLDialogElement>('dialog[open]')!,
          this.session instanceof ExpeditionSession ? 'expedition' : 'twin',
          this.language,
        )
        return
      case 'rail-control':
        this.play('a', command.value, false)
        return
      case 'help': {
        if (this.session instanceof ExpeditionSession && this.session.run?.causeway) {
          this.view.showInformation(
            message(this.language, 'causeway.help'),
            causewayGuide(this.language, !!this.field?.mounted),
          )
          return
        }
        const t = variantCopy(this.language)
        if (this.session instanceof ExpeditionSession && this.session.run?.convoy) {
          this.view.showInformation(
            message(this.language, 'convoy.help'),
            convoyGuide(this.language),
          )
          return
        }
        if (
          this.session instanceof ExpeditionSession &&
          this.session.run?.encounter?.kind === 'keelcrab'
        ) {
          this.view.showInformation(
            message(this.language, 'keelcrab.help'),
            keelcrabGuide(this.language),
          )
          return
        }
        if (this.session instanceof ExpeditionSession && this.session.run?.pressure) {
          this.view.showInformation(
            message(this.language, 'pressure.help'),
            pressureGuide(this.language),
          )
          return
        }
        if (this.session instanceof ExpeditionSession && this.session.run?.phase === 'boss') {
          this.view.showInformation(
            message(this.language, 'variant-app.battle-reference'),
            battleGuide(this.language, this.session.run),
          )
          return
        }

        if (this.session instanceof ExpeditionSession && this.session.run?.rail) {
          this.view.showInformation(message(this.language, 'rail.help'), railGuide(this.language))
          return
        }

        if (this.session instanceof ExpeditionSession && this.session.run?.power) {
          this.view.showInformation(
            message(this.language, 'ridge.network'),
            powerGuide(
              this.language,
              this.session.run.power,
              this.session.run.departure.campaign === 'waterwheel-v1'
                ? message(this.language, 'wheel.title')
                : this.session.run.departure.recollection
                  ? message(this.language, 'recollection.routing')
                  : undefined,
              this.session.run.departure.campaign === 'reed-channels-v3' ||
                this.session.run.departure.campaign === 'waterwheel-v1',
              this.session.run.departure.campaign === 'waterwheel-v1',
            ),
          )
          return
        }

        this.view.showInformation(
          translations[this.language].how,
          `<p>${this.session instanceof ExpeditionSession ? t.expeditionHelp : t.twinHelp}</p>${boardHelpTemplate(this.language, this.session instanceof ExpeditionSession)}${this.session instanceof ExpeditionSession ? `<p>${battleHealthCopy(this.language)}</p><p>${t.toolHint}</p><p>${t.probeHint}</p><p>${t.scanHint}</p>` : ''}`,
        )

        return
      }
      case 'records':
        this.view.showInformation(
          variantCopy(this.language).records,
          variantRecords(
            this.language,
            this.session.records,
            this.session instanceof ExpeditionSession,
          ),
        )
        return
      case 'sound':
        this.sounds.setEnabled(!this.sounds.enabled)
        this.preferences.setPreference({ key: 'sound', value: this.sounds.enabled })
        this.sounds.play('tap')
        break
      case 'pause':
        this.paused = !this.paused
        break
      case 'flag-mode':
        this.inputMode = 'flag'
        break
      case 'reveal-mode':
        this.inputMode = 'reveal'
        break
      case 'safe-mode':
        this.inputMode = 'mark-safe'
        break
      case 'chord-mode':
        this.inputMode = 'chord'
        break
      case 'zoom':
        this.view.toggleZoom()
        return
      case 'descend':
        this.expedition({ type: 'descend' })
        break
      case 'skill-target':
        this.expedition({ type: 'skill', index: command.value })
        break
      case 'skill': {
        const button = this.root.querySelector<HTMLElement>('.dock-skill [data-control="skill"]')
        if (button?.getAttribute('aria-disabled') === 'true') {
          button.parentElement?.toggleAttribute('data-skill-tip')
          return
        }

        if (button?.hasAttribute('data-select-target')) {
          const panel = this.root.querySelector<HTMLElement>('.dock-skill-panel')
          if (panel) {
            panel.hidden = !panel.hidden
            if (!panel.hidden)
              panel
                .querySelector<HTMLElement>(
                  '[data-control="skill-target"], .skill-landings button, [data-control="skill-panel"]',
                )
                ?.focus({ preventScroll: true })
          }

          return
        }

        this.expedition({ type: 'skill' })
        break
      }
      case 'observe':
        this.view.toggleObservation()
        this.refreshObservation()
        return
      case 'matrix-pick':
        this.view.selectObservation(command.value)
        return
      case 'attune-cell':
        this.useTool('attune', command.value)
        return
      case 'mark-crystal':
        this.expedition({ type: 'mark-crystal', index: command.value })
        break
      case 'attack':
        if (this.session instanceof ExpeditionSession && this.session.run?.encounter)
          this.expedition(tacticalCellAction(this.session.run, this.session.run.encounter.boss))
        break
      case 'brace':
      case 'shift':
        this.input.cancelTools()
        this.expedition({ type: command.type })
        break
      case 'bridge-plan':
        this.bridgeChoosing = !this.bridgeChoosing
        this.bridgeSelection = null
        this.render()
        return
      case 'bridge-reset':
        this.view.closeDialog()
        this.expedition({ type: 'bridge-reset' })
        this.bridgeSelection = null
        this.bridgeChoosing = false
        this.render()
        return
      case 'bridge-build':
        if (this.bridgeSelection)
          void this.performBridgeAction({
            type: 'bridge',
            from: this.bridgeSelection.from,
            to: this.bridgeSelection.to,
          })
        return
      case 'bridge-pick':
        void this.performBridgeAction({ type: 'bridge-pick', board: command.value })
        return
      case 'river-plan':
        this.riverSelection = command.value
        this.render()
        this.root
          .querySelector<HTMLElement>(`[data-control="river-plan:${command.value}"]`)
          ?.focus({ preventScroll: true })
        return
      case 'sail':
      case 'convoy':
        if (command.type === 'convoy') {
          void this.performRiverAction({
            type: 'convoy',
            orders: [...this.convoyPlans],
          })
          return
        }
        if (this.riverSelection !== null)
          void this.performRiverAction({ type: 'sail', index: this.riverSelection })
        return
      case 'haul':
        void this.performRiverAction({ type: command.type })
        return
      case 'convoy-pick':
        if (command.value < this.convoyPlans.length) this.convoySelected = command.value
        this.render()
        return
      case 'convoy-a':
      case 'convoy-b':
      case 'convoy-c':
      case 'convoy-d':
        this.convoySelected = command.type.charCodeAt(command.type.length - 1) - 97
        if (this.convoySelected >= this.convoyPlans.length) return
        this.convoyPlans[this.convoySelected] = command.value
        this.render()
        this.root
          .querySelector<HTMLElement>(`[data-control="${command.type}:${command.value}"]`)
          ?.focus({ preventScroll: true })
        return
      case 'convoy-undo':
      case 'convoy-reset':
        this.expedition({ type: command.type })
        this.convoyPlans.fill(0)
        break
      case 'end-turn':
        if (
          this.session instanceof ExpeditionSession &&
          (this.session.run?.encounter?.kind === 'magnetic' ||
            this.session.run?.encounter?.kind === 'tide')
        ) {
          void this.performBattleTurn()
          return
        }
        this.expedition({ type: 'end-turn' })
        break
      case 'difficulty':
        if (this.session instanceof ExpeditionSession) {
          this.session.selectDifficulty(command.value)
        } else if (this.session.state.difficulty !== command.value) {
          if (this.session.state.phase === 'playing') {
            this.pending = 'restart'
            this.pendingDifficulty = command.value
            this.view.confirm(
              translations[this.language].confirmNote,
              translations[this.language].restart,
            )

            return
          }
          this.session.restart(command.value)
        }
        break
      case 'camp':
        if (this.session instanceof ExpeditionSession) {
          if (!this.session.campaignMode && this.session.returnToCamp()) {
            this.root.querySelector<HTMLAnchorElement>('[data-recollection-return]')?.click()
            return
          }
          if (this.session.campaignMode) {
            this.session.returnToCamp()
            this.root.querySelector<HTMLAnchorElement>('[data-campaign-return]')?.click()

            return
          }
        }
        break
      case 'sonar':
      case 'anchor':
      case 'attune':
      case 'probe':
      case 'scan':
        this.input.selectTool(command.type)
        return
      case 'relic':
        this.expedition({ type: 'relic', relic: command.value })
        break
      case 'retreat':
        this.pending = 'retreat'
        this.view.confirm(
          this.session instanceof ExpeditionSession && this.session.campaignMode
            ? message(this.language, 'campaign.abandon-note')
            : variantCopy(this.language).retreatNote,
          this.session instanceof ExpeditionSession && this.session.campaignMode
            ? message(this.language, 'campaign.abandon')
            : variantCopy(this.language).retreat,
        )
        return
      case 'restart':
        this.pendingDifficulty = null
        if (this.session instanceof TwinSession && this.session.state.phase === 'playing') {
          this.pending = 'restart'
          this.view.confirm(
            translations[this.language].confirmNote,
            translations[this.language].restart,
          )

          return
        }
        if (this.session instanceof TwinSession) this.session.restart()
        break
      case 'cancel':
        this.pendingDifficulty = null
        this.pending = null
        this.view.closeDialog()
        return
      case 'confirm':
        if (!this.view.dialogOpen) return
        this.view.closeDialog()
        if (this.pending === 'retreat') this.expedition({ type: 'retreat' })
        else if (this.pending === 'restart' && this.session instanceof TwinSession)
          this.session.restart(
            this.pendingDifficulty ?? this.session.state.difficulty ?? 'standard',
          )
        this.pendingDifficulty = null
        this.pending = null
        break
    }

    this.render()
  }

  /** Preserve board selection and the corresponding coordinate highlight. */
  focus(side: BoardSide, index: number): void {
    this.view.focus(side, index)
  }

  /** Emit navigation feedback only for user-requested focus movement. */
  navigate(side: BoardSide, index: number, key: NavigationKey): void {
    if (this.paused || this.view.dialogOpen) return
    this.sounds.play(this.view.navigate(side, index, key) === 'moved' ? 'navigate' : 'blocked')
  }

  /** Resume audio on a gesture; no sound is requested by rendering. */
  unlock(): void {
    this.sounds.unlock()
  }

  /** Share mute-aware UI feedback with the input adapter and language menu. */
  readonly feedback = (cue: InteractionCue): void => {
    this.sounds.play(cue)
  }

  /** Hide the board on backgrounding and checkpoint its coherent session state. */
  suspend(): void {
    this.cancelMovement()
    this.paused = true
    this.stage.dispose()
    this.sounds.stop()
    this.view.closeMenu()
    this.session.persist()
    this.render()
  }

  /** Release all owned effects before routing to another game mode or hot reload. */
  dispose(): void {
    // Cancelling a committed animation can render once more and replace both mounts.
    this.cancelMovement()
    this.disposeConvoy?.()
    this.disposeCampaignLesson?.()
    this.session.persist()
    window.clearInterval(this.countdown)
    this.field?.dispose()
    this.field = null
    this.root.removeEventListener('observation-close', this.refreshObservation)
    this.input.dispose()
    this.view.dispose()
    this.stage.dispose()
    this.prologue.dispose()
    this.signal.dispose()
    this.notices.dispose()
    this.sounds.dispose()
  }

  /** Render one session snapshot, showing terminal twin layouts consistently on both sides. */
  private render(): void {
    this.disposeConvoy?.()
    this.disposeConvoy = null
    // Uncover before measuring cell geometry, so a resumed board never starts at zero width.
    this.view.chrome(
      this.repository.available,
      this.repository.recovered,
      this.sounds.enabled,
      this.paused,
      this.session.atMoveLimit,
      this.repository.migrated,
      this.repository.returnedSupplies,
    )

    if (this.session instanceof ExpeditionSession) {
      if (this.session.campaignMode) {
        const heading = this.root.querySelector('.variant-heading h2')
        if (heading) heading.textContent = campaignName(this.language, this.session.stage.id)

        if (!this.root.querySelector('[data-campaign-return]')) {
          const link = document.createElement('a')

          link.href = routeHref({ page: 'story' }, this.language)
          link.dataset['route'] = ''
          link.dataset['campaignReturn'] = ''
          link.className = 'campaign-world-return'
          link.textContent = message(this.language, 'campaign.leave')
          this.root.querySelector('.game-heading-actions')?.prepend(link)
        }
      }

      const run = this.session.run
      if (run && !run.departure.campaign) {
        const heading = this.root.querySelector('.variant-heading h2')
        if (heading) heading.textContent = message(this.language, 'recollection.title')
        const link = this.root.querySelector<HTMLAnchorElement>('.header-identity .route-back')
        if (link) {
          link.href = routeHref({ page: 'recollection' }, this.language)
          link.dataset['recollectionReturn'] = ''
          const label = link.querySelector('span')
          if (label) label.textContent = message(this.language, 'recollection.title')
        }
      }

      const cinematic =
        !this.paused &&
        !this.turnPerformance &&
        run &&
        this.stage.pending(run, this.session.stageProgress)
      this.view.render(
        run ? expeditionTemplate(this.language, run, expeditionEarnings(run), this.inputMode) : '',
        run?.game ?? null,
        run?.encounter?.kind === 'mirror' ? run.encounter.other.game : null,
        run,
        Boolean(cinematic) || this.turnPerformance,
      )
      if (this.turnPerformance && (run?.pressure || run?.convoy)) this.view.closeDialog()
      if (run?.pressure) renderRiverPlan(this.root, run, this.language, this.riverSelection)
      if (run?.convoy) {
        if (this.convoyPlans.length !== run.convoy.boats.length)
          this.convoyPlans = run.convoy.boats.map(() => 0)
        this.convoySelected = Math.min(this.convoySelected, run.convoy.boats.length - 1)
        const previousBoat = this.trackedBoat
        this.disposeConvoy = mountConvoy(
          this.root,
          run,
          this.language,
          this.convoyPlans,
          this.convoySelected,
        )
        this.trackedBoat = run.convoy.boats[this.convoySelected]?.position ?? -1
        if (previousBoat !== this.trackedBoat)
          followTile(this.root.querySelector('.convoy-focus'), previousBoat === -1)
      } else this.trackedBoat = -1
      if (run?.causeway) {
        const selected = this.bridgeSelection
        this.bridgeSelection = selected
          ? (causewaySpans(run).find(
              (span) => span.from === selected.from && span.to === selected.to,
            ) ?? null)
          : null
        renderCausewayPlan(this.root, run, this.language, this.bridgeChoosing, this.bridgeSelection)
      } else {
        this.bridgeSelection = null
        this.bridgeChoosing = false
      }
      if (cinematic && run) {
        this.disposeCampaignLesson?.()
        this.disposeCampaignLesson = null
        this.watchTurn(null)
        this.mountFloor(run, true)
        this.stage.present(this.root, run, this.language, this.sounds, () => this.render())
        return
      }
      this.renderCampaignLesson()
      this.renderSignalScene()
      if (
        run?.phase === 'boss' &&
        run.encounter?.kind !== 'keelcrab' &&
        !this.paused &&
        !this.turnPerformance &&
        !this.view.dialogOpen
      ) {
        const session = this.session
        this.disposeCampaignLesson = mountBattleLesson(
          this.root,
          run,
          this.language,
          session.camp.battleLesson ?? 'points',
          (step) => {
            session.setBattleLesson(step)
            this.sounds.play('confirm')
            this.render()
          },
        )
      }

      if (!run?.departure.campaign && !run?.departure.recollection)
        this.prologue.present(this.root, run, this.language, this.paused || this.view.dialogOpen)

      this.mountFloor(run)
      if (run) frameRoom(this.root, run, this.language)
      this.watchTurn(run)
      this.notices.observe(this.session.camp, this.language)
    } else {
      const state = this.session.state
      const a = state.phase === 'lost' ? { ...state.a, phase: 'lost' as const } : state.a
      const b = state.phase === 'lost' ? { ...state.b, phase: 'lost' as const } : state.b

      this.view.render(twinTemplate(this.language, state, this.inputMode), a, b, null)
    }
  }

  /** Only accepted floor outcomes unlock dialogue; dismissed scenes never grant gameplay rewards. */
  private renderSignalScene(): void {
    if (!(this.session instanceof ExpeditionSession) || this.paused || this.turnPerformance) return

    const session = this.session
    const wreckScene = pendingWreckScene(session.run, session.stageProgress)
    if (wreckScene && session.run) {
      this.view.closeDialog()
      this.signal.present(
        this.root,
        this.language,
        wreckScene,
        wreckLines(this.language, wreckScene, session.ferrySold),
        session.run.departure.profession,
        () => {
          session.completeCampaignScene(wreckScene)
          this.render()
          if (session.run?.phase === 'reward' || session.run?.phase === 'won')
            this.view.showExpeditionDialog()
        },
      )
      return
    }
    const valley = riverFinale(session.run, session.stageProgress)
    if (valley && session.run) {
      this.view.closeDialog()
      this.signal.present(
        this.root,
        this.language,
        valley,
        riverLines(this.language, valley),
        session.run.departure.profession,
        () => {
          session.completeCampaignScene(valley)
          this.render()
          if (session.run?.phase === 'won' || session.run?.phase === 'reward')
            this.view.showExpeditionDialog()
        },
      )
      return
    }
    const signalScene = pendingSignalScene(session.run, session.stageProgress)
    const ridgeScene = pendingObservatoryScene(session.run, session.stageProgress)
    const waterwayScene = pendingWaterwayScene(session.run, session.stageProgress)
    const finaleScene = pendingFinaleScene(session.run, session.stageProgress)
    const railScene = pendingRailScene(session.run, session.stageProgress)
    const causewayScene = pendingCausewayScene(session.run, session.stageProgress)
    const pressureScene = pendingPressureScene(session.run, session.stageProgress)
    const ferryScene = pendingFerryScene(session.run, session.stageProgress)
    const scene =
      causewayScene ??
      pressureScene ??
      ferryScene ??
      railScene ??
      signalScene ??
      ridgeScene ??
      waterwayScene ??
      finaleScene
    if (!scene) return

    this.view.closeDialog()
    this.signal.present(
      this.root,
      this.language,
      scene,
      causewayScene
        ? causewayLines(this.language, causewayScene)
        : pressureScene
          ? pressureLines(this.language, pressureScene)
          : ferryScene
            ? ferryLines(this.language, ferryScene)
            : railScene
              ? railLines(this.language, railScene)
              : signalScene
                ? signalLines(this.language, signalScene, !!session.run?.signalRecord)
                : ridgeScene
                  ? observatoryLines(this.language, ridgeScene)
                  : waterwayScene
                    ? waterwayLines(this.language, waterwayScene)
                    : finaleScene
                      ? finaleLines(this.language, finaleScene)
                      : [],
      session.run?.departure.profession ?? 'explorer',
      () => {
        session.completeCampaignScene(scene)
        this.render()
        if (
          session.run?.phase === 'won' &&
          !pendingCausewayScene(session.run, session.stageProgress) &&
          !pendingFerryScene(session.run, session.stageProgress) &&
          !pendingSignalScene(session.run, session.stageProgress) &&
          !pendingObservatoryScene(session.run, session.stageProgress) &&
          !pendingWaterwayScene(session.run, session.stageProgress) &&
          !pendingFinaleScene(session.run, session.stageProgress) &&
          !pendingRailScene(session.run, session.stageProgress)
        )
          this.view.showExpeditionDialog()
      },
    )
  }

  /** Guide real tool and skill inputs; progress follows accepted actions, not pretend clicks. */
  private renderCampaignLesson(): void {
    this.disposeCampaignLesson?.()
    this.disposeCampaignLesson = null
    this.root.querySelector('.campaign-lesson')?.remove()
    for (const element of this.root.querySelectorAll('.campaign-lesson-target'))
      element.classList.remove('campaign-lesson-target')

    if (!(this.session instanceof ExpeditionSession) || !this.session.campaignMode) return

    const session = this.session
    const run = session.run
    if (run?.causeway) {
      if (!run.causeway.lane && !this.bridgeLessonDismissed.has(run.floor))
        this.disposeCampaignLesson = mountCausewayLesson(this.root, run, this.language, () => {
          this.bridgeLessonDismissed.add(run.floor)
          this.render()
        })
      return
    }
    if (run?.convoy) {
      if (!this.convoyLessonDismissed.has(run.floor))
        this.disposeCampaignLesson = mountConvoyLesson(this.root, run, this.language, () => {
          this.convoyLessonDismissed.add(run.floor)
          this.render()
        })
      return
    }
    if (run?.pressure) {
      if (!this.riverLessonDismissed && !session.riverLessonComplete)
        this.disposeCampaignLesson = mountRiverLesson(this.root, run, this.language, () => {
          this.riverLessonDismissed = true
          this.render()
        })
      return
    }
    const step = session.campaignLesson
    if (!run || run.floor !== 1 || run.phase !== 'exploring' || step >= 4) return

    const panel = document.createElement('section')

    panel.className = 'campaign-lesson'
    panel.dataset['lessonStep'] = String(step)
    panel.setAttribute('aria-live', 'polite')

    const heading = document.createElement('strong')

    heading.textContent = message(this.language, 'campaign.lesson-title', { step: step + 1 })

    const text = document.createElement('p')
    const tool = run.probes > 0 ? 'probe' : run.scans > 0 ? 'scan' : 'skill'
    const availability = professionSkillAvailability(run)

    text.textContent =
      step === 0
        ? message(this.language, 'campaign.lesson-enter')
        : step === 1
          ? tool === 'skill'
            ? message(this.language, 'campaign.lesson-skill') +
              ' ' +
              professionSkillCopy(this.language, run.departure.profession).note
            : tool === 'probe'
              ? message(this.language, 'campaign.lesson-probe')
              : message(this.language, 'campaign.lesson-scan')
          : step === 2
            ? message(this.language, 'campaign.lesson-skill') +
              ' ' +
              professionSkillCopy(this.language, run.departure.profession).note +
              (availability !== 'ready'
                ? ' ' + professionSkillStatus(this.language, availability)
                : '')
            : message(this.language, 'campaign.lesson-open')
    panel.append(heading, text)

    const button = document.createElement('button')

    button.type = 'button'
    button.textContent =
      step === 0
        ? message(this.language, 'campaign.lesson-begin')
        : message(this.language, 'campaign.lesson-skip')
    button.addEventListener('click', () => {
      session.setCampaignLesson(step === 0 ? 1 : 4)
      this.render()
    })
    panel.append(button)

    const frame = this.root.querySelector<HTMLElement>('.variant-board-panel')
    const viewport = frame?.querySelector<HTMLElement>('.board-viewport')
    if (!frame || !viewport) return

    frame.classList.add('campaign-guide-frame')
    frame.append(panel)
    if (step === 1 || step === 2)
      this.root
        .querySelector(`[data-control="${step === 1 ? tool : 'skill'}"]`)
        ?.classList.add('campaign-lesson-target')

    const targets = run.game.cells.flatMap((cell, index) =>
      cell.visibility === 'hidden' &&
      !run.walls.includes(index) &&
      !run.confirmedMines.includes(index) &&
      (step === 1 ? !run.surveyedCells.includes(index) : run.surveyedCells.includes(index)) &&
      (step !== 3 || !!approachPath(run, index))
        ? [index]
        : [],
    )
    const width = run.game.config.width
    /** Rank legal teaching targets by visible walking distance from the current player. */
    const distance = (index: number) =>
      Math.abs((index % width) - (run.player % width)) +
      Math.abs(Math.floor(index / width) - Math.floor(run.player / width))

    targets.sort((a, b) => distance(a) - distance(b))
    if (step === 2 && availability !== 'ready') {
      const position = run.game.cells.findIndex(
        (cell, index) =>
          cell.visibility === 'revealed' &&
          index !== run.player &&
          !run.walls.includes(index) &&
          !!approachPath(run, index) &&
          professionSkillAvailability({ ...run, player: index }) === 'ready',
      )
      if (position >= 0) {
        this.root
          .querySelector(`[data-cell="${position}"]`)
          ?.classList.add('campaign-lesson-target')
        text.textContent += ' ' + message(this.language, 'campaign.lesson-move')
      }
    }

    if ((step === 1 || step === 3) && targets[0] !== undefined)
      this.root
        .querySelector(`[data-cell="${targets[0]}"]`)
        ?.classList.add('campaign-lesson-target')

    this.disposeCampaignLesson = mountAnchoredLesson(
      this.root,
      panel,
      '[data-cell].campaign-lesson-target',
    )
  }

  /** Apply expedition-only commands and choose feedback from the resulting phase. */
  private expedition(action: ExpeditionAction): void {
    if (!(this.session instanceof ExpeditionSession)) return

    const before = this.session.run
    const changed = this.session.dispatch(action)
    const after = this.session.run
    const cue = before && after ? cueForVitality(before, after) : null

    this.sounds.play(
      !changed
        ? 'blocked'
        : after?.phase === 'won'
          ? 'win'
          : (cue ?? (action.type === 'anchor' ? 'tide-anchor' : 'confirm')),
    )
  }

  /** Use the exact current position for bridge approaches; interrupted walks commit nothing. */
  private async performBridgeAction(action: ExpeditionAction): Promise<void> {
    if (!(this.session instanceof ExpeditionSession)) return
    const run = this.session.run
    if (!run?.causeway) return
    const path =
      action.type === 'bridge'
        ? causewaySpans(run).find((span) => span.from === action.from && span.to === action.to)
            ?.approach
        : action.type === 'bridge-pick'
          ? causewayPickupPath(run, action.board)
          : null
    if (!path) {
      this.sounds.play('blocked')
      return
    }
    const generation = ++this.walkGeneration
    this.moving = true
    this.input.cancelTools()
    try {
      const finished = await this.walk(path)
      if (finished && generation === this.walkGeneration && this.session.run === run) {
        this.expedition(action)
        this.bridgeChoosing = false
        this.bridgeSelection = null
      }
    } finally {
      if (generation === this.walkGeneration) {
        this.moving = false
        this.render()
      }
    }
  }

  /** Commit a river action, then animate the boat and passenger along that exact voyage. */
  private async performRiverAction(action: ExpeditionAction): Promise<void> {
    if (!(this.session instanceof ExpeditionSession)) return
    const before = this.session.run
    if (
      before?.pressure &&
      this.field?.mounted &&
      (action.type === 'reveal' || action.type === 'move') &&
      (!before.pressure.water.includes(action.index) || action.index === before.pressure.boat)
    ) {
      const route = approachPath(before, action.index)
      if (route) {
        const token = ++this.walkGeneration
        this.moving = true
        this.input.cancelTools()
        await this.walk(route.at(-1) === action.index ? route : [...route, action.index])
        if (token !== this.walkGeneration) return
        this.moving = false
      }
    }
    if ((!before?.pressure && !before?.convoy) || !this.session.dispatch(action)) {
      this.field?.interrupt()
      this.sounds.play('blocked')
      const hint = this.root.querySelector('.pressure-hint')
      if (hint && before?.pressure)
        hint.textContent = riverRejectionHint(this.language, before, action)
      return
    }
    const after = this.session.run
    if (!after) return
    if (action.type === 'convoy') this.convoyPlans.fill(0)
    if (before.player !== after.player) this.riverSelection = null
    const generation = ++this.walkGeneration
    this.moving = true
    this.turnPerformance = true
    this.input.cancelTools()
    this.sounds.play(
      cueForVitality(before, after) ?? (action.type === 'reveal' ? 'reveal' : 'navigate'),
    )
    this.render()
    try {
      if (this.field?.mounted) {
        if (after.convoy) await this.field.sail(after.convoy.voyages)
        else if (after.pressure && before.pressure && before.player !== after.player) {
          if (after.pressure.boat !== before.pressure.boat)
            await this.field.sail([{ path: after.pressure.voyage, pace: 1 }])
        }
      } else {
        await animatePressure(this.root, before, after)
        if (generation === this.walkGeneration) await animateConvoy(this.root, before, after)
      }
      if (generation === this.walkGeneration && after.encounter?.kind === 'keelcrab') {
        if (
          this.field?.mounted &&
          after.encounter.resolution &&
          before.encounter?.turn !== after.encounter.turn
        ) {
          await this.field.shift([], after.encounter.resolution.targets)
        } else if (!this.field?.mounted) await animateKeelcrab(this.root, before, after)
      }
    } finally {
      if (generation === this.walkGeneration) {
        this.moving = false
        this.turnPerformance = false
        this.render()
        if (!this.view.dialogOpen && ['reward', 'won', 'lost', 'retreated'].includes(after.phase))
          this.view.showExpeditionDialog()
      }
    }
  }

  /** Commit the turn before its interruptible performance so cancellation cannot duplicate actions. */
  private async performBattleTurn(): Promise<void> {
    if (!(this.session instanceof ExpeditionSession)) return

    const before = this.session.run
    if (!before || (before.encounter?.kind !== 'magnetic' && before.encounter?.kind !== 'tide'))
      return

    const changed = this.session.dispatch({ type: 'end-turn' })
    const after = this.session.run
    if (!changed || !after) return

    const generation = ++this.walkGeneration

    this.moving = true
    this.turnPerformance = true

    const forecast = before.encounter.kind === 'magnetic' ? before.encounter.forecast : null

    this.sounds.play(
      before.encounter.kind === 'tide' && before.encounter.turn % 3 === 0
        ? 'tide-wave'
        : forecast?.kind === 'charge' && before.encounter.turn >= forecast.resolvesOn
          ? 'magnet-charge'
          : forecast?.kind === 'field'
            ? forecast.polarity === 'pull'
              ? 'magnet-pull'
              : 'magnet-push'
            : 'confirm',
    )
    if (this.field?.mounted && after.encounter) {
      this.render()
      const e = after.encounter
      const wave =
        e.kind === 'tide' && before.encounter.kind === 'tide' && before.encounter.cycle !== e.cycle
      await this.field.shift(wave ? e.permutation : [], before.encounter.intent.targets)
    } else if (before.encounter.kind === 'tide') await this.view.tideTurn(before, after)
    else await this.view.magneticTurn(before, after)

    if (generation !== this.walkGeneration) return

    this.moving = false
    this.turnPerformance = false

    const cue = cueForVitality(before, after)
    if (cue) this.sounds.play(cue)

    this.render()
  }

  /** Give rejected purchases and accepted choices distinct audible feedback. */
  private result(changed: boolean): void {
    this.sounds.play(changed ? 'confirm' : 'blocked')
  }

  /** Bind one shell with its translated copy and typed language callback. */
  private createView(): VariantView {
    return new VariantView(
      this.root,
      this.language,
      this.session instanceof ExpeditionSession ? 'expedition' : 'twin',
      this.selectLanguage,
      this.feedback,
      (region) => {
        this.observed = region
        this.field?.hints(region, [])
      },
    )
  }

  /** Replace translated markup while preserving the same session and permanent preferences. */
  private readonly selectLanguage = (language: Language): void => {
    this.cancelMovement()
    this.language = language
    this.preferences.setPreference({ key: 'language', value: language })

    const url = new URL(location.href)

    url.searchParams.set('lang', language)
    history.replaceState(null, '', url)
    this.view.dispose()
    this.view = this.createView()
    this.render()
    if (!this.field?.mounted) this.view.focusLanguage()
    this.onLanguage(language)
    this.sounds.play('confirm')
  }
}
