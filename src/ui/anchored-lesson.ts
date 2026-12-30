import type { LessonSurface } from '../types/anchored-lesson.js'

/** Mount an in-scene guide and keep it inside the visible board while its target scrolls. */
export function mountAnchoredLesson(
  root: HTMLElement,
  panel: HTMLElement,
  selector: string,
  surface?: LessonSurface,
): () => void {
  const frame = surface?.frame ?? root.querySelector<HTMLElement>('.variant-board-panel')
  const viewport = surface?.viewport ?? frame?.querySelector<HTMLElement>('.board-viewport')
  const dock = surface ? surface.dock : root.querySelector<HTMLElement>('.action-dock')
  if (!frame || !viewport) return () => {}

  const target = root.querySelector<HTMLElement>(selector)

  target?.classList.add('campaign-lesson-target')
  frame.classList.add('campaign-guide-frame')
  frame.append(panel)

  /** Recompute both viewport clipping and the target's current position after layout changes. */

  const position = (): void => {
    const bounds = frame.getBoundingClientRect()
    const projected = frame.querySelector<HTMLElement>('.field-surface')
    const board = (projected ?? viewport).getBoundingClientRect()
    const visibleBottom = Math.min(innerHeight, dock?.getBoundingClientRect().top ?? innerHeight)
    // The guide belongs to the board: scrolling to the sidebar must not pin it over other content.
    if (Math.min(board.bottom, visibleBottom) - Math.max(board.top, 0) < 96) {
      panel.hidden = true
      return
    }

    panel.hidden = false

    const tile = (
      projected && target?.matches('[data-cell]') ? frame.querySelector('.field-anchor') : target
    )?.getBoundingClientRect()
    const leftEdge = Math.max(board.left, 0) - bounds.left + 8
    // The vertical field toolbar includes the bag and bestiary even during the prologue.
    const tools =
      projected && surface ? frame.querySelector('.field-tools')?.getBoundingClientRect() : null
    const limit = tools && tools.height > tools.width ? tools.left : innerWidth
    const rightEdge = Math.min(board.right, limit) - bounds.left - 8
    if (tools) panel.style.maxWidth = Math.max(0, rightEdge - leftEdge) + 'px'
    const topEdge = Math.max(board.top, 0) - bounds.top + 8
    const bottomEdge = Math.min(board.bottom, visibleBottom) - bounds.top - 8

    // Prefer a full card below the target. When neither side fits, scroll the text on the
    // larger side and leave the actual tile (and its marker) available for interaction.
    const visible =
      tile &&
      tile.bottom > Math.max(0, board.top) &&
      tile.top < Math.min(board.bottom, visibleBottom) &&
      tile.right > board.left &&
      tile.left < board.right
    const below = visible ? tile.bottom - bounds.top + 14 : topEdge
    const above = visible ? tile.top - bounds.top - 14 : bottomEdge
    const roomAbove = above - topEdge
    const roomBelow = bottomEdge - below
    panel.style.maxHeight = ''
    panel.style.overflowY = 'visible'
    const naturalHeight = panel.offsetHeight
    const useBelow = visible && (roomBelow >= naturalHeight || roomBelow >= roomAbove)
    const room = useBelow ? roomBelow : roomAbove
    if (room < 60) {
      panel.hidden = true
      return
    }
    if (room < naturalHeight) {
      panel.style.maxHeight = Math.floor(room) + 'px'
      panel.style.overflowY = 'auto'
    }

    const width = panel.offsetWidth
    const x = visible ? tile.left + tile.width / 2 - bounds.left : (leftEdge + rightEdge) / 2
    const left = Math.max(leftEdge, Math.min(x - width / 2, rightEdge - width))
    const top = useBelow ? below : Math.max(topEdge, above - panel.offsetHeight)

    panel.removeAttribute('data-arrow')
    if (visible) {
      panel.dataset['arrow'] = useBelow ? 'up' : 'down'
      panel.style.setProperty('--guide-arrow', `${Math.max(18, Math.min(width - 18, x - left))}px`)
    }

    panel.style.left = `${left}px`
    panel.style.top = `${top}px`
  }
  const observer = new ResizeObserver(position)

  observer.observe(frame)
  observer.observe(panel)
  if (target) observer.observe(target)
  window.addEventListener('scroll', position, true)
  frame.addEventListener('project-lesson', position)
  window.addEventListener('resize', position)
  position()

  return () => {
    frame.removeEventListener('project-lesson', position)
    observer.disconnect()
    window.removeEventListener('scroll', position, true)
    window.removeEventListener('resize', position)
    target?.classList.remove('campaign-lesson-target')
    frame.classList.remove('campaign-guide-frame')
    panel.remove()
  }
}
