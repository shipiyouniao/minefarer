import { message, translations } from '../i18n.js'
import { beastHealth, species as roster } from '../game/ecology.js'
import type { Adventurer } from '../types/adventurer.js'
import type { Language } from '../types/localization.js'
import type { Beast } from '../types/wildlife.js'
import type { AdventureField } from './adventure-field.js'
import { speciesName } from './wildlife.js'
import { worldSceneName } from './world-copy.js'

/** Notes stay out of combat and are only composed for a recorded species. */
function notes(l: Language, b: Beast): readonly string[] {
  switch (b) {
    case 'fox':
      return [message(l, 'field.beastFox'), message(l, 'field.patternFox')]
    case 'stag':
      return [message(l, 'field.beastStag'), message(l, 'field.patternStag')]
    case 'ray':
      return [message(l, 'field.beastRay'), message(l, 'field.patternRay')]
    case 'moth':
      return [message(l, 'field.beastMoth'), message(l, 'field.patternMoth')]
  }
}

/** Field notes stay available as the local population changes. */
export function bestiary(
  root: HTMLElement,
  l: Language,
  hero: Adventurer | undefined,
  field: AdventureField,
): void {
  const known = roster
    .filter((d) => hero?.bestiary?.includes(d.id))
    .filter(
      (d, i, all) =>
        all.findIndex((a) => a.beast === d.beast && a.level === d.level && a.area === d.area) === i,
    )
  const species = [...new Set(known.map((d) => d.beast))]
  const dlg = document.createElement('dialog')
  dlg.className = 'field-settings field-bestiary'
  dlg.setAttribute('aria-labelledby', 'bestiary-heading')
  dlg.innerHTML = `<form method="dialog"><header><h2 id="bestiary-heading">${message(l, 'field.bestiary')}</h2><button aria-label="${translations[l].close}">×</button></header></form>`
  const form = dlg.querySelector('form')!
  root.append(dlg)
  if (!species.length) {
    const empty = document.createElement('p')
    empty.textContent = message(l, 'field.unrecorded')
    form.append(empty)
    dlg.onclose = () => dlg.remove()
    dlg.showModal()
    return
  }
  const nav = document.createElement('nav')
  nav.setAttribute('aria-label', message(l, 'field.bestiary'))
  const body = document.createElement('div')
  body.className = 'specimen-body'
  const slot = field.active ? document.createElement('div') : null
  const entry = document.createElement('section')
  entry.setAttribute('aria-live', 'polite')
  body.append(entry)
  form.append(nav, body)
  if (slot) {
    slot.className = 'gear-portrait'
    body.prepend(slot)
    for (const direction of [-1, 1]) {
      const turn = document.createElement('button')
      turn.type = 'button'
      turn.textContent = direction < 0 ? '↶' : '↷'
      turn.setAttribute(
        'aria-label',
        direction < 0 ? message(l, 'field.turnLeft') : message(l, 'field.turnRight'),
      )
      turn.onclick = () => field.turnPortrait(direction)
      slot.append(turn)
    }
  }
  /** List only actual victories, including different levels of the same animal. */
  const show = (kind: Beast): void => {
    for (const el of nav.querySelectorAll('button'))
      el.setAttribute('aria-pressed', String(el.dataset['species'] === kind))
    const [intro, attack] = notes(l, kind)
    const rows = known
      .filter((d) => d.beast === kind)
      .map(
        (d) =>
          `<li><span>${worldSceneName(l, d.area)}</span><span>${message(l, 'field.rank', { n: d.level })}</span><b>${message(l, 'field.beastHp')} ${beastHealth(d)}</b></li>`,
      )
      .join('')
    entry.innerHTML = `<h2>${speciesName(l, kind)}</h2><ul>${rows}</ul><p>${intro}</p><h3>${message(l, 'field.attackStyle')}</h3><p>${attack}</p>`
    entry.scrollTop = 0
    if (slot) field.portrait(slot, hero?.worn ?? [], kind)
  }
  for (const kind of species) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = speciesName(l, kind)
    button.dataset['species'] = kind
    button.onclick = () => show(kind)
    nav.append(button)
  }
  dlg.onclose = () => {
    if (slot && dlg.isConnected) field.portrait(null, hero?.worn ?? [])
    dlg.remove()
  }
  dlg.showModal()
  show(species[0]!)
}
