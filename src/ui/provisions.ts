import { canDine, dine } from '../game/trail-meals.js'
import { message, translations } from '../i18n.js'
import { variantCopy } from './variant-copy.js'
import { label } from './trade-copy.js'
import type { Language } from '../types/localization.js'
import type { Expedition } from '../types/variants.js'
import type { Dish } from '../types/pastimes.js'
import type { ExpeditionSession } from '../application/expedition-session.js'

/** Show only food the traveler has prepared. The button preview uses current health and caps. */
export function mealButton(
  stage: HTMLElement,
  session: ExpeditionSession,
  run: Expedition,
  l: Language,
  accept: (dish: Dish) => void,
  locked: () => boolean,
): void {
  if ((run.phase !== 'boss' && run.phase !== 'exploring') || run.convoy) return
  const packed = session.provisions
  if (!packed.length && !run.meal) return
  const b = document.createElement('button')
  b.className = 'trail-meal'
  b.type = 'button'
  b.disabled = !!run.meal
  b.title = run.meal ? message(l, 'field.enjoyed') : message(l, 'field.onPlate')
  b.setAttribute('aria-label', b.title)
  b.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 12h20c0 5-4 9-10 9S2 17 2 12Zm5-3c2-2-2-3 0-5m5 5c2-2-2-5 0-7m5 7c2-2-2-3 0-5"/></svg>'
  stage.querySelector('.field-tools')?.append(b)
  b.onclick = () => {
    if (!stage.isConnected || session.run !== run || locked()) return
    const d = document.createElement('dialog')
    d.className = 'field-settings meal-box'
    d.setAttribute('aria-label', b.title)
    d.innerHTML = `<form method="dialog"><header><h2>${b.title}</h2><button aria-label="${translations[l].close}">×</button></header><section><p>${message(l, 'field.onePlate')}</p></section></form>`
    const section = d.querySelector('section')!,
      t = variantCopy(l)
    for (const dish of session.provisions) {
      const choice = document.createElement('button')
      choice.type = 'button'
      choice.className = 'field-accept'
      choice.dataset['dish'] = dish
      choice.disabled = !canDine(run, dish)
      const after = dine(run, dish)
      const changes = (['health', 'probes', 'scans', 'shields'] as const)
        .filter((k) => after[k] > run[k])
        .map((k) => t[k] + ' +' + (after[k] - run[k]))
      choice.textContent = [label(l, dish), ...changes].join(' · ')
      choice.onclick = () => {
        if (!d.open || session.run !== run) return
        d.close()
        accept(dish)
      }
      section.append(choice)
    }
    d.onclose = () => d.remove()
    stage.append(d)
    d.showModal()
  }
}
