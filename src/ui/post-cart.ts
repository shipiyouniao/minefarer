import type { Dispatch, Letter } from '../types/adventurer.js'
import type { Language } from '../types/localization.js'
import type { StoryProgress } from '../types/story.js'
import { message, translations } from '../i18n.js'
import { lastCart } from '../game/post-cart.js'

/** Keep the important choice on a second, explicit click. Escape and close never pick an outcome. */
export function decide(
  root: HTMLElement,
  l: Language,
  title: string,
  text: string,
  accept: string,
  warning?: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog')
    dialog.className = 'field-settings trail-note cart-choice'
    dialog.setAttribute('aria-labelledby', 'cart-heading')
    dialog.innerHTML = `<form method="dialog"><header><h2 id="cart-heading"></h2><button value="back" aria-label="${translations[l].close}">×</button></header><section><p></p></section><footer><button value="back">${message(l, 'field.think')}</button><button value="go" class="field-accept"></button></footer></form>`
    dialog.querySelector('h2')!.textContent = title
    dialog.querySelector('p')!.textContent = text
    dialog.querySelector('.field-accept')!.textContent = accept
    if (warning) {
      const note = document.createElement('strong')
      note.textContent = warning
      dialog.querySelector('section')!.append(note)
    }
    dialog.onclose = () => {
      const ok = dialog.isConnected && dialog.returnValue === 'go'
      dialog.remove()
      resolve(ok)
    }
    root.append(dialog)
    dialog.showModal()
  })
}

/** Travelers can return the letter up to the actual crossing, independent of map inspection. */
export function confirmPass(root: HTMLElement, l: Language, p: StoryProgress): Promise<boolean> {
  if (
    !p.facts?.includes('chapter-one-cleared') ||
    p.facts.includes('reed-camp-reached') ||
    p.hero?.letter === 'mail' ||
    p.hero?.letter === 'supper'
  )
    return Promise.resolve(true)
  const prompt = !lastCart(p)
    ? message(l, 'field.passRescue')
    : p.hero?.letter === 'letter'
      ? message(l, 'field.passCarry')
      : p.hero?.letter === 'returned'
        ? message(l, 'field.passReturn')
        : message(l, 'field.passForgot')
  return decide(
    root,
    l,
    message(l, 'field.lastTrain'),
    prompt,
    message(l, 'field.crossPass'),
    message(l, 'field.closeWindow'),
  )
}

/** Give each missed opportunity a visible outcome when the player visits the family later. */
export function tomaLine(l: Language, state: Letter): string {
  switch (state) {
    case 'letter':
      return message(l, 'field.holdLetter')
    case 'returned':
      return message(l, 'field.backLetter')
    case 'mail':
      return message(l, 'field.mailResult')
    case 'supper':
      return message(l, 'field.tomaSupper')
    case 'missed':
      return message(l, 'field.tomaMissed')
    case 'slept':
      return message(l, 'field.noVisit')
    case 'late':
      return message(l, 'field.hurtHand')
  }
}

/** The two dispatch decisions are only offered at the two staffed facilities. */
export function cartOrder(root: HTMLElement, l: Language, move: Dispatch): Promise<boolean> {
  const departure = move === 'mail' || move === 'supper'
  const prompt =
    move === 'mail'
      ? message(l, 'field.postQuestion')
      : move === 'supper'
        ? message(l, 'field.foodQuestion')
        : move === 'letter'
          ? message(l, 'field.giveLetter')
          : message(l, 'field.takeBack')
  const action =
    move === 'mail'
      ? message(l, 'field.sendMail')
      : move === 'supper'
        ? message(l, 'field.sendSupper')
        : move === 'letter'
          ? message(l, 'field.acceptLetter')
          : message(l, 'field.returnLetter')
  return decide(
    root,
    l,
    departure ? message(l, 'field.lastTrain') : message(l, 'rail.toma'),
    prompt,
    action,
    departure ? message(l, 'field.irreversible') : undefined,
  )
}
