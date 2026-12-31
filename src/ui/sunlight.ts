import type { Prism, Beam } from '../types/prism.js'
import type { FieldTile } from '../types/field.js'
import type { Language } from '../types/localization.js'
import { message } from '../i18n.js'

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
