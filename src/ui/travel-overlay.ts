import type { Language } from '../types/localization.js'
import { message, translations } from '../i18n.js'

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
