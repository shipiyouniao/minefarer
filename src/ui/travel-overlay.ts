import type { Language } from '../types/localization.js'
import { message, translations } from '../i18n.js'
import { coinImage } from './dungeon-sprites.js'

/** Queue the actual drops. Duplicate entries from a single settlement share a row. */
export function announceLoot(
  root: HTMLElement,
  items: readonly { name: string; amount: number; coin?: boolean }[],
  signal: AbortSignal,
): void {
  const totals = new Map<string, number>()
  for (const row of items)
    if (row.amount > 0) totals.set(row.name, (totals.get(row.name) ?? 0) + row.amount)
  if (!totals.size || signal.aborted) return
  let stack = root.querySelector<HTMLElement>('.field-pickups')
  if (!stack) {
    stack = document.createElement('aside')
    stack.className = 'field-pickups'
    stack.setAttribute('role', 'status')
    root.append(stack)
  }
  for (const [name, amount] of totals) {
    const row = document.createElement('div')
    if (items.some((d) => d.name === name && d.coin)) row.innerHTML = coinImage()
    const label = document.createElement('span'),
      n = document.createElement('b')
    label.textContent = name
    n.textContent = '+' + amount.toLocaleString(document.documentElement.lang || 'en')
    row.append(label, n)
    stack.append(row)
  }
  if (stack.hasAttribute('data-running')) return
  stack.dataset['running'] = ''
  let timer: ReturnType<typeof setTimeout>
  /** At most three visible rows, including on narrow displays. */
  function page(): void {
    const rows = Array.from(stack!.children).slice(0, 3)
    if (!rows.length) {
      clear()
      return
    }
    for (const row of rows) row.classList.add('shown')
    timer = setTimeout(() => {
      for (const row of rows) row.remove()
      page()
    }, 3200)
  }
  /** Never carry a pickup notification into another screen or save slot. */
  function clear(): void {
    clearTimeout(timer)
    stack?.remove()
    signal.removeEventListener('abort', clear)
  }
  signal.addEventListener('abort', clear, { once: true })
  page()
}

/** Explain a real obstacle at the roadside without mutating dialogue or quest progress. */
export function travelNote(
  root: HTMLElement,
  language: Language,
  heading: string,
  line: string,
): void {
  const dialog = document.createElement('dialog')
  dialog.className = 'field-settings trail-note'
  dialog.innerHTML = `<form method="dialog"><header><h2></h2><button aria-label="${translations[language].close}">×</button></header><section><p></p></section><button class="field-accept">${message(language, 'field.resume')}</button></form>`
  dialog.querySelector('h2')!.textContent = heading
  dialog.querySelector('p')!.textContent = line
  root.append(dialog)
  dialog.onclose = () => dialog.remove()
  dialog.showModal()
}
