import { WorldChart } from './world-chart.js'
import type { Score } from '../platform/score.js'
import { message, translations } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { Field, FieldFrame } from '../types/field.js'
import type { SoundEffects } from '../types/audio.js'
import { FieldPreferences } from './field-settings.js'

/** Give the WebGL canvas back before the next input can replace the dialog's parent.
 * Native close events are queued, so handle Escape and the form button synchronously. */
export function showFieldSheet(dialog: HTMLDialogElement, release: () => void): void {
  /** Release exactly once, including when the browser closes the dialog itself. */
  const finish = (event: Event): void => {
    event.preventDefault()
    dialog.onclose = null
    dialog.close()
    release()
  }
  dialog.oncancel = finish
  dialog.onsubmit = finish
  dialog.onclose = finish
  dialog.showModal()
}

/** Keep one camera alive between updates, including rerenders caused by changing locale. */
export class AdventureField {
  private readonly chart = new WorldChart()
  private readonly root: HTMLElement
  private readonly preferences: FieldPreferences
  private readonly events = new AbortController()
  private hunt: ((i: number, secondary: boolean) => void) | null = null
  private readonly locked: () => boolean
  private view: Field | null = null
  private language: Language
  private frame: FieldFrame | null = null
  private stage: HTMLElement | null = null
  private anchor: HTMLElement | null = null
  private unavailable = false
  private firstFrame = false
  /** The legacy visual layer is only needed after a confirmed graphics failure. */
  get flat(): boolean {
    return this.unavailable
  }
  /** Do not start an opening or resume dialogue before the first visible frame. */
  get pending(): boolean {
    return !this.firstFrame && !this.unavailable
  }
  private readonly ready: () => void

  /** Load 3D assets only for the selected adventure. Keep the keyboard board as the fallback. */
  constructor(
    root: HTMLElement,
    language: Language,
    sounds: SoundEffects,
    score: Score,
    translate: (l: Language) => void,
    activate: (i: number, secondary: boolean) => void,
    locked: () => boolean,
    ready: () => void,
    slots?: (l: Language) => void,
  ) {
    this.root = root
    if (root.dataset['page'] === 'story' || root.dataset['page'] === 'recollection') {
      root.classList.add('world-loading')
      root.dataset['loading'] = message(language, 'field.loading')
    }
    this.language = language
    this.locked = locked
    this.ready = ready
    this.preferences = new FieldPreferences(
      root,
      sounds,
      score,
      (l) => {
        this.language = l
        translate(l)
      },
      () => this.view?.configure(this.preferences.settings),
      () =>
        root
          .querySelector<HTMLButtonElement>('[data-story-action="sound"],[data-control="sound"]')
          ?.click(),
      slots,
    )
    const options = { signal: this.events.signal }
    root.addEventListener(
      'click',
      (e) => {
        const action =
          e.target instanceof Element
            ? e.target.closest<HTMLElement>('[data-field-action]')?.dataset['fieldAction']
            : null
        if (!action || (this.locked() && !this.hunt)) return
        if (action === 'settings') this.preferences.show(this.language)
        if (action === 'follow' || action === 'top' || action === 'in' || action === 'out')
          this.view?.face(action)
      },
      options,
    )
    root.addEventListener(
      'focusin',
      (e) => {
        if (this.hunt) {
          const key = e.target instanceof HTMLElement ? e.target.dataset['wildCell'] : undefined
          this.view?.focus(key === undefined ? null : Number(key))
          return
        }
        const id =
          e.target instanceof HTMLElement
            ? this.frame?.world
              ? e.target.dataset['storyCell']
              : e.target.closest('[data-side="a"]')
                ? e.target.dataset['cell']
                : undefined
            : undefined
        if (this.view)
          this.view.focus(
            id === undefined
              ? null
              : (this.frame?.tiles.find(
                  (t) => t?.place === this.frame?.world?.region && t?.local === Number(id),
                )?.i ?? Number(id)),
          )
      },
      options,
    )
    window.addEventListener(
      'keydown',
      (event) => {
        if (
          !this.view ||
          event.defaultPrevented ||
          (this.locked() && !this.hunt) ||
          event.altKey ||
          event.metaKey ||
          event.ctrlKey ||
          event.target instanceof HTMLInputElement ||
          event.target instanceof HTMLSelectElement ||
          event.target instanceof HTMLTextAreaElement
        )
          return
        const key = event.code
        if (['KeyA', 'KeyS', 'KeyD', 'KeyW'].includes(key)) this.view.pan(key, true)
        else if (!event.repeat && (key === 'KeyF' || key === 'KeyV'))
          this.view.face(key === 'KeyF' ? 'follow' : 'top')
        else if (!this.hunt && !event.repeat && key === 'KeyM')
          this.root.querySelector<HTMLButtonElement>('[data-story-action="map"]')?.click()
        else return
        event.preventDefault()
      },
      options,
    )
    window.addEventListener('keyup', (event) => this.view?.pan(event.code, false), options)
    void import('@minefarer/field')
      .then((module) => {
        if (this.events.signal.aborted) return
        this.preferences.music(module.soundtrack)
        if (!window.WebGL2RenderingContext) {
          this.unavailable = true
          this.root.classList.remove('world-loading')
          this.draw()
          this.ready()
          return
        }
        if (!this.frame) return
        this.view = module.createField(
          {
            activate: (i, alt) => (this.hunt ? this.hunt(i, alt) : activate(i, alt)),
            blocked: () =>
              this.hunt ? !!root.querySelector('dialog[open]:not(.wild-battle)') : locked(),
            projected: this.project,
            changed: this.sync,
          },
          this.frame,
        )
        this.draw()
      })
      .catch((error) => {
        if (this.events.signal.aborted) return
        console.warn('Unable to initialize the adventure renderer', error)
        this.unavailable = true
        this.view?.dispose()
        this.view = null
        this.root.classList.remove('world-loading')
        this.draw()
        this.ready()
      })
  }

  /** Bind translated controls to a replacement panel before mounting the dialogue or lesson. */
  mount(stage: HTMLElement, frame: FieldFrame, l: Language): void {
    if (frame.world && this.pending) {
      this.root.classList.add('world-loading')
      this.root.dataset['loading'] = message(l, 'field.loading')
    }
    this.stage = stage
    this.frame = frame
    this.preferences.project(frame)
    this.language = l
    const bar = document.createElement('div')
    bar.className = 'field-tools'
    const controls = [
      [
        'settings',
        message(l, 'field.settings'),
        '<circle cx="12" cy="12" r="3"/><path d="m9 4 1-2h4l1 2 2 1 2-.2 2 3.5-1.5 2v3.4l1.5 2-2 3.5-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2-3.5 1.5-2v-3.4l-1.5-2 2-3.5 2 .2z"/>',
      ],
      [
        'follow',
        message(l, 'field.follow') + ' · F',
        '<circle cx="12" cy="12" r="7"/><path d="M2 12h5m10 0h5M12 2v5m0 10v5"/><circle cx="12" cy="12" r="1"/>',
      ],
      [
        'top',
        message(l, 'field.top') + ' · V',
        '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
      ],
      ['in', '+', '<path d="M5 12h14M12 5v14"/>'],
      ['out', '−', '<path d="M5 12h14"/>'],
    ]
    bar.innerHTML = controls
      .map(
        ([id, label, shape]) =>
          `<button type="button" data-field-action="${id}" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${shape}</svg></button>`,
      )
      .join('')
    if (frame.world) this.chart.mount(stage, l)
    stage.append(bar)
    this.anchor = document.createElement('span')
    this.anchor.className = 'field-anchor'
    if (frame.lesson !== null)
      this.anchor.dataset['fieldTarget'] = String(frame.tiles[frame.lesson]?.local ?? frame.lesson)
    stage.append(this.anchor)
    this.draw()
  }

  /** Attach after the old markup has been removed, then remeasure at the new viewport size. */
  private draw(): void {
    if (!this.frame || !this.stage) return
    if (!this.frame.world) this.stage.dataset['loading'] = message(this.language, 'field.loading')
    this.root.classList.toggle('in-field', !!this.view && !!this.frame.world)
    this.root.classList.toggle('in-dungeon', !!this.view && !this.frame.world)
    if (this.view && !this.frame.world) this.stage.classList.add('dungeon-field')
    if (this.unavailable || this.firstFrame) this.root.classList.remove('stage-loading')
    if (this.unavailable) {
      const fallback = document.createElement('small')
      fallback.textContent = message(this.language, 'field.unavailable')
      if (!this.stage.querySelector('.field-tools small'))
        this.stage.querySelector('.field-tools')?.append(fallback)
      return
    }
    if (!this.view) return
    if (this.view.element.parentElement !== this.stage) this.stage.prepend(this.view.element)
    this.view.draw(this.frame, this.preferences.settings)
  }

  /** Position the coaching bubble above a camera-projected tile, even during a drag. */
  private readonly project = (_i: number, x: number, y: number, size: number): void => {
    if (!this.anchor || !this.stage) return
    const rect = this.anchor.style
    rect.left = x + 'px'
    rect.top = y + 'px'
    rect.width = rect.height = size + 'px'
    this.stage.dispatchEvent(new Event('project-lesson'))
  }

  /** Keep toggle states independent of the active keyboard layout. */
  private readonly sync = (): void => {
    if (!this.view) return
    if (this.frame?.world && !this.hunt) this.chart.paint(this.view)
    if (!this.firstFrame) {
      this.firstFrame = true
      this.root.classList.remove('stage-loading', 'world-loading')
      queueMicrotask(() => {
        if (!this.events.signal.aborted) this.ready()
      })
    }
    for (const action of ['top', 'follow'] as const) {
      const b = this.stage?.querySelector(`[data-field-action="${action}"]`)
      const v = String(this.view[action])
      if (b?.getAttribute('aria-pressed') !== v) b?.setAttribute('aria-pressed', v)
    }
  }

  /** The chart moves only the camera unless a visited camp is explicitly chosen. */
  map(travel: (id: string) => void, initial?: string): boolean {
    if (!this.view || !this.frame?.world) return false
    this.chart.show(this.root, this.view, this.frame, this.language, travel, initial)
    return true
  }
  /** Anchor contextual actions in the panel, keeping all buttons reachable at the screen edge. */
  choice(i: number, actions: readonly { name: string; execute: () => void }[]): void {
    const p = this.view?.point(i),
      stage = this.stage
    if (!p || !stage) return
    stage.querySelector('.field-choice')?.remove()
    const menu = document.createElement('div')
    menu.className = 'field-choice'
    const trigger = document.activeElement
    /** Return keyboard users to the board without scrolling the projected view. */
    const dismiss = (): void => {
      menu.remove()
      if (trigger instanceof HTMLElement && trigger.matches('[data-cell]'))
        trigger.focus({ preventScroll: true })
    }
    for (const item of actions) {
      const b = document.createElement('button')
      b.textContent = item.name
      b.onclick = () => {
        menu.remove()
        item.execute()
      }
      menu.append(b)
    }
    const close = document.createElement('button')
    close.setAttribute('aria-label', translations[this.language].close)
    close.textContent = '×'
    close.onclick = dismiss
    menu.append(close)
    menu.onkeydown = (e) => {
      if (e.key === 'Escape') dismiss()
    }
    stage.append(menu)
    menu.style.left =
      Math.max(5, Math.min(stage.clientWidth - menu.offsetWidth - 5, p.x - menu.offsetWidth / 2)) +
      'px'
    menu.style.top =
      Math.max(
        5,
        Math.min(stage.clientHeight - menu.offsetHeight - 5, p.y - menu.offsetHeight - 25),
      ) + 'px'
    menu.querySelector('button')?.focus({ preventScroll: true })
  }
  /** All boats use the same clock and their domain pace. */
  sail(paths: readonly import('../types/field.js').Crossing[]): Promise<void> {
    return this.view?.sail(paths) ?? Promise.resolve()
  }
  /** Test hit coordinates against the projected terrain, including dragged inventory items. */
  hit(x: number, y: number): number | null {
    return this.view?.hit(x, y) ?? null
  }
  /** Return the model to the last committed frame when help interrupts a pending action. */
  interrupt(): void {
    if (this.view && this.frame) this.view.draw(this.frame, this.preferences.settings)
  }
  /** Tide permutations are already committed, so an interruption must end at the new positions. */
  shift(permutation: readonly number[], active: readonly number[]): Promise<void> {
    return this.view?.shift(permutation, active) ?? Promise.resolve()
  }
  /** Clue areas and affordable routes are public projections, not additional game state. */
  hints(area: readonly number[], path: readonly number[]): void {
    this.view?.hints(area, path)
  }
  /** The keyboard board and fallback remain authoritative if WebGL is unavailable. */
  get mounted(): boolean {
    return !!this.view?.element.isConnected
  }
  /** Is navigation running in the streamed world? */
  get active(): boolean {
    return !!this.view && !!this.frame?.world
  }

  /** Lend the field canvas to the traveler sheet without changing the exploration camera. */
  portrait(
    slot: HTMLElement | null,
    worn: readonly string[],
    beast?: import('../types/wildlife.js').Specimen,
  ): void {
    if (this.active && !this.events.signal.aborted) this.view?.portrait(slot, worn, beast)
  }
  /** Give keyboard and touch players the same turntable as a drag. */
  turnPortrait(direction: number): void {
    this.view?.turnPortrait(direction)
  }

  /** Avoid replenishing the population under a camera that has panned away from the hero. */
  inView(i: number): boolean {
    const p = this.view?.point(i),
      r = this.stage?.getBoundingClientRect()
    return !!p && !!r && p.x >= -100 && p.y >= -100 && p.x <= r.width + 100 && p.y <= r.height + 100
  }
  /** Play an intervention on the existing street without taking control of the traveler. */
  volley(shots: readonly import('../types/wildlife.js').GuardShot[]): void {
    this.view?.volley(shots)
  }
  /** Move the animal layer independently of ground meshes and pointer gestures. */
  populate(
    animals: readonly import('../types/wildlife.js').Animal[],
    changed: readonly import('../types/field.js').FieldTile[] = [],
  ): void {
    if (!this.frame?.world) return
    this.frame = { ...this.frame, world: { ...this.frame.world, animals, changed: [] } }
    this.view?.populate(animals, changed)
  }
  /** Keep the same WebGL surface, camera and input listeners throughout a hunt. */
  clash(
    state: import('../types/wildlife.js').Contact | null,
    activate: ((i: number, alt: boolean) => void) | null = null,
  ): void {
    this.hunt = activate
    this.view?.clash(state)
  }
  /** Change only the combat tiles on the live world. */
  fighting(frame: FieldFrame): void {
    this.frame = frame
    this.preferences.project(frame)
    this.view?.draw(frame, this.preferences.settings)
  }
  /** End an interrupted approach on the last fully traversed square. */
  stopWalk(): number | null {
    return this.view?.stopWalk() ?? null
  }
  /** Take one snapshot for pathfinding and keep that person facing the traveler until dismissal. */
  residents(): ReadonlyMap<number, number> {
    return this.view?.residents() ?? new Map()
  }
  /** Release a conversation on a new destination or when the dialogue closes. */
  greet(meeting: { id: number; cell: number } | null): void {
    this.view?.greet(meeting)
  }
  /** Reframe a deliberate teleport once, independent of the movement preference. */
  recenter(): void {
    this.view?.face('follow')
  }

  /** Use the ordinary board animation when 3D is unavailable. */
  walk(path: readonly number[]): Promise<void> | undefined {
    return this.view?.walk(path)
  }

  /** Keep the fishing clock on the transport owned by this field. */
  fishClock(signal: AbortSignal): Promise<import('../types/pastimes.js').SongClock> {
    return this.preferences.fishClock(signal)
  }
  /** Cancel pending resource loads and release the entire scene on navigation. */
  dispose(): void {
    this.chart.close()
    this.events.abort()
    this.view?.dispose()
    this.preferences.dispose()
    this.root.classList.remove('in-field', 'in-dungeon', 'stage-loading', 'world-loading')
  }
}
