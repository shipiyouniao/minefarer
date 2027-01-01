import { message, translations } from '../i18n.js'
import { routeHref } from './navigation.js'
import { laneObjective } from './causeway-view.js'
import { variantCopy } from './variant-copy.js'
import type { Language } from '../types/localization.js'
import type { Expedition } from '../types/variants.js'

/** Move the live controls once the field owns the viewport. The fallback retains its keyboard layout. */
export function frameRoom(root: HTMLElement, run: Expedition, l: Language): void {
  const board = root.querySelector<HTMLElement>('.dungeon-field')
  const panel = root.querySelector<HTMLElement>('.run-sidebar')
  const body = root.querySelector<HTMLElement>('.variant-content')
  const heading = panel?.querySelector<HTMLElement>('.variant-heading')
  if (
    !body ||
    !board ||
    !panel ||
    !heading ||
    body.querySelector('.room-details') ||
    !body.querySelector('.action-dock') ||
    board.classList.contains('guardian-shot')
  )
    return
  const dock = body.querySelector<HTMLElement>('.action-dock')!
  const overview = panel.querySelector('.run-overview')!
  const title = heading.querySelector('h2')?.textContent
  const pressureInfo = board.querySelector('.river-survey-key')
  if (pressureInfo) overview.after(pressureInfo)
  const controls = heading.querySelector('.game-heading-actions')
  if (!run.departure.campaign && controls && !controls.querySelector('a')) {
    const back = document.createElement('a')
    back.className = 'campaign-world-return'
    back.href = routeHref({ page: 'recollection' }, l)
    back.dataset['route'] = ''
    back.dataset['lantern'] = ''
    back.textContent = message(l, 'recollection.title')
    controls.prepend(back)
  }
  // Keep controls outside the scroll panel so a long combat log cannot bury them.
  body.append(dock)
  const tasks = body.querySelectorAll<HTMLElement>(
    ':scope > :not(.board-play-area,.action-dock),.tide-playbar,.magnetic-playbar,.mirror-comparison',
  )
  for (const target of [...tasks].reverse()) overview.after(target)
  const hint = dock.querySelector('.causeway-hint')
  if (hint) overview.after(hint)
  const extra = document.createElement('button')
  extra.type = 'button'
  extra.className = 'room-details'
  extra.setAttribute('aria-label', message(l, 'field.roomDetails'))
  extra.title = message(l, 'field.roomDetails')
  const vitality =
    run.encounter || run.convoy
      ? ''
      : '　♥ ' + run.health + '/' + run.maxHealth + (run.shields ? ' +' + run.shields : '')
  extra.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 8h10M7 12h10M7 16h6"/></svg>'
  extra.append(
    (run.departure.campaign === 'white-sail-v1'
      ? message(l, 'sail.title')
      : run.causeway?.lane
        ? message(l, 'lane.skiffs', {
            n: run.causeway.lane.moorings.filter((i) => run.travelled.includes(i)).length,
          })
        : variantCopy(l).floor + ' ' + run.floor) + vitality,
  )
  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'room-close'
  close.textContent = '×'
  close.setAttribute('aria-label', message(l, 'field.hideRoom'))
  const pause = document.createElement('button')
  pause.type = 'button'
  pause.className = 'room-pause'
  pause.setAttribute('aria-label', translations[l].pause)
  pause.title = translations[l].pause
  pause.innerHTML =
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3" height="12" rx="1"/><rect x="10" y="2" width="3" height="12" rx="1"/></svg>'
  pause.onclick = () => heading.querySelector<HTMLButtonElement>('[data-control=pause]')?.click()
  const band = document.createElement('div')
  band.className = 'room-band'
  if (run.causeway?.lane) band.classList.add('mill-band')
  band.append(extra, pause)
  const objective = panel.querySelector<HTMLElement>(
    '.signal-objective strong,.pressure-objective strong,.tide-playbar strong,.magnetic-playbar strong',
  )
  const tag = document.createElement('span')
  tag.textContent =
    run.causeway?.lane && run.causeway.planks.length > 1
      ? laneObjective(l, run)
      : objective?.textContent || title || ''
  band.append(tag)
  const blind = document.createElement('button')
  blind.className = 'room-blind'
  blind.type = 'button'
  blind.tabIndex = -1
  blind.setAttribute('aria-label', message(l, 'field.hideRoom'))
  /** A drawer remains on the same board and never remounts the renderer or changes the camera. */
  const toggle = (open: boolean): void => {
    panel.classList.toggle('is-shown', open)
    extra.setAttribute('aria-expanded', String(open))
    if (open) close.focus({ preventScroll: true })
    else extra.focus({ preventScroll: true })
  }
  extra.onclick = () => toggle(true)
  extra.setAttribute('aria-expanded', 'false')
  close.onclick = blind.onclick = () => toggle(false)
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('is-shown')) toggle(false)
  })
  heading.append(close)
  panel.id = 'room-panel'
  extra.setAttribute('aria-controls', panel.id)
  board.append(band)
  panel.after(blind)
  body.classList.toggle('with-river', !!(run.pressure || run.causeway || run.convoy))
  if (run.convoy) {
    const convoy = dock.querySelector('.convoy-controls')
    const current = convoy?.querySelector('.is-selected')
    if (convoy && current) {
      const row = document.createElement('div')
      row.className = 'chosen-boat'
      for (const node of [...current.querySelectorAll('small,.convoy-options')]) row.append(node)
      convoy.querySelector('.convoy-orders')?.after(row)
    }
  }
  if (run.rail) {
    const rail = panel.querySelector('.rail-controls')
    if (rail) dock.prepend(rail)
  }
}
