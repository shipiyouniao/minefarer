import { BoardRightClick } from './board-right-click.js'
import type { InputActions, TouchPoint } from '../types/ui.js'
import { parseDifficulty } from '../game/difficulty.js'
import { parseCommand, parseNavigation, parseSubmission } from './input-parser.js'

/**
 * Translates browser events into application commands.
 * Listener and gesture lifetimes belong here and are released together on dispose.
 */
export class InputController {
  private readonly actions: InputActions
  private readonly listeners = new AbortController()
  private readonly rightClick: BoardRightClick
  private longPress: number | undefined
  private touchStart: TouchPoint | null = null
  private lastTouchAction = -Infinity

  /** Attach delegated listeners once, so replacing the board cannot duplicate them. */
  constructor(root: HTMLElement, actions: InputActions) {
    this.actions = actions
    this.rightClick = new BoardRightClick(root, (cell) => {
      this.actions.prepareAudio()
      this.actions.secondary(Number(cell.dataset['cell']))
    })

    const options = { signal: this.listeners.signal }

    root.addEventListener('click', this.handleClick, options)
    root.addEventListener('contextmenu', this.handleContextMenu, options)
    root.addEventListener('submit', this.handleSubmit, options)
    root.addEventListener('input', this.handleInput, options)
    root.addEventListener('invalid', this.handleInvalid, { ...options, capture: true })
    root.addEventListener('focusin', this.handleFocus, options)
    root.addEventListener('keydown', this.handleKey, options)
    root.addEventListener('pointerdown', this.handlePointerDown, options)
    root.addEventListener('pointermove', this.handlePointerMove, options)
    root.addEventListener('pointerup', this.cancelGesture, options)
    root.addEventListener('pointercancel', this.cancelGesture, options)
    root.addEventListener('scroll', this.cancelGesture, { ...options, capture: true })
    document.addEventListener('visibilitychange', this.handleVisibility, options)
    window.addEventListener('pagehide', this.handlePageHide, options)
  }

  /** Cancel delayed flags before scrolling, changing boards, or disposing the app. */
  readonly cancelGesture = (): void => {
    this.rightClick.cancel()
    clearTimeout(this.longPress)
    this.longPress = undefined
    this.touchStart = null
  }

  /** Release every listener and pending gesture, including document/window listeners. */
  dispose(): void {
    this.rightClick.dispose()
    this.cancelGesture()
    this.listeners.abort()
  }

  /** Route delegated button clicks by their semantic data attribute. */
  private readonly handleClick = (event: MouseEvent): void => {
    if (event.target instanceof Element && event.target.closest('a')) {
      this.actions.feedback('tap')
    }

    const target =
      event.target instanceof Element ? event.target.closest<HTMLElement>('button') : null

    if (!target) {
      return
    }

    const { cell, mode, recordMode, action } = target.dataset

    if (cell !== undefined) {
      if (!this.suppressTouchClick()) {
        this.actions.play(Number(cell))
      }
    } else if (action) {
      // The operation cycle also displays data-mode; its explicit command takes precedence.
      const command = parseCommand(action)

      if (command) {
        this.actions.command(command)
      }
    } else if (mode) {
      const difficulty = parseDifficulty(mode)

      if (difficulty) {
        this.actions.selectDifficulty(difficulty)
      }
    } else if (recordMode) {
      const difficulty = parseDifficulty(recordMode)

      if (difficulty && difficulty !== 'custom') {
        this.actions.selectRecords(difficulty)
      }
    }
  }

  /** Replace the board context menu with its public mark/quick-open shortcut. */
  private readonly handleContextMenu = (event: MouseEvent): void => {
    const cell = this.cellTarget(event.target)

    if (!cell) {
      return
    }

    event.preventDefault()

    if (!this.suppressTouchClick()) {
      this.actions.secondary(Number(cell.dataset['cell']))
    }
  }

  /** Convert a form submission into values before the controller may replace its DOM. */
  private readonly handleSubmit = (event: SubmitEvent): void => {
    if (event.target instanceof HTMLFormElement) {
      const submission = parseSubmission(event.target.id, new FormData(event.target))

      if (submission) {
        event.preventDefault()
        this.actions.submit(submission)
      }
    }
  }

  /** Acknowledge edits to names and numeric settings without sounding on page rendering. */
  private readonly handleInput = (event: Event): void => {
    if (event.target instanceof HTMLInputElement) {
      this.actions.feedback('input')
    }
  }

  /** Native form validation prevents submit, so acknowledge rejected values here. */
  private readonly handleInvalid = (): void => {
    this.actions.feedback('blocked')
  }

  /** Track cell focus so Tab returns to the player's last board position. */
  private readonly handleFocus = (event: FocusEvent): void => {
    const cell = this.cellTarget(event.target)

    if (cell) {
      this.actions.rememberFocus(Number(cell.dataset['cell']))
    }
  }

  /** Handle shortcuts outside form controls and keep movement inside board bounds. */
  private readonly handleKey = (event: KeyboardEvent): void => {
    // The language menu owns its keys; other Tab moves receive the same soft feedback.
    if (
      event.key === 'Tab' &&
      !(event.target instanceof Element && event.target.closest('.language-picker'))
    ) {
      this.actions.feedback('navigate')
    }

    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.isComposing ||
      (event.target instanceof Element && event.target.closest('.language-picker')) ||
      this.actions.dialogOpen ||
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLSelectElement ||
      event.target instanceof HTMLTextAreaElement ||
      (event.target instanceof HTMLElement && event.target.isContentEditable)
    ) {
      return
    }

    const key = event.key.toLowerCase()

    if (key === '?') {
      event.preventDefault()
      this.actions.command('help')
      return
    }
    if (key === 'p' || key === 'n') {
      event.preventDefault()
      this.actions.command(key === 'p' ? 'pause' : 'new')

      return
    }

    const cell = this.cellTarget(event.target)

    if (!cell) {
      return
    }

    const index = Number(cell.dataset['cell'])

    if (key === 's' || key === 'c') {
      event.preventDefault()
      if (key === 's') this.actions.annotate(index)
      else this.actions.chord(index)
    } else if (key === 'f' || key === ' ' || key === 'enter') {
      event.preventDefault()
      this.actions.play(index, key === 'f' ? true : undefined)
    } else {
      const navigation = parseNavigation(key)

      if (navigation && this.actions.navigate(index, navigation)) {
        event.preventDefault()
      }
    }
  }

  /** Begin a touch/pen hold; scrolling or release cancels it before the deadline. */
  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (!event.isPrimary || event.button !== 0) {
      this.cancelGesture()
      return
    }
    // A real new press must not inherit suppression of the preceding hold's synthetic click.

    this.lastTouchAction = -Infinity

    const cell = this.cellTarget(event.target)

    if (!cell) {
      return
    }

    // Touch holds run later; unlock now while browser user activation is still available.

    this.actions.prepareAudio()
    if (event.pointerType === 'mouse') return

    this.cancelGesture()
    this.touchStart = { x: event.clientX, y: event.clientY }

    // A hold acts on the original cell, then suppresses the synthetic click/menu.
    this.longPress = window.setTimeout(() => {
      this.lastTouchAction = performance.now()
      this.actions.secondary(Number(cell.dataset['cell']))
      this.touchStart = null
      this.longPress = undefined
    }, 450)
  }

  /** Distinguish deliberate long presses from dragging a wide board to scroll. */
  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (
      this.touchStart &&
      Math.hypot(event.clientX - this.touchStart.x, event.clientY - this.touchStart.y) > 10
    ) {
      this.cancelGesture()
    }
  }

  /** Visibility loss must also cancel a pending gesture and any dialog-owned resume. */
  private readonly handleVisibility = (): void => {
    if (document.hidden) {
      this.handlePageHide()
    }
  }

  /** Save and pause before navigation, including pages retained in the back/forward cache. */
  private readonly handlePageHide = (): void => {
    this.cancelGesture()
    this.actions.suspend()
  }

  /** Find a cell through nested icon elements without relying on the direct target. */
  private cellTarget(target: EventTarget | null): HTMLElement | null {
    return target instanceof Element ? target.closest<HTMLElement>('[data-cell]') : null
  }

  /** Ignore the duplicate click/context menu browsers emit after a touch action. */
  private suppressTouchClick(): boolean {
    return performance.now() - this.lastTouchAction < 700
  }
}
