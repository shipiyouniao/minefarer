import type { Language } from '../types/localization.js'
import type { Pastimes } from '../types/pastimes.js'
import { message } from '../i18n.js'
import { waters, recipes, crafts, errands, emptyBook } from '../game/pastimes.js'
import { label, bonus, clue } from './trade-copy.js'
import { tradeName } from './town.js'

/** Readonly catalogues use the same identifiers and book as the working counters. */
export function tradeFolio(
  book: HTMLDialogElement,
  l: Language,
  kind: number,
  b: Pastimes = emptyBook,
): void {
  const rows = book.querySelector<HTMLElement>('.contents')!,
    page = book.querySelector('section')!
  const total = book.querySelector('[data-total]')!
  const stamp = document.createElement('div')
  stamp.className = 'folio-stamp'
  page.replaceChildren()
  rows.replaceChildren()
  let count = 0,
    seen = 0
  /** Keep destination hints available before identification. */
  function record(
    title: string,
    known: boolean,
    seal: string,
    description: string,
    extra: string,
  ): void {
    count++
    if (known) seen++
    const button = document.createElement('button')
    button.type = 'button'
    button.innerHTML = `<small>${String(count).padStart(2, '0')}</small><strong>${title}</strong><span>${known ? '✦' : '◇'}</span>`
    button.onclick = () => {
      for (const b of rows.querySelectorAll('button'))
        b.setAttribute('aria-pressed', String(b === button))
      page.innerHTML = `<h3>${title}</h3><p>${description}</p><b>${extra}</b>`
      stamp.textContent = seal
      page.prepend(stamp)
      page.scrollTop = 0
    }
    rows.append(button)
  }
  if (kind === 1) {
    for (const k of crafts) {
      const step = b[k],
        where = errands[k][step]
      record(
        label(l, k),
        !where,
        (where ? '✧' : '✦') + '　' + step + ' / ' + errands[k].length,
        clue(l, k, step),
        where
          ? message(l, 'field.jobVisit') + ' · ' + tradeName(l, where.trade)
          : message(l, 'field.jobDone'),
      )
    }
  } else if (kind === 2) {
    for (const s of waters) {
      const h = document.createElement('h3')
      h.textContent = label(l, s.id)
      rows.append(h)
      s.catch.forEach((id, j) => {
        const known = b.caught.includes(id)
        record(
          known ? label(l, id) : '？？？',
          known,
          known ? '≈ ◀◉' : '≈ ◁○',
          label(l, s.id) + ' · ' + label(l, j ? 'reel' : 'bamboo'),
          known
            ? '× ' + (b.stock[id] ?? 0) + '　' + message(l, 'field.xp') + ' +22'
            : b.tools.includes('bamboo')
              ? j && !b.tools.includes('reel')
                ? message(l, 'field.lockReel')
                : ''
              : message(l, 'field.noPole'),
        )
      })
    }
  } else {
    for (const r of recipes) {
      const known = b.recipes.includes(r.name),
        done = b.cooked.includes(r.name)
      const items = [label(l, r.tool)]
      if (r.root) items.push(message(l, 'field.radishes', { n: r.root }))
      if (r.fish) items.push(label(l, r.fish) + ' × 1')
      record(
        known ? label(l, r.name) : '？？？',
        done,
        known ? '♨' : '？',
        known
          ? items.join('　')
          : tradeName(l, r.name === 'feast' ? 'fisher' : 'kitchen') +
              ' · ' +
              (r.price ? message(l, 'field.buyCard') : message(l, 'field.taste')),
        known ? (done ? '✦ ' : message(l, 'field.dishBonus') + '　') + bonus(l, r.name) : '',
      )
    }
  }
  total.textContent = seen + ' / ' + count
  rows.querySelector('button')?.click()
  rows.scrollTop = 0
}
