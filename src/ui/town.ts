import { message, translations } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { Trade, Premises } from '../types/town.js'
import type { RegionalCampId } from '../types/regional-camp.js'
import { buildings } from '../game/towns.js'
import { campPageName } from './camp-copy.js'

/** Street signs and the directory show the same storefront names. */
export function tradeName(l: Language, t: Trade): string {
  return t === 'forge'
    ? message(l, 'field.forge')
    : t === 'inn'
      ? message(l, 'field.inn')
      : campPageName(l, t)
}

/** Give keyboard and touch players a direct route to a real doorway. */
export function townDirectory(
  root: HTMLElement,
  l: Language,
  city: RegionalCampId,
  visit: (shop: Premises) => void,
): void {
  const dialog = document.createElement('dialog')
  dialog.className = 'field-settings town-guide'
  dialog.innerHTML = `<form method="dialog"><header><h2>${city === 'camp' ? message(l, 'field.forestCity') : message(l, 'field.riverCity')}</h2><button aria-label="${translations[l].close}">×</button></header><section></section></form>`
  const body = dialog.querySelector('section')!
  for (const b of buildings) {
    if (b.city !== city) continue
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset['trade'] = b.trade
    button.innerHTML = `<span>${tradeName(l, b.trade)}</span><small>${message(l, 'field.walk')} →</small>`
    button.onclick = () => {
      dialog.close()
      visit(b)
    }
    body.append(button)
  }
  dialog.onclose = () => dialog.remove()
  root.append(dialog)
  dialog.showModal()
}
