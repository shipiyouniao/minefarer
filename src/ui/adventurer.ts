import { TitleMenu } from './title-menu.js'
import { titleTemplate } from './title-template.js'
import { parseVariantCommand } from './variant-input.js'
import { buildings } from '../game/towns.js'
import { buildingName, memento } from './town.js'
import { character, GEAR, STARTER } from '../game/adventurer.js'
import { showFieldSheet, type AdventureField } from './adventure-field.js'
import type { CampSession } from '../application/camp-session.js'
import { recipes } from '../game/pastimes.js'
import { label as meal } from './trade-copy.js'
import type { Gear, GearId } from '../types/adventurer.js'
import type { Language } from '../types/localization.js'
import type { SoundEffects } from '../types/audio.js'
import { message, translations } from '../i18n.js'
import { variantCopy } from './variant-copy.js'

/** Read each name from the same catalog as the task journal. */
function label(l: Language, id: GearId): string {
  switch (id) {
    case 'paring':
      return message(l, 'field.paring')
    case 'knife':
      return message(l, 'field.knife')
    case 'sabre':
      return message(l, 'field.sabre')
    case 'coat':
      return message(l, 'field.coat')
    case 'mail':
      return message(l, 'field.mail')
    case 'shoes':
      return message(l, 'field.shoes')
    case 'waders':
      return message(l, 'field.waders')
  }
}

/** Present the same slot names for missing equipment and items the traveler owns. */
function partName(l: Language, slot: Gear['slot']): string {
  return slot === 'weapon'
    ? message(l, 'field.weapon')
    : slot === 'armor'
      ? message(l, 'field.body')
      : message(l, 'field.feet')
}

/** Small inventory silhouettes reflect both the gear slot and its tier. */
function stamp(g: Gear): string {
  const ink = g.cost >= 180 ? '#4db4ba' : '#cc8841'
  const shape =
    g.slot === 'weapon'
      ? '<path d="m18 36 3-8L38 10l10-3-3 11-18 17z" fill="#d6e3ee"/><path d="m15 30 12 12m-8-5L9 46m-2-3 6 6" fill="none" stroke="#edae44" stroke-width="5"/>'
      : g.slot === 'armor'
        ? '<path d="m11 11 9-5q8 16 16 0l9 5-5 14 4 20-16 5-16-5 4-20z"/><path d="m15 22 13 5 13-5m-26 9 13 5 13-5" stroke="#ffe699" fill="none"/><path d="m28 17 4 5-4 6-4-6z" fill="#ffdf8a"/>'
        : '<path d="M13 7h23l-3 21q13 3 15 11v5H10v-9l5-6z"/><path d="M12 13h25M10 41h38M17 21l15 4m-15 1 15-6" fill="none" stroke="#ffdb8e"/>'
  return `<svg aria-hidden="true" viewBox="0 0 56 56" stroke="#293950" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" fill="${ink}">${shape}</svg>`
}

/** Use the same gear list for purchases at the counter and free swaps on the road. */
export function gearSheet(
  root: HTMLElement,
  l: Language,
  camp: CampSession,
  forge: boolean,
  sounds: SoundEffects,
  field: AdventureField,
  changed: () => void,
  serve: (dish: import('../types/pastimes.js').Dish) => boolean,
  life: () => number,
): void {
  const dialog = document.createElement('dialog')
  dialog.className = 'field-settings gear-sheet'
  dialog.setAttribute('aria-labelledby', 'gear-title')
  dialog.innerHTML = `<form method="dialog"><header><h2 id="gear-title">${forge ? message(l, 'field.forge') : message(l, 'field.gear')}</h2><button aria-label="${translations[l].close}">×</button></header>
   <div class="gear-readout"></div>
   <div class="gear-content"><section><p>${forge ? message(l, 'field.forgehint') : message(l, 'field.gearhint')}</p><div class="gear-list"></div></section></div></form>`

  const slot = !forge && field.active ? document.createElement('div') : null
  if (slot) {
    dialog.classList.add('has-portrait')
    slot.className = 'gear-portrait'
    slot.innerHTML = `<button type="button" aria-label="${message(l, 'field.turnLeft')}">↶</button><span>${message(l, 'field.turnView')}</span><button type="button" aria-label="${message(l, 'field.turnRight')}">↷</button>`
    dialog.querySelector('.gear-content')!.prepend(slot)
    const turns = slot.querySelectorAll('button')
    turns[0]!.onclick = () => field.turnPortrait(-1)
    turns[1]!.onclick = () => field.turnPortrait(1)
  }
  let menu: TitleMenu | undefined
  if (!forge) {
    const host = document.createElement('div')
    host.className = 'gear-titles'
    const opened = camp.story.trail?.opened
    const keeps = buildings.filter((s) => s.chest !== undefined && opened?.includes(s.chest))
    if (keeps.length) {
      const found = document.createElement('details')
      const summary = document.createElement('summary')
      summary.textContent = message(l, 'field.keepsakes') + ' · ' + keeps.length
      found.append(summary)
      for (const shop of keeps) {
        const line = document.createElement('p')
        line.textContent = buildingName(l, shop.trade) + ' · ' + memento(l, shop.trade)
        found.append(line)
      }
      dialog.querySelector('.gear-content section')!.prepend(found)
    }
    dialog.querySelector('.gear-content section')!.prepend(host)
    /** Selecting a title must leave the portrait, scroll position and sheet intact. */
    const refreshTitle = (): void => {
      menu?.dispose()
      host.innerHTML = titleTemplate(l, camp.camp, 'gear-')
      menu = new TitleMenu(host.querySelector<HTMLElement>('.title-cabinet')!, (cue) =>
        sounds.play(cue),
      )
    }
    refreshTitle()
    host.onclick = (event) => {
      event.stopPropagation()
      const value =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>('[data-control]')?.dataset['control']
          : null
      const command = value ? parseVariantCommand(value) : null
      if (command?.type !== 'equip-title') return
      const changed = camp.title(command.value)
      sounds.play(changed ? 'confirm' : 'blocked')
      refreshTitle()
      host.querySelector<HTMLButtonElement>('.title-trigger')?.focus({ preventScroll: true })
    }
  }
  /** Recompute cost and stat deltas after each accepted transaction. */
  const paint = (): void => {
    const story = camp.story,
      hero = story.hero ?? STARTER,
      stats = character(story),
      money = camp.camp.supplies
    dialog.querySelector<HTMLElement>('.gear-readout')!.innerHTML =
      `<div class="gear-rank"><strong>${message(l, 'field.rank', { n: stats.level })}</strong><span>${message(l, 'field.xp')} ${stats.current} / ${stats.next}</span><progress value="${stats.current}" max="${stats.next}"></progress><b>${money} ${variantCopy(l).supplies}</b></div>
   <div class="gear-attrs"><span>${message(l, 'field.power')} <b>${stats.attack}</b></span><span>${message(l, 'field.defense')} <b>${stats.armor}</b></span><span>${message(l, 'field.speed')} <b>${stats.speed}</b></span></div>`
    if (slot && dialog.open) field.portrait(slot, hero.worn)
    const list = dialog.querySelector<HTMLElement>('.gear-list')!
    list.replaceChildren()
    if (!forge) {
      for (const r of recipes) {
        const n = hero.pastimes?.stock[r.name] ?? 0
        if (!n) continue
        const row = document.createElement('article')
        row.innerHTML = `<span aria-hidden="true">♨</span><div><small>${message(l, 'field.onPlate')}</small><strong>${meal(l, r.name)} × ${n}</strong></div><button type="button">${message(l, 'field.eatPlate')}</button>`
        const b = row.querySelector('button')!
        b.disabled = life() >= 3
        b.onclick = () => {
          if (!serve(r.name)) return
          sounds.play('confirm')
          paint()
        }
        list.append(row)
      }
      const shown = new Set<Gear['slot']>()
      for (const piece of GEAR) {
        if (shown.has(piece.slot)) continue
        shown.add(piece.slot)
        if (GEAR.some((other) => other.slot === piece.slot && hero.forged.includes(other.id)))
          continue
        const row = document.createElement('article')
        row.className = 'gear-empty'
        const title = partName(l, piece.slot)
        row.innerHTML = `${stamp(piece)}<div><small>${title}</small><strong>${message(l, 'field.empty')}</strong></div>`
        list.append(row)
      }
    }
    for (const item of GEAR) {
      if (
        forge &&
        (item.id === 'paring' ||
          (item.slot === 'weapon' && !story.completed.includes('meet-guide')))
      )
        continue
      const made = hero.forged.includes(item.id),
        worn = hero.worn.includes(item.id)
      if (!forge && !made) continue
      const row = document.createElement('article')
      const title = partName(l, item.slot)
      const bonus =
        item.slot === 'weapon'
          ? message(l, 'field.power')
          : item.slot === 'armor'
            ? message(l, 'field.defense')
            : message(l, 'field.speed')
      const reason = made
        ? worn
          ? message(l, 'field.remove')
          : message(l, 'field.wear')
        : money < item.cost
          ? message(l, 'field.short', { n: item.cost - money })
          : message(l, 'field.buyGear')
      row.classList.toggle('worn', worn)
      row.innerHTML = `${stamp(item)}<div><small>${title} · ${made ? message(l, 'field.owned') : item.cost + ' ' + variantCopy(l).supplies}</small><h3>${label(l, item.id)}</h3><span>${bonus} +${item.bonus}</span></div><button type="button" data-gear="${item.id}">${reason}</button>`
      const button = row.querySelector('button')!
      button.disabled = !made && item.cost > money
      button.onclick = () => {
        const ok = made ? camp.wear(item.id) : camp.forge(item.id)
        sounds.play(ok ? 'confirm' : 'blocked')
        const offset = dialog.querySelector('section')!.scrollTop
        paint()
        dialog.querySelector('section')!.scrollTop = offset
        dialog
          .querySelector<HTMLButtonElement>(`[data-gear="${item.id}"]`)
          ?.focus({ preventScroll: true })
      }
      list.append(row)
    }
    if (!forge && !hero.forged.length) {
      const empty = document.createElement('p')
      empty.textContent = message(l, 'field.craftHere')
      list.append(empty)
    }
  }
  paint()
  root.append(dialog)
  showFieldSheet(dialog, () => {
    menu?.dispose()
    if (dialog.isConnected) {
      if (slot) field.portrait(null, camp.story.hero?.worn ?? [])
      dialog.remove()
      changed()
    }
  })
  if (slot) field.portrait(slot, camp.story.hero?.worn ?? [])
}
