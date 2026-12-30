import type { Prism, Beam } from '../types/prism.js'
import type { FieldTile } from '../types/field.js'
import type { Language } from '../types/localization.js'
import { message, translations } from '../i18n.js'

/** No ray, socket or mirror is visible under a covered square. Numbers always stay readable. */
export function projectLight(
  tiles: FieldTile[],
  p: Prism,
  mask: number,
  beam: Beam,
  l: Language,
): void {
  for (const i of new Set([
    p.source,
    ...p.mirrors,
    ...p.sockets,
    ...p.forks,
    ...beam.light.keys(),
  ])) {
    const t = tiles[i]
    if (!t || t.kind !== 'open') continue
    const j = p.mirrors.indexOf(i)
    const icon =
      i === p.source
        ? 'sun'
        : p.sockets.includes(i)
          ? 'amber'
          : p.forks.includes(i)
            ? 'splitter'
            : j >= 0
              ? 'reflector'
              : ''
    const rays = beam.light.get(i) ?? 0
    if (!icon && !rays) continue
    tiles[i] = {
      ...t,
      rays,
      ...(icon
        ? {
            icon,
            heading: j >= 0 ? (mask >> j) & 1 : p.direction,
            lit: beam.hit.has(i) || beam.solved,
            tip: j >= 0 && !beam.solved ? message(l, 'field.sunTurn') : message(l, 'field.sunHint'),
          }
        : {}),
      ...(rays && !t.icon ? { tint: beam.solved ? '#82ddd3' : '#e7b673' } : {}),
    }
  }
}
/** A compact illustrated aid is available on request. It never interrupts an approach. */
export function sunGuide(root: HTMLElement, l: Language, outdoors = false): void {
  if (root.querySelector('dialog[open]')) return
  const d = document.createElement('dialog')
  d.className = 'field-settings sun-sheet'
  d.setAttribute('aria-label', message(l, 'field.sunHint'))
  d.innerHTML = `<form method="dialog"><header><h2>${message(l, 'field.sunHint')}</h2><button aria-label="${translations[l].close}">×</button></header><section>
 <svg viewBox="0 0 320 116" aria-hidden="true"><g stroke-width="4" stroke-linecap="round" fill="none"><path d="M34 88H110V28H223V88H290M223 28V8" stroke="#fed37c"/>
 <path d="m94 104 32-32m-32-28 32-32" stroke="#a2f0f3" stroke-width="10"/><path d="m223 15 15 26h-30z" fill="#7c69ad" stroke="#d0bdff"/>
 <path d="M210 75l26 26" stroke="#a2f0f3" stroke-width="10"/><circle cx="34" cy="88" r="12" fill="#ffc153" stroke="#fff5cf"/><path d="M223 1l7 7-7 7-7-7zM290 72l12 16-12 16-12-16z" fill="#ca7626" stroke="#fff2b2"/></g></svg>
 <p>${message(l, 'field.sunNote')}</p><p>${message(l, 'field.sunFork')}</p><strong>${outdoors ? message(l, 'field.sunWild') : message(l, 'field.sunSupply')}</strong></section></form>`
  d.onclose = () => d.remove()
  root.append(d)
  d.showModal()
}
