/** Scroll only the board and only when the target falls outside its usable rectangle. */
export function followTile(target: HTMLElement | null, center = false): void {
  const port = target?.closest<HTMLElement>('.board-viewport')
  if (!target || !port) return
  const tile = target.getBoundingClientRect()
  const frame = port.getBoundingClientRect()
  const margin = Math.min(tile.width, 48)
  /** Keep a neighbor visible for the next move, and let the browser clamp at edges. */
  const delta = (start: number, end: number, origin: number, size: number): number =>
    center
      ? (start + end - size) / 2 - origin
      : start < origin + margin
        ? start - origin - margin
        : end > origin + size - margin
          ? end - origin - size + margin
          : 0
  port.scrollBy(
    delta(tile.left, tile.right, frame.left, port.clientWidth),
    delta(tile.top, tile.bottom, frame.top, port.clientHeight),
  )
}

/** Measure actual chrome once per layout, never from the scrollable board's own height. */
export function mountBoardViewport(root: HTMLElement): () => void {
  const ports = [...root.querySelectorAll<HTMLElement>('.board-viewport')]
  const dock = root.querySelector<HTMLElement>('.action-dock, .story-dock')
  const host = root.closest<HTMLElement>('.ruleset-host') ?? root
  const app = root.closest<HTMLElement>('#app')
  const previous = app?.style.getPropertyValue('--dock-space') ?? ''
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  /** Use layout coordinates so scene entrance transforms and pan offsets never affect scale. */
  const measure = (): void => {
    const reserve = dock?.offsetHeight ?? 0
    // Free play reserves both HUD bands in its scene layout, including split-screen Twin.
    if (host.classList.contains('free-game')) return
    if (reserve && app && !dock?.matches('.story-dock'))
      app.style.setProperty('--dock-space', reserve + 'px')
    const bottom = Math.min(window.innerHeight - reserve, host.getBoundingClientRect().bottom)
    const first = ports[0]
    if (!first || !first.clientWidth) return
    const top = first.getBoundingClientRect().top + host.scrollTop
    const available = Math.floor(bottom - top - 12)
    for (const port of ports) {
      const height = Math.max(Math.min(300, Math.floor(bottom * 0.72)), available)
      port.style.setProperty('--play-height', height + 'px')
      // The camera fills the panel, including the space occupied by the original grid heading.
      // Size it before WebGL mounts so the lesson's observer never sees an interim frame height.
      const frame = port.closest<HTMLElement>('.variant-board-panel')
      if (frame) {
        const panelTop = frame.getBoundingClientRect().top + host.scrollTop
        const room = Math.max(
          Math.min(300, Math.floor(bottom * 0.72)),
          Math.floor(bottom - panelTop - 13),
        )
        if (frame.style.getPropertyValue('--field-room') !== room + 'px')
          frame.style.setProperty('--field-room', room + 'px')
      }
    }
  }
  let pendingMeasure = 0
  const observer = new ResizeObserver(() => {
    // A wrapping transport dock resizes the observed host and WebGL canvas together.
    // Apply the reservation outside this delivery so the browser can notify both.
    if (!host.classList.contains('stage-loading') && !ports[0]?.closest('.dungeon-field')) {
      measure()
      return
    }
    if (!pendingMeasure)
      pendingMeasure = requestAnimationFrame(() => {
        pendingMeasure = 0
        measure()
      })
  })
  if (dock) observer.observe(dock)
  observer.observe(host)
  for (const element of root.querySelectorAll(
    '.site-header, .board-frame-heading, .story-banner, .variant-content > :not(.board-play-area), .river-survey-key',
  ))
    observer.observe(element)
  window.addEventListener(
    'resize',
    () => {
      measure()
      followTile(
        root.querySelector('.convoy-focus') ?? root.querySelector('.player-cell, .story-traveler'),
      )
    },
    options,
  )
  measure()

  for (const port of ports) {
    let pointer = -1
    let x = 0,
      y = 0,
      left = 0,
      top = 0
    let panning = false
    // Touch/pen retain native scrolling, including the existing long-press cancellation.
    port.addEventListener(
      'pointerdown',
      (event) => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return
        panning = false
        if (port.scrollWidth <= port.clientWidth && port.scrollHeight <= port.clientHeight) return
        pointer = event.pointerId
        x = event.clientX
        y = event.clientY
        left = port.scrollLeft
        top = port.scrollTop
      },
      options,
    )
    port.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId !== pointer || !(event.buttons & 1)) return
        const dx = x - event.clientX,
          dy = y - event.clientY
        if (!panning && Math.hypot(dx, dy) < 6) return
        if (!panning) {
          port.setPointerCapture(pointer)
          panning = true
          port.classList.add('is-panning')
        }
        port.scrollTo(left + dx, top + dy)
      },
      options,
    )
    /** Never turn a completed drag into a reveal. */
    const release = (event: PointerEvent): void => {
      if (event.pointerId !== pointer) return
      pointer = -1
      port.classList.remove('is-panning')
    }
    window.addEventListener('pointerup', release, options)
    window.addEventListener('pointercancel', release, options)
    port.addEventListener(
      'click',
      (event) => {
        if (panning && event.detail) {
          event.stopPropagation()
          event.preventDefault()
        }
        panning = false
      },
      { ...options, capture: true },
    )
  }
  return () => {
    listeners.abort()
    observer.disconnect()
    cancelAnimationFrame(pendingMeasure)
    if (app) {
      if (previous) app.style.setProperty('--dock-space', previous)
      else app.style.removeProperty('--dock-space')
    }
  }
}
