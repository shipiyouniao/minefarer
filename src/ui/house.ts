import type { CampSession } from '../application/camp-session.js'
import type { Language } from '../types/localization.js'
import type { Decoration, HouseAction } from '../types/town.js'
import { index } from '../game/wild-country.js'
import {
  alcoves,
  cottageX,
  cottageZ,
  cottage,
  cropTime,
  extensionCost,
  furnishings,
  ripeness,
} from '../game/house.js'
import { message, translations } from '../i18n.js'
import { variantCopy } from './variant-copy.js'

/** The same labels are used for all alcoves. */
function name(l: Language, piece: Decoration): string {
  switch (piece) {
    case 'first-bell':
      return message(l, 'field.boatBell')
    case 'seven-sails':
      return message(l, 'field.boatModel')
    case 'desk':
      return message(l, 'field.desk')
    case 'bed':
      return message(l, 'field.bed')
    case 'vase':
      return message(l, 'field.vase')
    case 'cabinet':
      return message(l, 'field.cabinet')
    case 'empty':
      return message(l, 'field.emptySpace')
  }
}

/** Only show actions belonging to the person or garden the traveler actually reached. */
export function household(
  root: HTMLElement,
  l: Language,
  camp: CampSession,
  mode: 'carpenter' | 'cottage' | 'garden',
  refresh: () => void,
): void {
  const d = document.createElement('dialog')
  d.className = 'field-settings household'
  const heading =
    mode === 'garden'
      ? message(l, 'field.garden')
      : mode === 'carpenter'
        ? message(l, 'field.carpenter')
        : message(l, 'field.furnish')
  d.setAttribute('aria-label', heading)
  d.innerHTML = `<form method="dialog"><header><h2>${heading}</h2><button aria-label="${translations[l].close}">×</button></header><section></section></form>`
  const section = d.querySelector('section')!
  let timer = 0
  /** Apply one action, then let the updated geometry appear through the same camera. */
  const apply = (a: HouseAction): void => {
    if (!camp.house(a, Date.now())) return
    d.close()
    refresh()
  }
  /** Keep each plot a single action. A growing crop cannot be overwritten accidentally. */
  const button = (text: string, a: HouseAction, disabled = false): HTMLButtonElement => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'field-accept'
    b.disabled = disabled
    b.textContent = text
    b.onclick = () => apply(a)
    section.append(b)
    return b
  }
  const p = camp.story,
    house = p.hero?.house ?? cottage
  const note = document.createElement('p')
  section.append(note)
  if (mode === 'carpenter') {
    note.textContent = house.extended ? message(l, 'field.addRoomDone') : message(l, 'field.hire')
    if (!house.extended) {
      const money = camp.camp.supplies
      note.append(document.createElement('br'), variantCopy(l).supplies + ' · ' + money)
      button(
        message(l, 'field.addRoom', { n: extensionCost }),
        { type: 'extend' },
        money < extensionCost,
      )
    }
  } else if (mode === 'garden' && !p.hero?.pastimes?.tools.includes('hoe')) {
    note.textContent = message(l, 'field.noHoe')
  } else if (mode === 'garden') {
    note.textContent = message(l, 'field.radishes', { n: house.radishes })
    const plots = house.planted.map((_, slot) => button('', { type: 'plot', slot }))
    /** Update just the labels, preserving keyboard focus as crops ripen. */
    const update = (): void => {
      const now = Date.now()
      house.planted.forEach((time, i) => {
        const b = plots[i]!,
          s = ripeness(time, now)
        b.disabled = s === 'growing' || (s === 'ready' && house.radishes >= 999)
        b.textContent =
          String(i + 1) +
          '　' +
          (s === 'bare'
            ? message(l, 'field.sow')
            : s === 'ready'
              ? message(l, 'field.harvest')
              : message(l, 'field.sprout', { n: Math.ceil((time + cropTime - now) / 1000) }))
      })
    }
    update()
    timer = window.setInterval(() => {
      if (!d.isConnected) {
        clearInterval(timer)
        return
      }
      update()
    }, 500)
    button(
      message(l, 'field.eatRadish'),
      { type: 'eat' },
      !house.radishes || (p.trail?.health ?? 3) >= 3,
    )
  } else {
    note.textContent = house.extended
      ? message(l, 'field.addRoomDone')
      : message(l, 'field.upgradeHint')
    const items = furnishings(p.hero?.keel)
    for (const [slot, selected] of house.decor.slice(0, house.extended ? 6 : 4).entries()) {
      const row = document.createElement('label')
      row.textContent =
        slot >= 4
          ? message(l, 'field.backRooms') + (slot === 4 ? ' ①' : ' ②')
          : (slot % 2 ? message(l, 'field.rightSide') : message(l, 'field.leftSide')) +
            (slot < 2 ? ' ①' : ' ②')
      const select = document.createElement('select')
      items.forEach((piece) =>
        select.add(new Option(name(l, piece), piece, false, piece === selected)),
      )
      select.disabled = p.trail?.position === index(cottageX, cottageZ) + alcoves[slot]!
      select.onchange = () => {
        const piece = items[select.selectedIndex]
        if (piece) apply({ type: 'place', slot, piece })
      }
      row.append(select)
      section.append(row)
    }
  }
  d.onclose = () => {
    clearInterval(timer)
    d.remove()
  }
  root.append(d)
  d.showModal()
}
