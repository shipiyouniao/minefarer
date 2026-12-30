import type { CampSession } from '../application/camp-session.js'
import type { Language } from '../types/localization.js'
import type { CraftAction, Craft } from '../types/pastimes.js'
import type { Trade } from '../types/town.js'
import type { StoryProgress } from '../types/story.js'
import { emptyBook, crafts, prepared, cost, errands, recipes, atDesk } from '../game/pastimes.js'
import { rotatePin, pieces, wired, joined } from '../game/workbench.js'
import { label, clue, bonus } from './trade-copy.js'
import { message, translations } from '../i18n.js'
import { tradeName } from './town.js'
import { variantCopy } from './variant-copy.js'

/** Keep the workbench at the correct physical counter, including the two in the sail loft. */
export function workshopHere(p: StoryProgress, t: Trade): boolean {
  const b = p.hero?.pastimes ?? emptyBook
  return (
    crafts.some((c) => errands[c][b[c]]?.trade === t) ||
    (b.tools.includes('pot') &&
      (t === 'kitchen' ||
        (t === 'fisher' && !b.recipes.includes('feast')) ||
        (t === 'forge' && (!b.tools.includes('pan') || !b.tools.includes('press'))))) ||
    (t === 'forge' && b.tools.includes('bamboo') && !b.tools.includes('reel'))
  )
}

/** Show only the wires actually reached by the source. Turns are reversible. */
export function wireGrid(
  container: HTMLElement,
  l: Language,
  pattern: number,
  done: (tiles: number[]) => void,
): void {
  const tiles = pieces(pattern, Math.floor(Math.random() * 65536))
  const note = document.createElement('p'),
    grid = document.createElement('div')
  grid.className = 'wire-grid'
  note.textContent = message(l, 'field.jointHelp')
  const submit = document.createElement('button')
  submit.type = 'button'
  submit.className = 'field-accept'
  submit.textContent = message(l, 'field.jobReady')
  submit.onclick = () => done(tiles)
  /** Each contact reaches exactly halfway across the square. */
  const draw = (): void => {
    const live = wired(tiles)
    for (const [i, b] of grid.querySelectorAll('button').entries()) {
      const mask = tiles[i]!
      const lines = ['V0', 'H40', 'V40', 'H0']
        .map((p, j) => (mask & (1 << j) ? 'M20 20' + p : ''))
        .join('')
      b.classList.toggle('lit', live.has(i))
      b.innerHTML = mask
        ? `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${lines}" stroke="currentColor" stroke-width="4"/><circle cx="20" cy="20" r="${i === 0 ? 8 : 4}" fill="currentColor"/></svg>`
        : ''
    }
    submit.disabled = !joined(pattern, tiles)
  }
  tiles.forEach((m, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.disabled = !m
    b.setAttribute('aria-label', message(l, 'field.jointName') + ' ' + (i + 1))
    b.onclick = () => {
      tiles[i] = rotatePin(tiles[i]!)
      draw()
    }
    grid.append(b)
  })
  container.replaceChildren(note, grid, submit)
  draw()
}
/** Separate what a resident can offer from the traveller's other menus. */
export function workshop(
  root: HTMLElement,
  l: Language,
  camp: CampSession,
  t: Trade,
  refresh: () => void,
): void {
  if (!atDesk(camp.story, t) || !workshopHere(camp.story, t)) return
  const d = document.createElement('dialog')
  d.className = 'field-settings workshop'
  const heading = tradeName(l, t)
  d.setAttribute('aria-label', heading)
  d.innerHTML = `<form method="dialog"><header><h2>${heading}</h2><button aria-label="${translations[l].close}">×</button></header><section></section></form>`
  const content = d.querySelector('section')!
  /** Use the current book for each exchange and never debit twice on double-click. */
  const commit = (a: Exclude<CraftAction, { type: 'serve' }>): void => {
    if (!d.open || !camp.craft(a)) return
    content.replaceChildren()
    if (a.type === 'quest') {
      const step = a.step + 1
      title(label(l, a.craft) + '　' + step + ' / ' + errands[a.craft].length)
      if (step === errands[a.craft].length)
        title(
          '✧ ' + label(l, a.craft === 'angling' ? 'bamboo' : a.craft === 'growing' ? 'hoe' : 'pot'),
        )
      note(clue(l, a.craft, step))
    } else if (a.type === 'make')
      title(label(l, a.dish) + ' × ' + (camp.story.hero?.pastimes?.stock[a.dish] ?? 1))
    else if (a.type === 'buy') title('✧ ' + label(l, a.item))
    button(translations[l].close, () => d.close())
  }
  /** Place a hint next to the relevant work. */
  function note(value: string): void {
    const p = document.createElement('p')
    p.textContent = value
    content.append(p)
  }
  /** Draw a section heading without interpreting dialogue as markup. */
  function title(value: string): void {
    const h = document.createElement('h3')
    h.textContent = value
    content.append(h)
  }
  /** Preserve the same activation semantics on keyboard and on touch. */
  function button(text: string, action: () => void, disabled = false): HTMLButtonElement {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'field-accept'
    b.disabled = disabled
    b.textContent = text
    b.onclick = action
    content.append(b)
    return b
  }
  const p = camp.story,
    book = p.hero?.pastimes ?? emptyBook,
    money = camp.camp.supplies
  /** A quest is only advanced by a new commission, even after reloading the game. */
  const course = (k: Craft): void => {
    const step = book[k],
      e = errands[k][step]
    if (e?.trade !== t) return
    title(label(l, k) + '　' + step + ' / ' + errands[k].length)
    note(clue(l, k, step))
    if (!prepared(p, e)) return
    const last = step + 1 === errands[k].length
    const action = { type: 'quest', craft: k, step } as const
    const name = last
      ? k === 'cuisine'
        ? message(l, 'field.taste')
        : message(l, 'field.takeGift')
      : message(l, 'field.jobAction')
    button(name, () => {
      if (e.pattern === undefined) commit(action)
      else wireGrid(content, l, e.pattern, (tiles) => commit({ ...action, tiles }))
    }).dataset['course'] = k
  }
  crafts.forEach(course)
  /** The two tasted dishes cannot be bought from a recipe list. */
  const buy = (
    item: Extract<CraftAction, { type: 'buy' }>['item'],
    action: string,
    locked = false,
  ): void => {
    const price = cost(item)
    const text =
      action + ' · ' + label(l, item) + (price ? '　' + price + ' ' + variantCopy(l).supplies : '')
    button(text, () => commit({ type: 'buy', item }), locked || money < price).dataset['order'] =
      item
  }
  if (t === 'forge' && (book.tools.includes('pot') || book.tools.includes('bamboo'))) {
    title(message(l, 'field.tackle') + '　' + variantCopy(l).supplies + ' ' + money)
    if (book.tools.includes('bamboo') && !book.tools.includes('reel')) {
      if (book.caught.length < 2) note(message(l, 'field.lockReel'))
      buy('reel', tradeName(l, 'forge'), book.caught.length < 2)
    }
    if (book.tools.includes('pot'))
      for (const k of ['pan', 'press'] as const)
        if (!book.tools.includes(k)) buy(k, tradeName(l, 'forge'))
  }
  if (t === 'fisher' && book.tools.includes('pot') && !book.recipes.includes('feast'))
    buy('feast', message(l, 'field.taste'))
  if (t === 'kitchen' && book.tools.includes('pot')) {
    title(message(l, 'field.cookbook') + '　' + variantCopy(l).supplies + ' ' + money)
    for (const r of recipes) {
      if (!book.recipes.includes(r.name)) {
        if (r.price) buy(r.name, message(l, 'field.buyCard'))
        continue
      }
      const roots = p.hero?.house?.radishes ?? 0
      title(label(l, r.name))
      const parts = [(book.tools.includes(r.tool) ? '✓ ' : '◇ ') + label(l, r.tool)]
      if (r.root) parts.push(message(l, 'field.radishes', { n: roots }) + ' / ' + r.root)
      if (r.fish) parts.push(label(l, r.fish) + ' × ' + (book.stock[r.fish] ?? 0) + ' / 1')
      note(parts.join('　'))
      if (!book.cooked.includes(r.name))
        note(message(l, 'field.dishBonus') + '　' + bonus(l, r.name))
      button(
        message(l, 'field.cook'),
        () => commit({ type: 'make', dish: r.name }),
        !book.tools.includes(r.tool) ||
          roots < r.root ||
          !!(r.fish && !book.stock[r.fish]) ||
          (book.stock[r.name] ?? 0) >= 999,
      ).dataset['cook'] = r.name
    }
  }
  d.onclose = () => {
    d.remove()
    refresh()
  }
  root.append(d)
  d.showModal()
}
