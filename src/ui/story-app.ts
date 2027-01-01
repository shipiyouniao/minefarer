import { riverFinale } from '../game/white-sail.js'
import { riverLines } from './river-finale.js'
import { ferryStops, keelRoute } from '../game/old-ferry.js'
import { shipLog, dockLines, chooseBoat } from './ferry-story.js'
import { lastCart, tomaAtCamp, tomaWork } from '../game/post-cart.js'
import { cartOrder, confirmPass, tomaLine, decide } from './post-cart.js'
import { readyForValley, BASTION_GATE } from '../game/northwest-world.js'
import { steps } from '../game/countryside.js'
import { character } from '../game/adventurer.js'
import type { Contact } from '../types/wildlife.js'
import type { Score } from '../platform/score.js'
import { waters, hookAt } from '../game/pastimes.js'
import { label as tradeLabel } from './trade-copy.js'
import { workshopHere, workshop } from './workshop.js'
import { fish } from './fishing.js'
import { fightWild, beastLabel } from './wildlife.js'
import { bestiary } from './bestiary.js'
import { household } from './house.js'
import { hasCottage } from '../game/house.js'
import { openSlots } from './adventure-slots.js'
import { gearSheet } from './adventurer.js'
import { AdventureField } from './adventure-field.js'
import {
  counterName,
  counterRole,
  townDirectory,
  residence,
  conversation,
  memento,
} from './town.js'
import { neighbors, keeperName, smallTalk } from './neighbors.js'
import { counterAt, buildings } from '../game/towns.js'
import type { Counter } from '../types/town.js'
import { isRegionalCamp } from '../game/regional-camps.js'
import { WorldField } from './world-field.js'
import { announceLoot, travelNote } from './travel-overlay.js'
import { roadReason } from './world-objectives.js'
import { worldSceneName } from './world-copy.js'
import { width as worldWidth } from '../game/wild-country.js'
import { STORY_ATLAS_SCENES } from '../game/story-atlas.js'
import type { PlaceId } from '../types/countryside.js'
import { variantCopy } from './variant-copy.js'
import { mountBoardViewport, followTile } from './board-viewport.js'
import { pendingCausewayScene } from '../game/causeway-story.js'
import { causewayLines } from './causeway-view.js'
import { pendingPressureScene } from '../game/pressure-story.js'
import { wreckLines } from './wreck-copy.js'
import { pressureLines } from './pressure-copy.js'
import { pendingFerryScene } from '../game/ferry-story.js'
import { ferryLines } from './ferry-copy.js'
import { flyCampReward } from './camp-reward.js'
import { RecollectionApp } from './recollection-app.js'
import { RecollectionSession } from '../application/recollection-session.js'
import { browserRuntime } from '../platform/browser.js'
import { regionalCamp, campResidents, RECOLLECTION_LANTERN_CELL } from '../game/regional-camps.js'
import { regionalLines } from './reedhaven-story.js'
import type { RegionalPerformanceId } from '../types/recollection.js'
import { pendingRailScene, TOMA_CAMP_CELL } from '../game/rail-story.js'
import { railLines } from './rail-copy.js'
import { campaignProgress } from '../game/campaign-catalog.js'
import { clueIsolated } from '../game/clue-isolation.js'
import { storyAtlasUnlocked, storyAtlasIndex } from '../game/story-atlas.js'
import { pendingFinaleScene } from '../game/chapter-finale.js'
import { finaleLines } from './finale-copy.js'
import { SceneTransition } from './scene-transition.js'
import { NIA_CAMP_CELL, pendingSignalScene } from '../game/signal-story.js'
import { pendingObservatoryScene } from '../game/observatory-story.js'
import { pendingWaterwayScene } from '../game/waterway-story.js'
import { waterwayLines } from './waterway-copy.js'
import { observatoryLines } from './observatory-copy.js'
import { SignalPerformance } from './signal-performance.js'
import { message } from '../i18n.js'
import { storyTaskName, storyTaskScene, valleyNotice } from './story-quests.js'
import { CampSession } from '../application/camp-session.js'
import { StorySession } from '../application/story-session.js'
import { buildStoryBoard, storyChord, storyPath } from '../game/story.js'
import type { VariantRepository } from '../persistence/variant-repository.js'
import type { SoundEffects } from '../types/audio.js'
import type { CampScreen } from '../types/camp-navigation.js'
import type { Language } from '../types/localization.js'
import type { GameRepository } from '../types/storage.js'
import type { StoryFeedback, StoryHold, StoryViewState } from '../types/story.js'
import type { MountedGame } from '../types/variants.js'
import { BoardRightClick } from './board-right-click.js'
import { navigateCamp, shopItems } from './camp-navigation.js'
import { LanguageMenu } from './language-menu.js'
import { storyTemplate } from './story-template.js'
import { mountStoryLesson } from './story-lesson.js'
import { StoryPerformance } from './story-performance.js'
import { StoryMapControls } from './story-map-controls.js'
import { storyDialogueEvent } from '../game/story-events.js'
import { TitleMenu } from './title-menu.js'
import { parseVariantCommand } from './variant-input.js'

/** Coordinate scene rules, shared camp services and gesture-safe chibi movement. */
export class StoryApp implements MountedGame {
  private readonly field: AdventureField
  private readonly world = new WorldField()
  private readonly root: HTMLElement
  private readonly session: StorySession
  private readonly repository: VariantRepository
  private readonly preferences: GameRepository
  private readonly sounds: SoundEffects
  private readonly onLanguage: (language: Language) => void
  private combatText: ((language: Language) => void) | null = null
  private language: Language
  private recollection: RecollectionApp | null = null
  private releaseBoard?: () => void
  private enlarged = false
  private service: CampScreen | null = null
  private conversation: 'guide' | 'road' | null = null
  private flagMode = false
  private inspected: number | null = null
  private feedback: StoryFeedback = 'none'
  private readonly listeners = new AbortController()
  private readonly rightClick: BoardRightClick
  private readonly performance: StoryPerformance
  private readonly signal: SignalPerformance
  private languageMenu: LanguageMenu | null = null
  private titleMenu: TitleMenu | null = null
  private hold: StoryHold | null = null
  private suppressClickUntil = 0
  private animation: Animation | null = null
  private generation = 0
  private readonly visits = new Map<PlaceId, number>()
  private arrival: PlaceId | null = null
  private arrivalTimer: ReturnType<typeof setTimeout> | null = null
  private lanternOnLoad = false
  private mapNotice: ReturnType<typeof setTimeout> | null = null
  private idleSteps = 0
  private natureTimer: ReturnType<typeof setInterval> | null = null
  private alertTimer: ReturnType<typeof setInterval> | undefined
  private charging = false
  private moving = false
  private selectedTask: NonNullable<StoryViewState['selectedTask']> | null = null
  private panel: 'tasks' | 'map' | null = null
  private mapLevel: NonNullable<StoryViewState['mapLevel']> = 'local'
  private mapScene = storyAtlasIndex('camp')
  private mapLegend = false
  private readonly mapControls = new StoryMapControls()
  private readonly transition = new SceneTransition()
  private touchInput = matchMedia('(pointer: coarse)').matches
  private questTimer: ReturnType<typeof setTimeout> | null = null
  private disposeLesson: (() => void) | null = null

  /** Restore the active scene and any unfinished dialogue. */
  constructor(
    root: HTMLElement,
    repository: VariantRepository,
    preferences: GameRepository,
    language: Language,
    sounds: SoundEffects,
    score: Score,
    onLanguage: (language: Language) => void,
    openLantern = false,
  ) {
    this.root = root
    this.repository = repository
    this.preferences = preferences
    this.language = language
    this.sounds = sounds
    this.signal = new SignalPerformance(sounds)
    this.onLanguage = onLanguage
    this.session = new StorySession(new CampSession(repository))
    this.performance = new StoryPerformance(
      root,
      sounds,
      this.session.run?.floor === 0 &&
        !this.session.run.inspected &&
        !this.session.camp.story.dialogue?.active &&
        !this.session.camp.story.dialogue?.completed.includes('wake'),
    )
    this.rightClick = new BoardRightClick(root, (cell) => {
      void this.activate(Number(cell.dataset['storyCell']), true)
    })

    const options = { signal: this.listeners.signal }

    root.addEventListener('click', this.click, options)
    root.addEventListener('keydown', this.key, options)
    root.addEventListener('pointerdown', this.down, options)
    root.addEventListener('pointermove', this.move, options)
    window.addEventListener('pointerup', this.release, options)
    window.addEventListener('pointercancel', this.release, options)
    root.addEventListener('contextmenu', this.context, options)
    window.addEventListener('blur', this.cancelHold, options)
    this.field = new AdventureField(
      root,
      language,
      sounds,
      score,
      this.selectLanguage,
      (i, alt) => {
        void this.explore(i, alt || this.flagMode)
      },
      () =>
        this.performance.busy ||
        !!this.panel ||
        !!this.service ||
        !!this.recollection ||
        !!this.root.querySelector('dialog[open]'),
      () => {
        if (this.field.flat) {
          this.render()
        } else {
          this.performance.present(this.snapshot())
          this.disposeLesson?.()
          this.disposeLesson = mountStoryLesson(this.root, this.snapshot())
        }
        if (this.lanternOnLoad) {
          this.lanternOnLoad = false
          this.openRecollection()
        }
      },
      repository.slots ? (l) => openSlots(root, l, repository) : undefined,
    )
    this.render()
    this.lanternOnLoad = openLantern
    this.natureTimer = setInterval(() => this.advanceWildlife(), 2200)
  }

  /** Cancel presentation only; accepted movement was already checkpointed by the session. */
  dispose(): void {
    if (this.mapNotice) clearTimeout(this.mapNotice)
    if (this.natureTimer) clearInterval(this.natureTimer)
    clearInterval(this.alertTimer)
    if (this.arrivalTimer) clearTimeout(this.arrivalTimer)
    this.field.dispose()
    this.releaseBoard?.()
    this.recollection?.dispose()
    this.disposeLesson?.()
    this.transition.cancel()
    this.mapControls.dispose()
    this.generation++
    if (this.questTimer) clearTimeout(this.questTimer)

    this.animation?.cancel()
    this.cancelHold()
    this.performance.dispose()
    this.signal.dispose()
    this.listeners.abort()
    this.rightClick.dispose()
    this.languageMenu?.dispose()
    this.titleMenu?.dispose()
    this.sounds.dispose()
  }

  /** Assemble a coherent view from scene progress and the current shared wallet/loadout. */
  private snapshot(): StoryViewState {
    const run = this.session.run
    const view = this.session.camp.snapshot()
    const { progress, campaign } = view
    const board = run?.board ?? buildStoryBoard(regionalCamp(progress.campId).scene)
    const saved = campResidents(
      progress,
      campaignProgress(campaign, 'tower-relay').cleared,
    ).includes(progress.campPosition)
      ? board.entrance
      : progress.campPosition

    return {
      panel: this.panel,
      selectedTask: this.selectedTask,
      mapLevel: this.mapLevel,
      mapScene: this.mapScene,
      mapLegend: this.mapLegend,
      touchInput: this.touchInput,
      language: this.language,
      run,
      board,
      player: run?.player ?? (board.walls.includes(saved) ? board.entrance : saved),
      ...view,
      service: this.service,
      conversation: this.conversation,
      campaignCleared: campaignProgress(campaign, 'tower-galleries').cleared,
      flagMode: this.flagMode,
      inspected:
        run?.practicedFlag && !run.practicedReveal
          ? (board.scene.safeClue ?? this.inspected)
          : this.inspected,
      feedback: this.feedback,
      sound: this.sounds.enabled,
      storageAvailable: this.repository.available && !this.root.hasAttribute('data-guest'),
    }
  }

  /** Preserve keyboard focus without scrolling when stable scene markup is refreshed. */
  private render(): void {
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const cell = active?.dataset['storyCell']
    const control = active?.dataset['storyAction']
    const toward = active?.dataset['toward']
    const direction = active?.dataset['direction']
    const task = active?.dataset['task']
    const banner = this.root.querySelector('.story-quest-reveal')
    const pickups = this.root.querySelector('.field-pickups')
    const region = this.root.querySelector('.region-arrival')
    const expanded = [...this.root.querySelectorAll<HTMLDetailsElement>('.story-quest[open]')].map(
      (details) => ({
        id: details.dataset['task'],
        panel: !!details.closest('.story-quest-panel'),
      }),
    )

    this.languageMenu?.dispose()
    this.titleMenu?.dispose()
    this.disposeLesson?.()
    this.disposeLesson = null
    document.documentElement.lang = this.language === 'zh' ? 'zh-CN' : this.language
    document.title = 'Minefarer'

    let state = this.snapshot()
    const dialogue = storyDialogueEvent(state)
    if (dialogue && state.progress.dialogue?.active?.id !== dialogue) {
      this.session.checkpointDialogue(dialogue, 0)
      state = this.snapshot()
    }

    this.recollection?.dispose()
    this.recollection = null
    const old = this.root.querySelector('.story-viewport')
    const offset = [old?.scrollLeft ?? 0, old?.scrollTop ?? 0]
    const previous = old?.querySelector<HTMLElement>('.story-traveler')?.dataset['player']
    const same =
      this.root.querySelector<HTMLElement>('.story-main')?.dataset['storyScene'] ===
      state.board.scene.id
    this.releaseBoard?.()
    this.root.innerHTML = storyTemplate(state, this.field.flat)
    const stage = this.root.querySelector<HTMLElement>('.story-stage')!
    const viewport = stage.querySelector<HTMLElement>('.story-viewport')!
    const zoom = stage.querySelector<HTMLButtonElement>('[data-control="zoom"]')!
    /** Keep the player's current shore in view while changing scale. */
    const scale = (): void => {
      stage.classList.toggle('enlarged-boards', this.enlarged)
      const label = this.enlarged ? variantCopy(this.language).fit : variantCopy(this.language).zoom
      zoom.title = label
      zoom.setAttribute('aria-pressed', String(this.enlarged))
      zoom.setAttribute('aria-label', label)
      zoom.querySelector('span')!.textContent = this.enlarged ? '−' : '+'
    }
    scale()
    this.releaseBoard = mountBoardViewport(this.root)
    if (same && old) viewport.scrollTo(offset[0]!, offset[1]!)
    const traveler = viewport.querySelector<HTMLElement>('.story-traveler')
    if (!same || previous !== String(state.player)) followTile(traveler, !same)
    zoom.addEventListener('click', (event) => {
      event.stopPropagation()
      this.enlarged = !this.enlarged
      scale()
      followTile(traveler, true)
    })
    const facility = this.root.querySelector<HTMLDialogElement>('dialog.camp-facility')
    facility?.showModal()
    facility?.addEventListener(
      'cancel',
      (event) => {
        event.preventDefault()
        this.service = null
        this.render()
      },
      { once: true },
    )
    if (banner) this.root.append(banner)
    if (pickups) this.root.append(pickups)
    if (region) this.root.append(region)

    for (const details of this.root.querySelectorAll<HTMLDetailsElement>('.story-quest'))
      details.open = expanded.some(
        (entry) =>
          entry.id === details.dataset['task'] &&
          entry.panel === !!details.closest('.story-quest-panel'),
      )

    this.field.mount(stage, this.world.project(state, this.root), this.language)
    this.mountDiscovery(stage, state)
    if (!this.field.pending) this.performance.present(state)
    this.mapControls.mount(this.root)

    const picker = this.root.querySelector<HTMLElement>('.language-picker')!

    this.languageMenu = new LanguageMenu(picker, this.selectLanguage, (cue) =>
      this.sounds.play(cue),
    )

    const titles = this.root.querySelector<HTMLElement>('.title-cabinet')

    this.titleMenu = titles ? new TitleMenu(titles, (cue) => this.sounds.play(cue)) : null
    if (toward || direction)
      this.root
        .querySelector<HTMLElement>(
          toward ? `[data-toward="${toward}"]` : `[data-direction="${direction}"]`,
        )
        ?.focus({ preventScroll: true })
    else if (cell !== undefined) this.focusCell(Number(cell))
    else if (control)
      this.root
        .querySelector<HTMLElement>(
          `[data-story-action="${control}"]${task ? `[data-task="${task}"]` : ''}`,
        )
        ?.focus({ preventScroll: true })

    const firstStage = campaignProgress(state.campaign, 'tower-galleries')
    if (
      state.board.scene.id === 'tower-landing' &&
      firstStage.cleared &&
      !firstStage.scenes.includes('tower-response') &&
      !campaignProgress(state.campaign, 'tower-relay').cleared &&
      !this.root.querySelector('dialog[open]')
    ) {
      this.signal.show(
        this.root,
        this.language,
        'tower-response',
        false,
        state.loadout.profession,
        () => {
          this.session.camp.completeStageScene('tower-galleries', 'tower-response')
          this.render()
        },
      )
    }

    if (
      firstStage.cleared &&
      !firstStage.scenes.includes('quarry-rumor') &&
      !campaignProgress(state.campaign, 'quarry-rescue').cleared &&
      ['tower-landing', 'camp', 'quarry-yard'].includes(state.board.scene.id) &&
      !this.root.querySelector('dialog[open]')
    ) {
      this.signal.show(
        this.root,
        this.language,
        'quarry-rumor',
        false,
        state.loadout.profession,
        () => {
          this.session.camp.completeStageScene('tower-galleries', 'quarry-rumor')
          this.render()
        },
      )
    }
    for (const id of ['waterwheel', 'white-sail'] as const) {
      const ending = riverFinale(null, campaignProgress(state.campaign, id))
      if (ending && !this.root.querySelector('dialog[open]')) {
        this.signal.present(
          this.root,
          this.language,
          ending,
          riverLines(this.language, ending),
          state.loadout.profession,
          () => {
            this.session.camp.completeStageScene(id, ending)
            this.session.camp.acceptDiscoveredRoutes()
            this.render()
          },
        )
        return
      }
    }
    const completedLane = campaignProgress(state.campaign, 'borrowed-lane').cleared
    const bridgeStage = completedLane ? 'borrowed-lane' : 'broken-causeway'
    const causewayScene = pendingCausewayScene(null, campaignProgress(state.campaign, bridgeStage))
    if (causewayScene && !this.root.querySelector('dialog[open]')) {
      this.signal.present(
        this.root,
        this.language,
        causewayScene,
        causewayLines(this.language, causewayScene),
        state.loadout.profession,
        () => {
          this.session.camp.completeStageScene(bridgeStage, causewayScene)
          this.session.camp.acceptDiscoveredRoutes()
          this.render()
        },
      )
      return
    }
    const pressureScene = pendingPressureScene(
      null,
      campaignProgress(state.campaign, 'pressure-cove'),
    )
    if (pressureScene && !this.root.querySelector('dialog[open]'))
      this.signal.present(
        this.root,
        this.language,
        pressureScene,
        pressureLines(this.language, pressureScene),
        state.loadout.profession,
        () => {
          this.session.camp.completeStageScene('pressure-cove', pressureScene)
          this.render()
        },
      )
    const ferryScene = pendingFerryScene(null, campaignProgress(state.campaign, 'reed-channels'))
    const pressureProgress = campaignProgress(state.campaign, 'pressure-cove')
    if (
      !pressureScene &&
      pressureProgress.cleared &&
      !pressureProgress.scenes.includes('wreck-rumor') &&
      state.board.scene.id === 'old-ferry' &&
      !this.root.querySelector('dialog[open]')
    )
      this.signal.present(
        this.root,
        this.language,
        'wreck-rumor',
        wreckLines(this.language, 'wreck-rumor'),
        state.loadout.profession,
        () => {
          this.session.camp.acceptWreckRumor()
          this.render()
        },
      )
    const wreck = campaignProgress(state.campaign, 'wreck-harbor')
    if (
      wreck.cleared &&
      !wreck.scenes.includes('wreck-end') &&
      !this.root.querySelector('dialog[open]')
    )
      this.signal.present(
        this.root,
        this.language,
        'wreck-end',
        wreckLines(this.language, 'wreck-end', state.progress.facts?.includes('ferry-sold')),
        state.loadout.profession,
        () => {
          this.session.camp.completeStageScene('wreck-harbor', 'wreck-end')
          this.render()
        },
      )
    if (ferryScene && !this.root.querySelector('dialog[open]'))
      this.signal.present(
        this.root,
        this.language,
        ferryScene,
        ferryLines(this.language, ferryScene),
        state.loadout.profession,
        () => {
          this.session.camp.completeStageScene('reed-channels', ferryScene)
          this.render()
        },
      )

    const railScene = pendingRailScene(null, campaignProgress(state.campaign, 'quarry-rescue'))
    if (railScene && !this.root.querySelector('dialog[open]'))
      this.signal.present(
        this.root,
        this.language,
        railScene,
        railLines(this.language, railScene),
        state.loadout.profession,
        () => {
          this.session.camp.completeStageScene('quarry-rescue', railScene)
          this.render()
        },
      )

    for (const id of ['tower-control', 'northwest-bastion'] as const) {
      const progress = campaignProgress(state.campaign, id)
      const scene =
        pendingFinaleScene(null, progress) ??
        (state.board.scene.id === 'camp' &&
        id === 'northwest-bastion' &&
        progress.cleared &&
        !progress.scenes.includes('chapter-camp')
          ? 'chapter-camp'
          : null)
      if (scene && !this.root.querySelector('dialog[open]'))
        this.signal.present(
          this.root,
          this.language,
          scene,
          finaleLines(this.language, scene),
          state.loadout.profession,
          () => {
            this.session.camp.completeStageScene(id, scene)
            this.render()
          },
        )
    }

    const waterwayScene = pendingWaterwayScene(
      null,
      campaignProgress(state.campaign, 'old-waterway'),
    )
    if (waterwayScene && !this.root.querySelector('dialog[open]'))
      this.signal.present(
        this.root,
        this.language,
        waterwayScene,
        waterwayLines(this.language, waterwayScene),
        state.loadout.profession,
        () => {
          this.session.camp.completeWaterwayScene(waterwayScene)
          this.render()
        },
      )

    const observatory = campaignProgress(state.campaign, 'ridge-observatory')
    const ridgeScene = pendingObservatoryScene(null, observatory)
    if (ridgeScene && !this.root.querySelector('dialog[open]'))
      this.signal.present(
        this.root,
        this.language,
        ridgeScene,
        observatoryLines(this.language, ridgeScene),
        state.loadout.profession,
        () => {
          this.session.camp.completeObservatoryScene(ridgeScene)
          this.render()
        },
      )

    const rescue = campaignProgress(state.campaign, 'tower-relay')
    if (pendingSignalScene(null, rescue) === 'rescued' && !this.root.querySelector('dialog[open]'))
      this.signal.show(
        this.root,
        this.language,
        'rescued',
        rescue.recordSaved,
        state.loadout.profession,
        () => {
          this.session.camp.completeSignalRescue()
          this.render()
        },
      )

    if (
      state.board.scene.id === 'reed-camp' &&
      !state.progress.facts?.includes('reed-camp-settled') &&
      !this.root.querySelector('dialog[open]')
    )
      this.presentRegional('reed-arrival')

    if (
      state.board.scene.id === 'reed-camp' &&
      state.progress.facts?.includes('reed-camp-settled') &&
      !state.progress.facts?.includes('ferry-lead') &&
      !this.root.querySelector('dialog[open]')
    )
      this.presentRegional('ferry-lead')

    this.disposeLesson = mountStoryLesson(this.root, state)
    if (this.arrival && !this.root.querySelector('dialog[open]')) this.announceArrival(this.arrival)
  }

  /** Regional exchanges reuse the voiced cast; only physically reached facilities grant access. */
  private presentRegional(scene: RegionalPerformanceId): void {
    this.signal.present(
      this.root,
      this.language,
      scene,
      regionalLines(this.language, scene, this.session.camp.story),
      this.session.camp.loadout.profession,
      () => {
        this.session.completeRegionalScene(scene)
        this.render()
        if (scene === 'recollection-light') this.openRecollection()
      },
    )
  }

  /** Keep the camp board mounted while the lantern owns a single facility dialog. */
  private openRecollection(): void {
    if (this.recollection || this.session.run) return
    const session = new RecollectionSession(this.repository, browserRuntime)
    if (!session.available) return
    const dialog = document.createElement('dialog')
    dialog.className = 'camp-facility recollection-facility'
    this.root.append(dialog)
    this.recollection = new RecollectionApp(
      dialog,
      session,
      this.preferences,
      this.language,
      this.sounds,
      () => {
        this.recollection?.dispose()
        this.recollection = null
        dialog.close()
        dialog.remove()
        this.render()
        this.focusCell(this.snapshot().player)
      },
    )
    dialog.showModal()
  }

  /** Route finite service commands through the existing catalogs and shared camp operations. */
  private campCommand(value: string): void {
    if (this.session.run) return

    const command = parseVariantCommand(value)
    if (!command) return

    const scrollTop = this.root.querySelector('.camp-content')?.scrollTop ?? 0
    const source = this.root.querySelector(`[data-control="${value}"]`)?.getBoundingClientRect()
    const camp = this.session.camp
    const loadout = camp.loadout
    let changed = true
    switch (command.type) {
      case 'equipment-item':
        if (this.service?.page !== 'equipment') return
        this.service = navigateCamp(this.service, command)
        break
      case 'shop-category':
      case 'shop-item':
        if (this.service?.page !== 'shop') return
        this.service = navigateCamp(
          this.service ?? { page: 'shop', category: 'all', selected: 'surveyor' },
          command,
        )
        break
      case 'upgrade':
        changed = camp.purchase(command.value)
        break
      case 'claim-milestone':
        changed = camp.claim(command.value)
        break
      case 'equip-title':
        changed = camp.title(command.value)
        break
      case 'profession':
        changed = camp.selectLoadout({ profession: command.value, equipment: loadout.equipment })
        if (!changed)
          changed = camp.selectLoadout({
            profession: command.value,
            equipment: loadout.equipment.filter((item) => item !== 'guard'),
          })
        break
      case 'equipment':
        if (this.service?.page === 'equipment')
          this.service = { ...this.service, equipmentSelected: command.value }
        changed = camp.selectLoadout({
          ...loadout,
          equipment: loadout.equipment.includes(command.value)
            ? loadout.equipment.filter((item) => item !== command.value)
            : [...loadout.equipment, command.value],
        })
        break
      default:
        return
    }

    this.sounds.play(changed ? 'confirm' : 'blocked')
    this.render()

    const content = this.root.querySelector('.camp-content')
    if (content) content.scrollTop = scrollTop
    if (changed && command.type === 'claim-milestone' && source) flyCampReward(this.root, source)

    const focus = this.root.querySelector<HTMLElement>(`[data-control="${value}"]`)
    if (focus && !(focus instanceof HTMLButtonElement && focus.disabled))
      focus.focus({ preventScroll: true })

    if (command.type === 'shop-item' || command.type === 'equipment-item')
      this.root
        .querySelector('.shop-detail, .loadout-detail')
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  /** Pause while the game is in the background, in a story beat, or resolving a committed step. */
  private advanceWildlife(): void {
    if (
      this.charging ||
      document.hidden ||
      !document.hasFocus() ||
      this.field.pending ||
      this.session.run?.phase === 'fallen' ||
      !this.field.active ||
      this.moving ||
      this.panel ||
      this.service ||
      this.recollection ||
      this.performance.busy ||
      this.root.querySelector('dialog[open]') ||
      !this.world.terrain.world ||
      !this.world.wildlife.members.length
    )
      return
    const animals = this.world.wander((i) => this.field.inView(i))
    const shots = this.world.defendTown()
    if (shots.some((s) => s.animal === this.world.alertId)) this.clearThreat()
    const changed =
      this.world.terrain.world?.region === 'reed-camp' ? this.world.mature(Date.now()) : []
    if (shots.length) {
      this.field.volley(shots)
      if (shots.some((s) => this.field.inView(s.post))) this.sounds.play('damage')
      this.session.saveTrail(this.world.exploration.checkpoint())
    }
    this.field.populate(shots.length ? this.world.present() : animals, changed)
    // Walking, combat and scene changes already checkpoint the live population.
    // Checkpoint idle roaming less often to avoid re-decoding a full campaign on every step.
    if (++this.idleSteps % 6 === 0) this.session.saveTrail(this.world.exploration.checkpoint())
    this.refreshTracks()
    if (this.session.run?.floor === 0 && !this.session.run.practicedReveal) return
    if (this.world.alertId === null) {
      const contact = this.world.hunt(0)
      if (contact) this.noticeThreat(contact)
    }
  }
  /** Give the traveler a visible reaction window. Recheck actual footing before the rush. */
  private noticeThreat(contact: Contact): void {
    const id = contact.animal.id
    this.world.alertId = id
    this.field.populate(this.world.present())
    this.refreshTracks()
    let left = 1450
    let last = performance.now()
    let rush: Contact | null = null
    this.alertTimer = setInterval(() => {
      const now = performance.now()
      const elapsed = Math.min(150, now - last)
      last = now
      if (
        document.hidden ||
        !document.hasFocus() ||
        this.panel ||
        this.service ||
        this.recollection ||
        this.performance.busy ||
        this.root.querySelector('dialog[open]')
      )
        return
      left -= elapsed
      if (this.moving) return
      if (left > 0 && rush) return
      const next = this.world.hunt(0, this.world.exploration.position, id)
      if (!next || this.session.run?.phase === 'fallen') {
        this.clearThreat()
        this.field.populate(this.world.present())
        this.refreshTracks()
        return
      }
      if (left > 0) return
      if (!rush && this.field.active && next.route.length > 1) {
        left = 180 + (next.route.length - 1) * 135
        rush = { ...next, chargeMs: left }
        this.charging = true
        this.field.clash(rush, () => {})
        return
      }
      this.beginFight(rush ?? next)
    }, 50)
  }
  /** A deliberate first strike or successful escape cancels any pending attack. */
  private clearThreat(): void {
    clearInterval(this.alertTimer)
    this.world.alertId = null
    if (this.charging) this.field.clash(null)
    this.charging = false
  }
  /** Engagement starts in place and leaves the world camera intact. */
  private beginFight(contact: Contact): void {
    this.charging = false
    this.clearThreat()
    this.combatText = fightWild(
      this.root,
      this.language,
      contact,
      this.world,
      this.session,
      this.field,
      this.sounds,
      this.listeners.signal,
      () => {
        this.combatText = null
        if (!this.listeners.signal.aborted) this.render()
      },
    )
  }
  /** A canceled walk must never engage the old enemy or resolve the abandoned remote action. */
  private async meetThreat(path: readonly number[], contact: Contact): Promise<void> {
    const token = ++this.generation
    this.moving = true
    await this.field.walk(path)
    if (token !== this.generation) return
    this.moving = false
    const trail = this.world.exploration
    trail.position = path.at(-1)!
    for (const n of path) if (trail.safe(n)) trail.survey(n)
    this.session.saveTrail(trail.checkpoint())
    this.feedback = 'none'
    this.render()
    this.noticeThreat(contact)
  }

  /** Bind keyboard actions by stable identity even after a creature moves. */
  private refreshTracks(): void {
    const stage = this.root.querySelector<HTMLElement>('.story-stage')
    if (!stage) return
    const animals = this.world.terrain.world!.animals
    for (const old of stage.querySelectorAll<HTMLElement>('.wild-track'))
      if (!animals.some((a) => String(a.id) === old.dataset['animal'])) old.remove()
    for (const a of animals) {
      let spot = stage.querySelector<HTMLButtonElement>('[data-animal="' + a.id + '"]')
      if (!spot) {
        spot = document.createElement('button')
        spot.className = 'wild-track'
        spot.dataset['animal'] = String(a.id)
        spot.textContent = beastLabel(this.language, a)
        spot.setAttribute(
          'aria-label',
          message(this.language, 'field.track') + ' · ' + spot.textContent,
        )
        spot.onclick = () => {
          const current = this.world.terrain.world?.animals.find((d) => d.id === a.id)
          if (current) void this.explore(current.position, false)
        }
        stage.append(spot)
      }
      spot.dataset['at'] = String(a.position)
      spot.toggleAttribute('data-alert', a.id === this.world.alertId)
    }
  }
  /** Show contextual directions only when a challenge is actually nearby. */
  private mountDiscovery(stage: HTMLElement, state: StoryViewState): void {
    const trail = this.world.exploration
    const i = trail.position ?? this.world.global(state.player)
    const city = state.board.scene.id
    const notebook = document.createElement('button')
    notebook.className = 'traveler-sheet'
    notebook.setAttribute('aria-label', message(state.language, 'field.gear'))
    notebook.title = message(state.language, 'field.gear')
    notebook.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 6V4q0-2 4-2t4 2v2M5 8q0-3 7-3t7 3l2 11q0 3-4 3H7q-4 0-4-3Z"/><path d="M4 11q8 6 16 0m-8 2v4M8 21v-5m8 5v-5"/></svg>`
    notebook.onclick = () => this.openGear(false)
    const book = document.createElement('button')
    book.className = 'bestiary-control'
    book.title = message(state.language, 'field.codex')
    book.setAttribute('aria-label', book.title)
    book.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H6a3 3 0 0 1 0-6h13V3H6a3 3 0 0 0-3 3v12m15-3v6M7 18h9"/><path d="M9 12q0-4 2.5-4t2.5 4z" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r=".65"/><circle cx="11.5" cy="6" r=".65"/><circle cx="15" cy="8" r=".65"/></svg>'
    book.onclick = () => {
      if (this.panel || this.root.querySelector('dialog[open]')) return
      bestiary(this.root, state.language, state.progress.hero, this.field, state.camp.milestones)
    }
    stage.querySelector('.field-tools')!.prepend(notebook, book)
    const footsteps = document.createElement('div')
    footsteps.className = 'field-steps'
    footsteps.dataset['position'] = String(i)
    if (trail.position !== null) footsteps.dataset['outside'] = ''
    for (const [delta, arrow] of [
      [-worldWidth, '↑'],
      [-1, '←'],
      [1, '→'],
      [worldWidth, '↓'],
    ] as const) {
      const at = i + delta
      const step = document.createElement('button')
      step.textContent = arrow
      step.dataset['direction'] = String(delta)
      step.dataset['footstep'] = String(at)
      step.setAttribute('aria-label', message(state.language, 'field.footstep') + ' ' + arrow)
      step.onclick = () => {
        void this.explore(at, false)
      }
      footsteps.append(step)
    }
    for (const path of this.world.paths) {
      /** Prefer the nearest section of a known road, including when walking off the path. */
      const distance = (p: number) =>
        Math.abs((p % worldWidth) - (i % worldWidth)) +
        Math.abs(Math.floor(p / worldWidth) - Math.floor(i / worldWidth))
      const nearest = path.path.reduce((a, b) => (distance(a) < distance(b) ? a : b))
      if (distance(nearest) > 5) continue
      const at = path.path
        .slice(path.path.indexOf(nearest), path.path.indexOf(nearest) + 8)
        .reverse()
        .find((n) => !this.world.land.cells[n]?.place && this.world.exploration.safe(n))
      if (at === undefined || at === i || footsteps.querySelector('[data-footstep="' + at + '"]'))
        continue
      const step = document.createElement('button')
      step.textContent = '↝ ' + worldSceneName(state.language, path.to)
      step.dataset['footstep'] = String(at)
      step.dataset['toward'] = path.to
      step.onclick = () => {
        void this.explore(at, false)
      }
      footsteps.append(step)
    }
    stage.append(footsteps)
    this.refreshTracks()
    const water = waters.find((s) => s.cell === i)
    if (water) {
      const dock = document.createElement('div'),
        cast = document.createElement('button')
      dock.className = 'city-actions cast-actions'
      cast.dataset['cast'] = water.id
      cast.textContent =
        message(state.language, 'field.fishing') + ' · ' + tradeLabel(state.language, water.id)
      cast.onclick = () => this.angling(i)
      dock.append(cast)
      stage.append(dock)
    }
    if (isRegionalCamp(city)) {
      const actions = document.createElement('div')
      actions.className = 'city-actions'
      const directory = document.createElement('button')
      directory.textContent = message(state.language, 'field.district')
      directory.dataset['district'] = city
      directory.onclick = () => {
        if (this.panel) return
        townDirectory(this.root, this.language, city, (shop) => {
          void this.explore(shop.door, false)
        })
      }
      if (!water) actions.append(directory)
      if (!this.world.land.cells[i]?.plot?.shop) {
        for (const [id, person] of neighbors(this.language).entries()) {
          const button = document.createElement('button')
          if (
            this.world.land.cells[person.routine[0] + worldWidth * person.routine[1]]?.plot
              ?.city !== city
          )
            continue
          button.dataset['neighbor'] = String(id)
          button.textContent = message(this.language, 'field.speak') + ' · ' + person.name
          button.onclick = () => void this.explore({ neighbor: id }, false)
          footsteps.append(button)
        }
      }
      const shop = this.world.land.cells[i]?.plot?.shop
      if (shop?.inside.has(i)) {
        if (shop.trade === 'cottage' && hasCottage(state.progress)) {
          for (const action of ['cottage', 'garden'] as const) {
            const b = document.createElement('button')
            b.textContent =
              action === 'cottage'
                ? message(this.language, 'field.furnish')
                : message(this.language, 'field.garden')
            b.dataset['house'] = action
            b.onclick = () => this.house(action)
            actions.append(b)
          }
        }
        if (shop.chest !== undefined && !trail.opened.has(shop.chest)) {
          const b = document.createElement('button')
          b.textContent = message(this.language, 'field.chest')
          b.dataset['openChest'] = ''
          b.onclick = () => {
            void this.explore(shop.chest!, false)
          }
          actions.append(b)
        }
        for (const [n, c] of shop.counters.entries()) {
          const talk = document.createElement('button')
          const label = counterRole(this.language, c)
          talk.textContent = residence(c.trade)
            ? message(this.language, 'field.speak') + ' · ' + keeperName(this.language, c)
            : label
          talk.dataset['talk'] = n === 0 ? shop.trade : c.trade === 'shop' ? c.category : c.trade
          talk.onclick = () => {
            void this.explore(c.merchant, false)
          }
          actions.append(talk)
          if (!residence(c.trade)) {
            const chat = document.createElement('button')
            chat.dataset['chat'] = String(c.merchant)
            chat.textContent =
              message(this.language, 'field.speak') + ' · ' + keeperName(this.language, c)
            chat.onclick = () => {
              void this.explore(c.merchant, false, true)
            }
            if (i === c.service || shop.counters.length === 1) actions.append(chat)
            else footsteps.append(chat)
          }
          if (workshopHere(state.progress, c.trade)) {
            const b = document.createElement('button')
            b.textContent = message(this.language, 'field.chores') + ' · ' + label
            b.dataset['bench'] = c.trade
            b.onclick = async () => {
              if (this.world.exploration.position !== c.service)
                await this.explore(c.service, false)
              if (
                this.moving ||
                this.combatText ||
                this.panel ||
                this.listeners.signal.aborted ||
                this.root.querySelector('dialog[open]') ||
                this.world.exploration.position !== c.service
              )
                return
              workshop(this.root, this.language, this.session.camp, c.trade, () => this.render())
            }
            actions.append(b)
          }
        }
        const leave = document.createElement('button')
        leave.textContent = message(this.language, 'field.exitHouse')
        leave.onclick = () => {
          void this.explore(shop.door + shop.front, false)
        }
        leave.dataset['leaveHouse'] = ''
        actions.append(leave)
      }
      stage.append(actions)
    }
  }

  /** Announce only physical entries, after dialogue, without stealing focus or pausing movement. */
  private announceArrival(id: PlaceId): void {
    this.arrival = null
    if (!this.field.active || this.snapshot().board.scene.id !== id) return
    const now = performance.now()
    if (now - (this.visits.get(id) ?? -Infinity) < 18000) return
    this.visits.set(id, now)
    if (this.arrivalTimer) clearTimeout(this.arrivalTimer)
    this.root.querySelector('.region-arrival')?.remove()
    const el = document.createElement('div')
    el.className = 'region-arrival'
    el.setAttribute('role', 'status')
    el.dataset['region'] = id
    const title = document.createElement('strong')
    title.textContent = worldSceneName(this.language, id)
    const region = document.createElement('small')
    region.textContent = [
      'reed-camp',
      'old-ferry',
      'driftwood-bank',
      'split-bank',
      'upstream-steps',
    ].includes(id)
      ? message(this.language, 'field.reedRegion')
      : message(this.language, 'field.lanternRegion')
    el.append(region, title)
    this.root.append(el)
    this.arrivalTimer = setTimeout(() => {
      el.remove()
      this.arrivalTimer = null
    }, 2900)
  }
  /** The chart moves the camera. Only a separate, explicit camp transfer moves the traveler. */
  private survey(initial?: string): boolean {
    if (!this.session.camp.story.mapOwned) {
      const note = this.root.querySelector('.map-notice') ?? document.createElement('div')
      note.className = 'map-notice'
      note.setAttribute('role', 'status')
      note.textContent = message(this.language, 'story.no-map')
      this.root.append(note)
      if (this.mapNotice) clearTimeout(this.mapNotice)
      this.mapNotice = setTimeout(() => {
        note.remove()
        this.mapNotice = null
      }, 2300)
      return true
    }
    if (!this.field.active) return false
    if (this.panel) {
      this.panel = null
      this.render()
    }
    return this.field.map(async (id) => {
      if (id === 'reed-camp' && !(await this.approvePass())) return
      if ((id !== 'camp' && id !== 'reed-camp') || !this.session.fastTravelCamp(id)) return
      this.generation++
      this.field.stopWalk()
      this.field.greet(null)
      this.clearThreat()
      this.moving = false
      this.inspected = null
      this.flagMode = false
      this.feedback = 'none'
      this.conversation = null
      this.render()
      this.field.recenter()
    }, initial)
  }

  /** Validate the chapter boundary at the point of arrival, including fast travel. */
  private async approvePass(): Promise<boolean> {
    const p = this.session.camp.story
    if (!readyForValley(p)) return false
    const token = this.generation
    const ok = await confirmPass(this.root, this.language, p)
    return ok && token === this.generation && !this.listeners.signal.aborted
  }
  /** Carry, return or dispatch the letter without changing the mineral rescue reward. */
  private async cart(move: import('../types/adventurer.js').Dispatch): Promise<void> {
    const token = this.generation
    if (
      !(await cartOrder(this.root, this.language, move)) ||
      token !== this.generation ||
      this.listeners.signal.aborted
    )
      return
    if (!this.session.dispatchCart(move)) return
    this.render()
    travelNote(
      this.root,
      this.language,
      message(this.language, 'field.lastTrain'),
      move === 'supper'
        ? message(this.language, 'field.supperResult')
        : tomaLine(this.language, move),
    )
  }

  /** Keep the existing field and camera alive through a loadout swap. */
  private openGear(forge: boolean): void {
    if (this.panel || this.root.querySelector('dialog[open]')) return
    gearSheet(
      this.root,
      this.language,
      this.session.camp,
      forge,
      this.sounds,
      this.field,
      () => {
        if (!this.listeners.signal.aborted) this.render()
      },
      (dish) => this.session.serve(dish),
      () => this.session.run?.health ?? this.session.camp.story.trail?.health ?? 3,
    )
  }

  /** A plot is assigned after the first river crossing, independently in each adventure. */
  private house(mode: 'cottage' | 'garden' | 'carpenter'): void {
    const camp = this.session.camp
    if (!hasCottage(camp.story)) {
      travelNote(
        this.root,
        this.language,
        message(this.language, 'field.carpenter'),
        message(this.language, 'field.cottageClosed'),
      )
      return
    }
    household(this.root, this.language, camp, mode, () => {
      this.render()
    })
  }

  /** A cast starts only on a pier. Passing it on the way to town never starts the minigame. */
  private angling(i: number): void {
    if (this.panel || this.combatText || this.moving || this.root.querySelector('dialog[open]'))
      return
    const s = waters.find((spot) => spot.cell === i)
    if (!s || this.world.exploration.position !== i) return
    if (!hookAt(this.session.camp.story, 'bamboo')) {
      travelNote(
        this.root,
        this.language,
        tradeLabel(this.language, s.id),
        message(this.language, 'field.noPole'),
      )
      return
    }
    fish(this.root, this.language, this.session.camp, this.field, s, this.listeners.signal, () =>
      this.render(),
    )
  }
  /** Ask once at the cart, never on an area transition or when loading a save. */
  private async cartDeparture(): Promise<void> {
    const p = this.session.camp.story
    const l = this.language
    if (p.facts?.includes('chapter-two-cleared')) {
      travelNote(
        this.root,
        l,
        message(l, 'sail.finished'),
        p.facts.includes('ferry-sold') ? message(l, 'sail.sold') : shipLog(l, p.hero?.keel),
      )
      return
    }
    const keel = p.hero?.keel
    const token = this.generation
    const warning = keelRoute(keel)
      ? undefined
      : p.facts?.includes('wreck-silenced')
        ? message(l, 'sail.warn')
        : message(l, 'sail.delay')
    if (
      !(await decide(
        this.root,
        l,
        message(l, 'sail.ask'),
        message(l, 'sail.last'),
        message(l, 'sail.accept'),
        warning,
      )) ||
      token !== this.generation ||
      this.listeners.signal.aborted
    )
      return
    this.signal.present(
      this.root,
      l,
      'sail-road',
      riverLines(l, 'sail-road', keelRoute(keel)),
      this.snapshot().loadout.profession,
      () => {
        if (!this.session.leaveValley(keel)) return
        this.render()
        travelNote(
          this.root,
          l,
          message(l, 'sail.finished'),
          keelRoute(keel) ? shipLog(l, keel) : message(l, 'sail.sold'),
        )
      },
    )
  }

  /** Hearing both sides and deciding the fate of the keel are separate visits. */
  private async oldBoat(visit: import('../types/adventurer.js').KeelVisit): Promise<void> {
    const p = this.session.camp.story
    const state = p.hero?.keel
    const token = this.generation
    const pick = state === 'both'
    if (pick && !(await chooseBoat(this.root, this.language, visit))) return
    if (token !== this.generation || this.listeners.signal.aborted) return
    // Save an irreversible choice before playing its consequence. Hearing a story alone is reversible.
    if (pick && !this.session.settleKeel(visit, state, true)) return
    if (pick) this.render()
    const ledger = buildings.find((b) => b.trade === 'fisher')!.chest!
    this.signal.present(
      this.root,
      this.language,
      'old-ferry',
      [
        ...(visit === 'boatshop' && !pick && p.facts?.includes('wreck-silenced')
          ? [
              {
                speaker: 'boatshop' as const,
                gesture: 'startle' as const,
                text: message(this.language, 'sail.bell'),
              },
            ]
          : []),
        ...dockLines(this.language, visit, state, p.trail?.opened.includes(ledger)),
        ...(visit === 'boatshop' && tomaWork(p) === 'shipyard' && !pick
          ? [{ speaker: 'boatshop' as const, text: message(this.language, 'field.tomaShipyard') }]
          : []),
      ],
      this.session.camp.loadout.profession,
      () => {
        if (token !== this.generation || this.listeners.signal.aborted) return
        if (!pick && !this.session.settleKeel(visit, state)) return
        this.render()
        const step = this.session.camp.story.hero?.keel
        this.questReveal(
          message(this.language, 'field.oldFerryTitle'),
          shipLog(this.language, step),
        )
      },
    )
  }

  /** A keeper serves the player only from inside the building, next to the counter. */
  private counter(shop: Counter): void {
    if (this.world.exploration.position !== shop.service) return
    const l = this.language
    if (shop.trade === 'carpenter' || shop.trade === 'cottage') {
      this.house(shop.trade)
      return
    }
    if (residence(shop.trade)) {
      const p = this.session.camp.story,
        letter = p.hero?.letter
      if (
        (shop.trade === 'kitchen' || shop.trade === 'post') &&
        letter === 'letter' &&
        lastCart(p)
      ) {
        void this.cart(shop.trade === 'post' ? 'mail' : 'supper')
        return
      }
      const trade = shop.trade
      if (trade === 'fisher' && p.facts?.includes('ferry-sold')) {
        travelNote(this.root, l, counterName(l, shop), message(l, 'sail.fish'))
        return
      }
      if (
        trade === 'boatshop' &&
        p.facts?.includes('chapter-two-cleared') &&
        !keelRoute(p.hero?.keel)
      ) {
        travelNote(this.root, l, counterName(l, shop), message(l, 'sail.yard'))
        return
      }
      if (
        trade === 'post' &&
        p.facts?.includes('chapter-two-cleared') &&
        !ferryStops(p).includes(trade)
      ) {
        travelNote(this.root, l, counterName(l, shop), message(l, 'sail.post'))
        return
      }
      if (
        (trade === 'post' || trade === 'loft' || trade === 'fisher' || trade === 'boatshop') &&
        (ferryStops(p).includes(trade) ||
          ((trade === 'fisher' || trade === 'boatshop') && keelRoute(p.hero?.keel)))
      ) {
        void this.oldBoat(trade)
        return
      }
      if (shop.trade === 'boatshop' && tomaWork(p) === 'shipyard') {
        travelNote(this.root, l, counterName(l, shop), message(l, 'field.tomaShipyard'))
        return
      }
      travelNote(
        this.root,
        l,
        counterName(l, shop),
        conversation(l, shop.trade, this.session.camp.story),
      )
      return
    }
    if (shop.trade === 'inn') {
      const trail = this.world.exploration
      trail.health = 3
      trail.stamina = undefined
      this.session.saveTrail(trail.checkpoint())
      this.render()
      travelNote(
        this.root,
        l,
        message(l, 'field.host'),
        message(l, 'field.restore') + ' ' + message(l, 'field.rested'),
      )
      return
    }
    if (shop.trade === 'forge') {
      this.openGear(true)
      return
    }
    this.service = {
      page: shop.trade,
      category: shop.category,
      selected: shopItems(shop.category)[0] ?? 'surveyor',
    }
    this.render()
  }

  /** Retarget from the last completed step. Never resolve the abandoned destination. */
  private redirect(): boolean {
    if (!this.moving) return true
    const i = this.field.stopWalk()
    if (i === null) return false
    this.generation++
    this.moving = false
    const t = this.world.tile(i)
    const trail = this.world.exploration
    if (t?.local !== undefined) {
      if (trail.position !== null) this.session.standOnGround(t.local)
      else if (this.session.run) this.session.dispatch({ type: 'visit', index: t.local })
      else this.session.moveCamp(t.local)
    } else if (trail.safe(i)) {
      trail.position = i
      const link = this.world.district(i)
      if (
        !link ||
        (link.to === 'reed-camp' &&
          !this.session.camp.story.facts?.includes('reed-camp-reached')) ||
        !this.session.arriveOnFoot(link, trail.checkpoint())
      )
        this.session.saveTrail(trail.checkpoint())
    }
    this.render()
    return !this.root.querySelector('dialog[open]')
  }

  /** Dispatch a world-space hit back to local story rules or an on-foot outdoor puzzle. */
  private async explore(
    target: number | { neighbor: number },
    secondary: boolean,
    chatOnly = false,
  ): Promise<void> {
    if (
      this.charging ||
      this.panel ||
      this.performance.busy ||
      this.root.querySelector('dialog[open]')
    )
      return
    if ((typeof target === 'number' && !this.world.tile(target)) || !this.redirect()) return
    this.field.greet(null)
    this.world.occupants = this.field.residents()
    let i = typeof target === 'number' ? target : this.world.neighborCell(target.neighbor)
    if (i === undefined) {
      this.sounds.play('blocked')
      this.feedback = 'route'
      this.render()
      return
    }
    const state = this.snapshot()
    const tile = this.world.tile(i)
    const here = state.board.scene.id
    const gate = this.world.gate(i)
    if (!tile || state.run?.phase === 'fallen') return
    const bystander = this.world.occupants.get(i)
    if (bystander !== undefined) {
      if (secondary) return
      const person = neighbors(this.language)[bystander]!
      const a = this.world.beside(state, i)
      if (!a) {
        this.sounds.play('blocked')
        this.feedback = 'route'
        this.render()
        return
      }
      const threat = this.world.intercept(a.path)
      if (threat) return this.meetThreat(threat.path, threat.contact)
      const token = ++this.generation
      this.field.greet({ id: bystander, cell: i })
      this.moving = true
      await this.field.walk(a.path)
      if (token !== this.generation) return
      this.moving = false
      const trail = this.world.exploration
      trail.position = a.destination
      for (const n of a.path) if (trail.safe(n)) trail.survey(n)
      this.session.saveTrail(trail.checkpoint())
      this.render()
      this.signal.present(
        this.root,
        this.language,
        'neighbor',
        [
          {
            speaker: person.job === 'fish' ? 'fisher' : person.job === 'mail' ? 'post' : 'loft',
            text: person.line,
            gesture:
              person.job === 'watch'
                ? 'point'
                : person.job === 'fish'
                  ? 'raise'
                  : person.job === 'mail'
                    ? 'offer'
                    : 'greet',
          },
        ],
        this.session.camp.loadout.profession,
        () => this.field.greet(null),
        person,
      )
      return
    }
    if (gate && tile.local === undefined) {
      travelNote(
        this.root,
        this.language,
        tile.icon === 'watch'
          ? tile.title + ' · ' + message(this.language, 'field.guard')
          : message(this.language, 'field.workers'),
        gate.to === 'reed-camp' && state.progress.facts?.includes('chapter-one-cleared')
          ? valleyNotice(this.language, state.progress)
          : roadReason(this.language, gate),
      )
      return
    }
    // A surveyed neighbouring board can be approached from any open verge. Never
    // resolve its interaction unless the actual walk changed the active district.
    const destination = tile.place ?? (tile.plot?.shop ? tile.plot.city : undefined)
    if (destination && destination !== here) {
      const approach = this.world.approachDistrict(state, i, destination)
      if (approach === null) {
        this.sounds.play('blocked')
        this.feedback = 'route'
        this.render()
        return
      }
      const threat = this.world.intercept(approach.path)
      if (threat) return this.meetThreat(threat.path, threat.contact)
      const token = ++this.generation
      this.moving = true
      await this.field.walk(approach.path)
      if (token !== this.generation) return
      this.moving = false
      const trail = this.world.exploration
      const link = this.world.district(approach.destination)
      if (link?.to === 'reed-camp' && !(await this.approvePass())) {
        if (!this.listeners.signal.aborted) this.render()
        return
      }
      const reward = trail.apply(approach)
      if (
        !link ||
        link.to !== destination ||
        !this.session.arriveOnFoot(link, trail.checkpoint(), reward)
      ) {
        this.session.saveTrail(trail.checkpoint(), reward)
        this.render()
        return
      }
      this.arrival = link.to
      this.inspected = null
      this.conversation = null
      this.flagMode = false
      this.render()
      if (!this.performance.busy && this.world.terrain.world?.region === destination)
        await this.explore(i, secondary)
      return
    }
    if (tile.local !== undefined) {
      await this.activate(tile.local, secondary)
      return
    }
    const plot = tile.plot,
      shop = plot?.shop
    if (
      tile.decor &&
      tile.decor !== 'empty' &&
      shop?.inside.has(this.world.exploration.position ?? -1)
    ) {
      this.house('cottage')
      return
    }
    if (shop?.trade === 'cottage' && !hasCottage(state.progress)) {
      this.house('cottage')
      return
    }
    const inside = shop?.inside.has(this.world.exploration.position ?? -1)
    const talking = shop && inside ? counterAt(shop, i) : undefined
    if (secondary && (plot?.blocked || plot?.shop)) {
      if (!talking) return
      secondary = false
      chatOnly = true
    }
    if (shop && plot?.blocked) {
      if (inside && !talking) return
      i = talking?.service ?? shop.door
    } else if (plot?.blocked) return
    const animal = this.world.wildlife.at(i)
    if (animal && secondary) return
    if (animal && !character(state.progress).attack) {
      this.sounds.play('blocked')
      this.questReveal(
        message(this.language, 'field.unarmed'),
        message(this.language, 'field.retreatLine'),
      )
      return
    }
    const a = animal ? this.world.approach(state, animal) : this.world.plan(state, i, secondary)
    if (!a) {
      this.sounds.play('blocked')
      const trail = this.world.exploration
      this.feedback =
        secondary && trail.safe(i)
          ? (trail.quickOpenIssue(i, this.world.border(i).length, this.world.borderFlags(i)) ??
            'route')
          : 'route'
      this.render()
      return
    }
    const threat = this.world.intercept(a.path, animal)
    if (threat) return this.meetThreat(threat.path, threat.contact)
    const trail = this.world.exploration
    const token = ++this.generation
    this.moving = true
    if (a.action !== 'flag') await this.field.walk(a.action === 'reveal' ? [...a.path, i] : a.path)
    if (token !== this.generation) return
    this.moving = false
    const before = trail.triggered.size
    const earned = trail.apply(a, a.action === 'chord' ? this.world.borderFlags(i) : 0)
    const waitingEnemy =
      animal && a.action === 'walk' && trail.position !== null && steps(i).includes(trail.position)
    const link =
      !waitingEnemy && trail.position !== null && a.action !== 'flag'
        ? this.world.district(trail.position)
        : undefined
    if (link?.to === 'reed-camp' && !(await this.approvePass())) {
      if (!this.listeners.signal.aborted) this.render()
      return
    }
    let hitBorder = false
    if (a.action === 'chord' && trail.position === i) {
      const hp = this.session.revealFromTrail(this.world.border(i), trail.health)
      hitBorder = hp < trail.health
      if (hp === 0) trail.position = null
      trail.health = hp || 3
    }
    const arrived = !!link && this.session.arriveOnFoot(link, trail.checkpoint(), earned)
    if (arrived) {
      this.arrival = link.to
      this.flagMode = false
      this.inspected = null
      this.conversation = null
    } else this.session.saveTrail(trail.checkpoint(), earned)
    this.feedback = hitBorder || trail.triggered.size > before ? 'hurt' : 'none'
    this.sounds.play(
      earned
        ? 'win'
        : this.feedback === 'hurt'
          ? 'loss'
          : a.action === 'flag'
            ? 'flag'
            : a.action === 'operate'
              ? 'confirm'
              : 'navigate',
    )
    this.render()
    if (!secondary && !arrived && !animal && tile.icon === 'angling' && trail.position === i)
      this.angling(i)
    if (talking && a.destination === i) {
      if (chatOnly && !residence(talking.trade)) {
        const name = keeperName(this.language, talking)
        this.signal.present(
          this.root,
          this.language,
          'neighbor',
          [{ speaker: 'loft', text: smallTalk(this.language, talking) }],
          this.session.camp.loadout.profession,
          () => {},
          { name, coat: '#34657a' },
        )
      } else this.counter(talking)
    }
    if (
      plot?.garden !== undefined &&
      !secondary &&
      !arrived &&
      trail.position === i &&
      hasCottage(state.progress)
    ) {
      this.house('garden')
      return
    }
    if (
      waitingEnemy &&
      this.world.wildlife.at(i)?.id === animal.id &&
      !this.root.querySelector('dialog[open]')
    ) {
      this.beginFight({ animal, route: [animal.position], opening: true })
    }
    if (earned) {
      if (shop?.chest === i)
        travelNote(
          this.root,
          this.language,
          message(this.language, 'field.receive', { count: earned }),
          memento(this.language, shop.trade),
        )
      else
        announceLoot(
          this.root,
          [{ name: variantCopy(this.language).supplies, amount: earned, coin: true }],
          this.listeners.signal,
        )
    }
  }

  /** Apply one scene action; route preview/animation never reads covered mine locations. */
  private async activate(index: number, flag: boolean): Promise<void> {
    if (
      this.service ||
      this.recollection ||
      this.root.querySelector(
        'dialog.story-dialogue[open], dialog.signal-dialogue[open], dialog.rescue-reward[open],dialog.wild-battle[open]',
      )
    )
      return

    if (this.charging || this.performance.busy || !Number.isInteger(index)) return
    this.world.occupants = this.field.residents()
    if (this.moving) {
      const target = this.world.global(index)
      if (this.redirect()) await this.explore(target, flag)
      return
    }

    if (this.session.run?.floor === 0 && !this.session.camp.story.accepted?.includes('reach-camp'))
      return

    let state = this.snapshot()
    // Flags are stationary, including when marking a puzzle from the surrounding trail.
    if (state.run && flag && state.board.game.cells[index]?.visibility !== 'revealed') {
      const changed = this.session.dispatch({ type: 'flag', index })
      if (changed) this.feedback = 'none'
      this.sounds.play(changed ? 'flag' : 'blocked')
      this.render()
      return
    }
    // Check the clue before walking onto the board from a neighboring trail.
    const chord = !!state.run && flag
    if (chord && !state.board.walls.includes(index)) {
      const { issue } = storyChord(state.board, index)
      if (issue) {
        this.feedback = issue
        this.sounds.play('blocked')
        this.render()
        return
      }
    }
    const cameFromTrail = this.world.exploration.position !== null
    const detour = this.field.active && state.run && !storyPath(state.board, state.player, index)
    if (cameFromTrail || detour) {
      const path = this.world.entry(state, index)
      const edge = path ? this.world.land.cells[path.at(-1)!]?.local : undefined
      if (!path || edge === undefined) {
        this.sounds.play('blocked')
        this.feedback = 'route'
        this.render()
        return
      }
      const threat = this.world.intercept(path)
      if (threat) return this.meetThreat(threat.path, threat.contact)
      const token = ++this.generation
      this.moving = true
      await this.field.walk(path)
      if (token !== this.generation) return
      this.moving = false
      if (!this.session.standOnGround(edge, path)) return
      this.world.exploration.position = null
      this.render()
      if (this.root.querySelector('dialog[open]')) return
      state = this.snapshot()
    }
    if (!state.run && this.field.active && !flag) {
      const site = regionalCamp(state.progress.campId).sites.find((s) => s.index === index)
      const shop = buildings.find(
        (b) => b.city === state.board.scene.id && b.trade === site?.destination,
      )
      if (
        shop &&
        document.activeElement instanceof HTMLElement &&
        document.activeElement.dataset['storyCell'] === String(index)
      ) {
        await this.explore(shop.door, false)
        return
      }
    }
    const cell = state.board.game.cells[index]
    if (!cell || state.board.walls.includes(index)) return

    if (!cameFromTrail && !flag && state.player === index) {
      const entry = this.root.querySelector<HTMLAnchorElement>('[data-story-campaign]')
      if (entry) {
        entry.click()
        return
      }
    }

    this.feedback = 'none'

    const control = !flag
      ? state.run?.board.scene.mechanisms?.find(
          (entry) => entry.index === index && !state.run?.operated.includes(index),
        )
      : undefined
    if (control && !clueIsolated(state.board, index)) {
      this.inspected = index
      this.sounds.play('blocked')
      this.render()

      return
    }

    if (state.run && !chord && cell.visibility === 'revealed' && cell.adjacent) {
      this.inspected = index
      if (this.session.dispatch({ type: 'inspect', index })) {
        this.sounds.play('confirm')
        this.render()

        return
      }
    }

    const path = state.run
      ? storyPath(state.board, state.player, index)
      : this.session.campPath(index)
    if (!path) {
      this.feedback = 'route'
      this.sounds.play('blocked')
      this.render()

      return
    }

    const generation = ++this.generation
    this.moving = true
    await this.walk(cell.visibility === 'hidden' && !chord ? [...path, index] : path)
    if (generation !== this.generation) return
    const changed = state.run
      ? this.session.dispatch({ type: control ? 'operate' : chord ? 'chord' : 'visit', index })
      : this.session.moveCamp(index)
    if (!changed && (chord || index !== state.player)) {
      this.moving = false
      this.sounds.play('blocked')
      this.render()
      return
    }
    const hurt = state.run && this.session.run && state.run.health > this.session.run.health
    this.sounds.play(hurt ? 'loss' : chord || cell.visibility === 'hidden' ? 'reveal' : 'navigate')

    if (control) {
      this.sounds.play('confirm')
      await this.performance.releaseGate(index, control.gate)
      if (generation !== this.generation) return
    }

    if (
      state.run?.floor === 6 &&
      index === state.board.exit &&
      this.session.run?.collected &&
      !chord
    ) {
      await this.performance.haul()
      if (generation !== this.generation) return
    }

    this.moving = false
    this.inspected = null
    this.feedback = hurt ? 'hurt' : 'none'
    if (this.field.active) {
      // The lift itself remains an interaction. Passage tiles never initiate a transfer.
      if (
        state.run?.floor === 3 &&
        index === state.board.exit &&
        !chord &&
        state.progress.facts?.includes('spindle-secured') &&
        !state.progress.facts.includes('lift-restored')
      )
        this.session.travelWorld()
    } else if (state.run && state.run.floor >= 3 && !chord) {
      if (
        state.run.board.scene.id === 'blockade-pass' &&
        this.session.run?.player === BASTION_GATE &&
        readyForValley(state.progress) &&
        !(await this.approvePass())
      ) {
        this.render()
        return
      }
      if (this.session.travelWorld()) {
        this.inspected = null
        this.flagMode = false
        this.panel = null
      } else if (
        state.run.floor === 6 &&
        index === state.board.exit &&
        !this.session.run?.collected
      )
        this.feedback = 'cargo'
    } else if (
      state.run &&
      !chord &&
      state.run.board.scene.id !== 'north-road' &&
      this.session.run?.player === this.session.run?.board.exit
    ) {
      if (this.session.dispatch({ type: 'continue' })) {
        this.inspected = null
        this.flagMode = false
        this.panel = null
      } else this.feedback = 'lesson'
    } else if (
      state.run &&
      !chord &&
      state.run.floor > 0 &&
      this.session.run?.player === this.session.run?.board.entrance
    ) {
      if (this.session.dispatch({ type: 'return' })) {
        this.inspected = null
        this.flagMode = false
        this.panel = null
      }
    }

    if (!state.run) {
      if (!this.field.active && index === state.board.exit && this.session.leaveCamp()) {
        this.conversation = null
        this.inspected = null
        this.panel = null
      }

      if (!this.field.active && this.session.travelNorthwest()) {
        this.conversation = null
        this.inspected = null
        this.panel = null
      }

      const site = regionalCamp(state.progress.campId).sites.find((entry) => entry.index === index)
      if (site?.destination === 'guide') {
        this.session.meetGuide()
        this.conversation = 'guide'
      } else if (site?.destination === 'road' && !this.field.active) {
        if (this.session.enterNorthRoad()) {
          this.conversation = null
          this.inspected = null
          this.panel = null
        } else this.conversation = 'road'
      } else if (
        !this.field.active &&
        site &&
        site.destination !== 'recollection' &&
        site.destination !== 'road'
      )
        this.service = { page: site.destination, category: 'all', selected: 'surveyor' }
    }

    const after = this.snapshot()
    const crossing = state.board.scene.id !== after.board.scene.id
    this.render()
    if (crossing && !this.field.active) {
      this.moving = true
      await this.transition.arrive(this.root.querySelector('.story-board'))
      if (generation !== this.generation) return

      this.moving = false
    }

    if (state.board.scene.id === 'reed-camp' && index === RECOLLECTION_LANTERN_CELL) {
      if (this.session.camp.story.facts?.includes('recollection-awakened')) this.openRecollection()
      else this.presentRegional('recollection-light')
      return
    }

    if (state.board.scene.id === 'camp' && index === TOMA_CAMP_CELL && tomaAtCamp(state.progress)) {
      const letter = state.progress.hero?.letter
      if (!lastCart(state.progress)) {
        travelNote(
          this.root,
          this.language,
          message(this.language, 'rail.toma'),
          letter ? tomaLine(this.language, letter) : message(this.language, 'field.waitLift'),
        )
        return
      }
      if (letter || this.session.camp.stageProgress('quarry-rescue').scenes.includes('rail-camp')) {
        void this.cart(letter === 'letter' ? 'returned' : 'letter')
        return
      }
      this.signal.present(
        this.root,
        this.language,
        'rail-camp',
        railLines(this.language, 'rail-camp'),
        state.loadout.profession,
        () => {
          this.session.camp.completeStageScene('quarry-rescue', 'rail-camp')
          void this.cart('letter')
        },
      )
      return
    }

    if (state.board.scene.id === 'camp' && index === 51) this.performance.react('greet')

    if (state.board.scene.id === 'reed-camp' && index === regionalCamp('reed-camp').nia) {
      if (state.progress.facts?.includes('tide-relieved')) void this.cartDeparture()
      else
        this.signal.present(
          this.root,
          this.language,
          'neighbor',
          [
            {
              speaker: 'nia',
              gesture: 'greet',
              text: state.progress.facts?.includes('recollection-awakened')
                ? message(this.language, 'morning.return')
                : message(this.language, 'morning.lantern'),
            },
          ],
          state.loadout.profession,
          () => this.render(),
        )
      return
    }

    if (
      state.board.scene.id === 'camp' &&
      index === NIA_CAMP_CELL &&
      this.session.camp.signalRescue.cleared
    ) {
      if (this.session.camp.stageProgress('northwest-bastion').cleared)
        this.signal.present(
          this.root,
          this.language,
          'chapter-camp',
          finaleLines(this.language, 'chapter-camp'),
          state.loadout.profession,
          () => {
            this.session.camp.completeStageScene('northwest-bastion', 'chapter-camp')
            this.render()
          },
        )
      else if (this.session.camp.waterway.cleared)
        this.signal.present(
          this.root,
          this.language,
          'waterway-camp',
          waterwayLines(this.language, 'waterway-camp'),
          state.loadout.profession,
          () => {
            this.session.camp.completeWaterwayScene('waterway-camp')
            this.render()
          },
        )
      else if (this.session.camp.observatory.cleared)
        this.signal.present(
          this.root,
          this.language,
          'ridge-camp',
          observatoryLines(this.language, 'ridge-camp'),
          state.loadout.profession,
          () => {
            this.session.camp.completeObservatoryScene('ridge-camp')
            this.render()
          },
        )
      else
        this.signal.show(
          this.root,
          this.language,
          'camp',
          this.session.camp.signalRescue.recordSaved,
          state.loadout.profession,
          () => {
            const accepted = this.session.camp.story.facts?.includes('ridge-route')

            this.session.camp.acceptRidgeRoute()
            this.render()
            if (!accepted)
              this.questReveal(
                storyTaskName(this.language, 'survey-ridge'),
                message(this.language, 'ridge.title'),
              )
          },
        )
    }

    if (
      state.run &&
      state.run.floor === this.session.run?.floor &&
      !state.run.collected &&
      this.session.run?.collected
    )
      this.performance.react('collect')
  }

  /** Give accepted objectives a large scene title, with cleanup even when motion is disabled. */
  private questReveal(title: string, subtitle: string): void {
    this.root.querySelector('.story-quest-reveal')?.remove()
    if (this.questTimer) clearTimeout(this.questTimer)

    const banner = document.createElement('div')

    banner.className = 'story-quest-reveal'
    banner.setAttribute('role', 'status')

    const heading = document.createElement('h2')

    heading.textContent = title

    const label = document.createElement('p')

    label.textContent = subtitle
    banner.append(label, heading)
    if (this.arrival || this.root.querySelector('.region-arrival'))
      banner.classList.add('during-arrival')
    this.root.append(banner)
    this.sounds.play('confirm')
    this.questTimer = setTimeout(() => {
      banner.remove()
      this.questTimer = null
    }, 2800)
  }

  /** Animate the existing chibi over a path; reduced-motion users see the committed destination. */
  private async walk(path: readonly number[]): Promise<void> {
    const movement = this.field.walk(path.map((i) => this.world.global(i)))
    if (movement) return movement
    const traveler = this.root.querySelector<HTMLElement>('.story-traveler')
    if (!traveler || path.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return

    const frames = path.flatMap((index) => {
      const cell = this.root.querySelector<HTMLElement>(`[data-story-cell="${index}"]`)
      return cell ? [{ left: `${cell.offsetLeft}px`, top: `${cell.offsetTop}px` }] : []
    })

    traveler.classList.add('is-walking')
    this.animation = traveler.animate(frames, {
      duration: Math.min(1800, (path.length - 1) * 100),
      fill: 'forwards',
      easing: 'linear',
    })
    try {
      await this.animation.finished
    } catch {
      /* Navigation can cancel presentation after the move has committed. */
    }

    this.animation = null
    traveler.classList.remove('is-walking')
  }

  /** Delegate ordinary clicks while a held touch suppresses its compatibility click. */
  private readonly click = (event: MouseEvent): void => {
    if (!(event.target instanceof Element)) return

    this.sounds.unlock()

    if (this.combatText) {
      if (event.target.closest('[data-story-action="sound"]')) {
        this.sounds.setEnabled(!this.sounds.enabled)
        this.preferences.setPreference({ key: 'sound', value: this.sounds.enabled })
      }
      return
    }
    const button = event.target.closest<HTMLElement>(
      '[data-story-cell], [data-story-action], [data-control]',
    )
    if (!button) return

    if (button.dataset['storyAction'] === 'wake') {
      this.performance.skipOpening()
      return
    }

    if (this.performance.busy) return

    if (button.dataset['storyAction'] === 'dialogue') {
      const id = storyDialogueEvent(this.snapshot())
      if (!id) return

      if (this.performance.advance()) {
        const beforeCompleted = this.session.camp.story.completed
        const hadMap = this.session.camp.story.mapOwned
        const task = this.session.completeDialogue(id)
        const completed = this.session.camp.story.completed.find(
          (task) => !beforeCompleted.includes(task),
        )
        const map = !hadMap && this.session.camp.story.mapOwned

        this.render()
        if (task)
          this.questReveal(
            storyTaskName(this.language, task),
            message(this.language, 'story.quest-accepted'),
          )
        else if (completed)
          this.questReveal(
            storyTaskName(this.language, completed),
            message(this.language, 'story.done'),
          )
        else if (map)
          this.questReveal(
            message(this.language, 'story.map') + ' · ' + message(this.language, 'field.paring'),
            message(this.language, 'story.map-received'),
          )
      } else this.session.checkpointDialogue(id, this.performance.currentBeat)

      return
    }

    const index = button.dataset['storyCell']
    if (index !== undefined) {
      if (event.detail !== 0 && performance.now() < this.suppressClickUntil) {
        event.preventDefault()
        return
      }

      void this.activate(Number(index), this.flagMode)

      return
    }

    if (this.moving && !this.field.active) return

    if (button.dataset['control']) {
      this.campCommand(button.dataset['control'])
      return
    }

    switch (button.dataset['storyAction']) {
      case 'quest-map': {
        const id = this.session.camp.story.accepted?.find((id) => id === button.dataset['task'])
        if (!id) return

        this.mapScene = storyTaskScene({ progress: this.session.camp.story }, id)
        if (this.survey(STORY_ATLAS_SCENES[this.mapScene]?.id)) return
        this.mapLevel = 'local'
        this.mapLegend = false
        this.panel = 'map'
        break
      }
      case 'select-task': {
        const id = this.session.camp.story.accepted?.find((id) => id === button.dataset['task'])
        if (id) this.selectedTask = id

        break
      }
      case 'map-legend':
        this.mapLegend = !this.mapLegend
        break
      case 'map-level': {
        const level = button.dataset['level']
        if (level !== 'local' && level !== 'region' && level !== 'world') return

        this.mapLevel = level
        break
      }
      case 'map-travel': {
        const destination = button.dataset['camp']
        if (destination !== 'camp' && destination !== 'reed-camp') return
        if (destination === 'reed-camp') {
          void this.approvePass().then((ok) => {
            if (!ok || !this.session.fastTravelCamp(destination)) return
            this.inspected = null
            this.flagMode = false
            this.panel = null
            this.sounds.play('confirm')
            this.render()
          })
          return
        }
        if (!this.session.fastTravelCamp(destination)) return
        this.inspected = null
        this.flagMode = false
        this.panel = null
        this.sounds.play('confirm')
        break
      }
      case 'map-region': {
        const scene = Number(button.dataset['scene'])
        if (!storyAtlasUnlocked(this.session.camp.story, this.session.run, scene)) return

        this.mapScene = scene
        this.mapLevel = 'region'
        break
      }
      case 'map-scene': {
        const scene = Number(button.dataset['scene'])
        if (!storyAtlasUnlocked(this.session.camp.story, this.session.run, scene)) return

        this.mapScene = scene
        this.mapLevel = 'local'
        break
      }
      case 'tasks':
      case 'map':
        if (button.dataset['storyAction'] === 'map' && this.panel !== 'map') {
          if (this.survey()) return
          this.mapScene = storyAtlasIndex(this.snapshot().board.scene.id)
          this.mapLevel = 'local'
          this.mapLegend = false
        }
        this.panel =
          this.panel === button.dataset['storyAction']
            ? null
            : (button.dataset['storyAction'] as 'tasks' | 'map')
        break
      case 'close-panel':
        this.panel = null
        break
      case 'pin': {
        const id = this.session.camp.story.accepted?.find((id) => id === button.dataset['task'])
        if (id) this.session.togglePin(id)

        break
      }
      case 'flag':
        this.flagMode = true
        break
      case 'explore':
        this.flagMode = false
        break
      case 'back':
        this.service = null
        break
      case 'sound':
        this.sounds.setEnabled(!this.sounds.enabled)
        this.preferences.setPreference({ key: 'sound', value: this.sounds.enabled })
        break
      case 'retry':
        this.session.dispatch({ type: 'retry' })
        this.inspected = null
        break
      case 'continue':
        if (!this.session.dispatch({ type: 'continue' })) this.feedback = 'lesson'
        this.inspected = null
        this.flagMode = false
        break
      default:
        return
    }

    this.sounds.play('confirm')
    this.render()
    if (button.dataset['storyAction'] === 'select-task') {
      const selected = this.root.querySelector<HTMLElement>(
        '.story-journal-list [aria-pressed="true"]',
      )

      selected?.scrollIntoView({ block: 'nearest' })
      selected?.focus({ preventScroll: true })
    }

    if (
      button.dataset['storyAction'] === 'map-level' ||
      button.dataset['storyAction'] === 'map-scene' ||
      button.dataset['storyAction'] === 'map-region' ||
      button.dataset['storyAction'] === 'quest-map'
    )
      this.root.querySelector<HTMLElement>('.atlas-level')?.focus({ preventScroll: true })
  }

  /** Maintain roving focus while leaving browser scrolling and all nonboard keys alone. */
  private focusCell(index: number): void {
    const target = this.root.querySelector<HTMLElement>(`[data-story-cell="${index}"]`)
    if (!target) return

    for (const cell of this.root.querySelectorAll<HTMLElement>('[data-story-cell]'))
      cell.tabIndex = cell === target ? 0 : -1

    target.focus({ preventScroll: true })
  }

  /** Mouse, keyboard and touch all call the same finite scene actions. */
  private readonly key = (event: KeyboardEvent): void => {
    this.sounds.unlock()
    if (this.performance.busy) {
      if (event.key === 'Escape') {
        event.preventDefault()
        this.performance.skipOpening()
      }
      return
    }

    if (event.key === 'Escape' && this.panel) {
      this.panel = null
      this.render()

      return
    }

    const cell =
      event.target instanceof HTMLElement
        ? event.target.closest<HTMLElement>('[data-story-cell]')
        : null
    if (!cell) return

    const index = Number(cell.dataset['storyCell'])
    const width = this.snapshot().board.game.config.width
    if (event.key.toLowerCase() === 'f') {
      event.preventDefault()
      void this.activate(index, true)

      return
    }

    const delta =
      event.key === 'ArrowLeft'
        ? -1
        : event.key === 'ArrowRight'
          ? 1
          : event.key === 'ArrowUp'
            ? -width
            : event.key === 'ArrowDown'
              ? width
              : 0
    if (!delta) return

    event.preventDefault()

    const target = index + delta
    if (Math.abs(delta) === 1 && Math.floor(target / width) !== Math.floor(index / width)) return

    this.focusCell(target)
    followTile(this.root.querySelector('[data-story-cell][tabindex="0"]'))
    this.sounds.play('navigate')
  }

  /** Arm a hold only for a touch cell; scrolling past the threshold cancels it. */
  private readonly down = (event: PointerEvent): void => {
    this.sounds.unlock()
    // A fresh press is a new intent; only the hold's synthetic follow-up click is suppressed.
    if (event.isPrimary && !this.hold) this.suppressClickUntil = 0

    const touch = event.pointerType !== 'mouse'
    if (touch !== this.touchInput) {
      this.touchInput = touch

      const objective = this.root.querySelector('[data-story-flag-guidance]')
      if (objective && this.session.run?.inspected && !this.session.run.practicedFlag)
        objective.textContent = touch
          ? message(this.language, 'story.flag-touch')
          : message(this.language, 'story.flag-mouse')

      const chordGuidance = this.root.querySelector('[data-story-chord-guidance]')
      if (chordGuidance)
        chordGuidance.textContent = touch
          ? message(this.language, 'story.chord-touch')
          : message(this.language, 'story.chord-mouse')
    }

    if (event.pointerType === 'mouse' || !event.isPrimary || this.moving) return

    const cell =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-story-cell]')
        : null
    if (!cell || !this.session.run) return

    this.cancelHold()

    const index = Number(cell.dataset['storyCell'])
    const timer = setTimeout(() => {
      if (!this.hold || this.hold.pointerId !== event.pointerId) return

      this.hold = { ...this.hold, fired: true }
      this.suppressClickUntil = performance.now() + 800
      void this.activate(index, true)
    }, 500)

    this.hold = {
      index,
      timer,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      fired: false,
    }
  }

  /** A pan remains a pan, including when it ends over another cell. */
  private readonly move = (event: PointerEvent): void => {
    if (
      this.hold?.pointerId === event.pointerId &&
      Math.hypot(event.clientX - this.hold.x, event.clientY - this.hold.y) > 8
    ) {
      this.suppressClickUntil = performance.now() + 500
      this.cancelHold()
    }
  }

  /** Native touch context menus must not scroll or target a replacement element. */
  private readonly context = (event: MouseEvent): void => {
    if (event.target instanceof Element && event.target.closest('[data-story-cell]'))
      event.preventDefault()
  }

  /** End a pending hold without interfering with the native click for an ordinary tap. */
  private readonly release = (event: PointerEvent): void => {
    if (this.hold?.pointerId !== event.pointerId) return
    this.cancelHold()
  }

  /** Clear a pending hold on scroll, cancellation, blur or route disposal. */
  private readonly cancelHold = (): void => {
    if (!this.hold) return

    if (this.hold.fired) this.suppressClickUntil = performance.now() + 800

    clearTimeout(this.hold.timer)
    this.hold = null
  }

  /** Translate the current scene without replacing either save or tutorial progress. */
  private readonly selectLanguage = (language: Language): void => {
    if (!this.field.active) {
      this.transition.cancel()
      this.generation++
      this.animation?.cancel()
      this.moving = false
    }
    this.language = language
    this.preferences.setPreference({ key: 'language', value: language })

    const url = new URL(location.href)

    url.searchParams.set('lang', language)
    history.replaceState(null, '', url)
    this.onLanguage(language)
    if (this.combatText) {
      document.documentElement.lang = language === 'zh' ? 'zh-CN' : language
      this.combatText(language)
    } else this.render()
    if (!this.root.classList.contains('in-field')) this.languageMenu?.focus()
    this.sounds.play('confirm')
  }
}
