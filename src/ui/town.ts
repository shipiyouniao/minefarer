import { message, translations } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { Trade, Premises, Counter, Residence } from '../types/town.js'
import type { RegionalCampId } from '../types/regional-camp.js'
import { buildings } from '../game/towns.js'
import { keeperName } from './neighbors.js'
import { campPageName, shopCategoryName } from './camp-copy.js'

/** Street signs and the directory show the same storefront names. */
export function tradeName(l: Language, t: Trade): string {
  switch (t) {
    case 'cottage':
      return message(l, 'field.cottage')
    case 'carpenter':
      return message(l, 'field.carpenter')
    case 'kitchen':
      return message(l, 'field.kitchen')
    case 'clockshop':
      return message(l, 'field.clockshop')
    case 'post':
      return message(l, 'field.post')
    case 'fisher':
      return message(l, 'field.fisher')
    case 'boatshop':
      return message(l, 'field.boatshop')
    case 'loft':
      return message(l, 'field.loft')
  }
  return t === 'forge'
    ? message(l, 'field.forge')
    : t === 'inn'
      ? message(l, 'field.inn')
      : campPageName(l, t)
}

/** Signboards name the building. Interior tags name the service at a specific counter. */
export function buildingName(l: Language, t: Trade): string {
  if (t === 'missions') return message(l, 'field.guild')
  if (t === 'professions') return message(l, 'field.temple')
  if (t === 'achievements') return message(l, 'field.hall')
  if (t === 'equipment') return message(l, 'field.outfitter')
  if (t === 'shop') return message(l, 'field.market')
  return tradeName(l, t)
}
/** Reuse shop categories and camp service names in all locales. */
export function counterName(l: Language, c: Counter): string {
  const name = keeperName(l, c)
  const role = counterRole(l, c)
  return name && name !== role ? name + ' · ' + role : role
}
/** A resident's trade is separate from their name. */
export function counterRole(l: Language, c: Counter): string {
  switch (c.trade) {
    case 'kitchen':
      return message(l, 'field.kitchenNPC')
    case 'clockshop':
      return message(l, 'field.clockshopNPC')
    case 'post':
      return message(l, 'field.postNPC')
    case 'fisher':
      return message(l, 'field.fisherNPC')
    case 'boatshop':
      return message(l, 'field.boatshopNPC')
    case 'loft':
      return message(l, 'field.loftNPC')
  }
  return c.trade === 'shop' ? shopCategoryName(l, c.category) : tradeName(l, c.trade)
}

/** A home remains visitable even before the local errand or after it is resolved. */
export function residence(t: Trade): t is Residence {
  return (
    t === 'kitchen' ||
    t === 'post' ||
    t === 'clockshop' ||
    t === 'loft' ||
    t === 'fisher' ||
    t === 'boatshop'
  )
}
/** A few inhabitants can respond to a changed world without adding another vendor panel. */
export function conversation(
  l: Language,
  t: Residence,
  p: import('../types/story.js').StoryProgress,
): string {
  switch (t) {
    case 'kitchen':
      if (p.hero?.letter === 'mail') return message(l, 'field.mailResult')
      if (p.hero?.letter === 'supper') return message(l, 'field.supperResult')
      if (p.hero?.letter === 'missed') return message(l, 'field.noLetter')
      if (p.hero?.letter === 'late') return message(l, 'field.kitchenLate')
      return p.facts?.includes('toma-rescued')
        ? message(l, 'field.kitchenAfter')
        : message(l, 'field.kitchenBefore')
    case 'clockshop':
      return message(l, 'field.clockshopLine')
    case 'post':
      return message(l, 'field.postLine')
    case 'loft':
      return message(l, 'field.loftLine')
    case 'boatshop':
      return message(l, 'field.boatshopLine')
    case 'fisher':
      return p.facts?.includes('wreck-silenced')
        ? message(l, 'field.fisherAfter')
        : message(l, 'field.fisherBefore')
  }
}
/** Read a keepsake left by a resident. Unclaimed supplies stay in the chest until arrival. */
export function memento(l: Language, t: Trade): string {
  switch (t) {
    case 'kitchen':
      return message(l, 'field.receipt')
    case 'clockshop':
      return message(l, 'field.spindleNote')
    case 'boatshop':
      return message(l, 'field.manifest')
    case 'fisher':
      return message(l, 'field.fare')
    default:
      return ''
  }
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
    button.innerHTML = `<span>${buildingName(l, b.trade)}</span><small>${message(l, 'field.walk')} →</small>`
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
