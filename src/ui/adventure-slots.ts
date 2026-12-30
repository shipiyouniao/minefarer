import { message, translations } from '../i18n.js'
import { adventureKey, probeSlot, copySlot, startSlot } from '../persistence/adventure-slots.js'
import { adventureSlots } from '../platform/adventure-storage.js'
import { character } from '../game/adventurer.js'
import type { VariantRepository } from '../persistence/variant-repository.js'
import type { Language } from '../types/localization.js'
import { routeHref } from './navigation.js'
import { worldSceneName } from './world-copy.js'
import { variantCopy } from './variant-copy.js'

/** The title and field share one picker. Opening it never starts a game. */
export function openSlots(
  root: HTMLElement,
  l: Language,
  repo: VariantRepository,
  mode: 'new' | 'continue' | 'manage' = 'manage',
): void {
  const storage = repo.slots
  if (!storage) return
  const d = document.createElement('dialog')
  d.className = 'field-settings slot-sheet'
  d.dataset['mode'] = mode
  const title =
    mode === 'new'
      ? message(l, 'field.newGame')
      : mode === 'continue'
        ? message(l, 'field.continueGame')
        : message(l, 'field.slots')
  d.setAttribute('aria-labelledby', 'slot-heading')
  d.innerHTML = `<form method="dialog"><header><h2 id="slot-heading">${title}</h2><button aria-label="${translations[l].close}">×</button></header><nav aria-label="${message(l, 'field.slots')}"></nav><section></section><p role="status" hidden></p></form>`
  const section = d.querySelector('section')!,
    nav = d.querySelector('nav')!,
    status = d.querySelector('p')!
  const size = 6
  let page = Math.floor((storage.slot - 1) / size)
  /** With stale data, repaint the live cards rather than retrying a destructive write. */
  const fail = (): void => {
    status.hidden = false
    status.textContent = message(l, 'field.slotFailure')
    if (mode === 'manage') return
    const guest = document.createElement('a')
    guest.href = routeHref({ page: 'story' }, l) + '&guest=1'
    guest.className = 'field-accept'
    guest.dataset['guestStart'] = ''
    guest.textContent = message(l, 'field.guest')
    status.append(guest)
  }
  /** Confirm only explicit overwrites. Keep the checkpoint pinned until the choice is complete. */
  const confirm = (text: string, action: () => void): void => {
    const dialog = document.createElement('dialog')
    dialog.className = 'field-settings slot-replace'
    dialog.setAttribute('aria-label', text)
    dialog.innerHTML = `<form method="dialog"><p></p><footer class="settings-actions"><button value="cancel" autofocus>${translations[l].cancel}</button><button value="replace" class="field-accept">${message(l, 'field.replace')}</button></footer></form>`
    dialog.querySelector('p')!.textContent = text
    dialog.onclose = () => {
      dialog.remove()
      if (dialog.returnValue === 'replace' && d.open) action()
    }
    d.append(dialog)
    dialog.showModal()
  }
  /** Decode only the six visible checkpoints, including their recovery status. */
  const paint = (): void => {
    try {
      section.replaceChildren()
      status.hidden = true
      for (const [i, b] of nav.querySelectorAll('button').entries())
        b.setAttribute('aria-current', String(i === page))
      const current = mode === 'manage' ? probeSlot(storage) : null
      for (const n of adventureSlots.slice(page * size, (page + 1) * size)) {
        const target = storage.at(n)
        const expected = target.getItem(adventureKey)
        const active = n === storage.slot
        const value = active && mode === 'manage' ? current : probeSlot(target)
        const card = document.createElement('article')
        card.dataset['slot'] = String(n)
        card.classList.toggle('active', active && !!value)
        card.classList.toggle('empty', !value)
        const head = document.createElement('strong')
        head.textContent =
          message(l, 'field.slot', { n }) +
          (active && value && mode === 'manage' ? ' · ' + message(l, 'field.activeSlot') : '')
        const line = document.createElement('p')
        card.append(head, line)
        section.append(card)
        if (value === 'protected') {
          line.textContent = message(l, 'field.protectedSlot')
          continue
        }
        if (value) {
          const p = value.story
          const where = p?.world?.active ?? (p?.arrived ? (p.campId ?? 'camp') : 'awakening')
          const level = p ? character(p).level : 1
          line.textContent =
            worldSceneName(l, where) + ' · ' + message(l, 'field.rank', { n: level })
          const money = document.createElement('small')
          money.textContent = value.camp.supplies.toLocaleString() + ' ' + variantCopy(l).supplies
          card.append(money)
        } else line.textContent = message(l, 'field.emptySlot')
        if ((mode === 'manage' && active) || (mode === 'continue' && !value)) continue
        const play = document.createElement('button')
        play.type = 'button'
        play.className = 'field-accept'
        play.dataset['playSlot'] = String(n)
        const newGame = mode === 'new' || !value
        play.textContent = newGame ? message(l, 'field.newGame') : message(l, 'field.loadSlot')
        play.setAttribute('aria-label', play.textContent + ' · ' + message(l, 'field.slot', { n }))
        /** Activate before bootstrapping, leaving any other running tabs bound to their own slot. */
        const enter = (): void => {
          try {
            if (target.getItem(adventureKey) !== expected || probeSlot(target) === 'protected') {
              paint()
              return
            }
            if (newGame && !startSlot(target, expected)) return fail()
            target.activate()
            const url = new URL(location.href)
            url.searchParams.set('page', 'story')
            url.searchParams.set('lang', l)
            url.searchParams.delete('stage')
            url.searchParams.delete('ruleset')
            url.searchParams.delete('mode')
            if (mode === 'manage') location.replace(url)
            else location.assign(url)
          } catch {
            fail()
          }
        }
        play.onclick = () => {
          if (newGame && value) confirm(message(l, 'field.newOverwrite', { n }), enter)
          else enter()
        }
        card.append(play)
        if (!repo.available || !current || current === 'protected') continue
        const copy = document.createElement('button')
        copy.type = 'button'
        copy.dataset['copySlot'] = String(n)
        copy.textContent = message(l, 'field.copySlot')
        /** Copy without changing the active adventure or scrolling back to page one. */
        const fork = (): void => {
          try {
            if (!copySlot(storage, target, expected)) return fail()
            paint()
          } catch {
            fail()
          }
        }
        copy.onclick = () =>
          value ? confirm(message(l, 'field.replaceSlot', { n }), fork) : fork()
        card.append(copy)
      }
      section.scrollTop = 0
    } catch {
      fail()
    }
  }
  for (let offset = 0; offset < adventureSlots.length; offset += size) {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset['slotPage'] = String(offset / size + 1)
    b.setAttribute(
      'aria-label',
      message(l, 'field.slotPage', { start: offset + 1, end: offset + size }),
    )
    b.textContent =
      String(offset + 1).padStart(2, '0') + '–' + String(offset + size).padStart(2, '0')
    b.onclick = () => {
      page = offset / size
      paint()
    }
    nav.append(b)
  }
  try {
    if (mode === 'new') {
      const free = adventureSlots.find((n) => {
        const sibling = storage.at(n)
        return (
          sibling.getItem(adventureKey) === null &&
          sibling.getItem(adventureKey + '.backup') === null
        )
      })
      if (free) page = Math.floor((free - 1) / size)
    }
    paint()
    if (
      mode === 'continue' &&
      !adventureSlots.some((n) => storage.at(n).getItem(adventureKey) !== null)
    ) {
      status.textContent = message(l, 'field.noSaves')
      status.hidden = false
    }
  } catch {
    fail()
  }
  d.onclose = () => d.remove()
  root.append(d)
  d.showModal()
}
