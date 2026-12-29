import { Skirmish } from '../game/wildlife.js'
import { character } from '../game/adventurer.js'
import { message } from '../i18n.js'
import type { StorySession } from '../application/story-session.js'
import type { Language } from '../types/localization.js'
import type { SoundEffects } from '../types/audio.js'
import type { Beast, Contact, Den, Tactic, Tell } from '../types/wildlife.js'
import type { AdventureField } from './adventure-field.js'
import { variantCopy } from './variant-copy.js'

/** A nameplate gives level and disposition before approaching. */
export function beastLabel(l: Language, d: Den): string {
  const name =
    d.beast === 'fox'
      ? message(l, 'field.fox')
      : d.beast === 'stag'
        ? message(l, 'field.stag')
        : d.beast === 'ray'
          ? message(l, 'field.ray')
          : message(l, 'field.moth')
  return name + ' · ' + message(l, 'field.rank', { n: d.level })
}

/** Field guides also describe how to avoid the encounter. */
function habits(l: Language, b: Beast): string {
  return b === 'fox'
    ? message(l, 'field.hunter')
    : b === 'stag'
      ? message(l, 'field.shyStag')
      : b === 'ray'
        ? message(l, 'field.currentRay')
        : message(l, 'field.shyMoth')
}

/** Each intent has a visible response window before the next turn. */
function warning(l: Language, t: Tell): string {
  switch (t) {
    case 'listen':
      return message(l, 'field.listen')
    case 'leap':
      return message(l, 'field.leap')
    case 'shell':
      return message(l, 'field.shell')
    case 'charge':
      return message(l, 'field.charge')
    case 'left':
      return message(l, 'field.rayLeft')
    case 'right':
      return message(l, 'field.rayRight')
    case 'dive':
      return message(l, 'field.dive')
    case 'glow':
      return message(l, 'field.glow')
    case 'veil':
      return message(l, 'field.veil')
    case 'winded':
      return message(l, 'field.winded')
  }
}

/** Keep the player and opponent on the terrain. Only the command strip owns modal focus. */
export function fightWild(
  root: HTMLElement,
  l: Language,
  c: Contact,
  session: StorySession,
  field: AdventureField,
  sounds: SoundEffects,
  done: () => void,
): void {
  const d = c.den,
    b = d.beast,
    stats = character(session.camp.story)
  const battle = new Skirmish(d, stats)
  const dlg = document.createElement('dialog')
  dlg.className = 'wild-battle'
  dlg.setAttribute('aria-label', beastLabel(l, d))
  let started = false,
    finished = false
  const trick =
    b === 'fox'
      ? message(l, 'field.lureFox')
      : b === 'stag'
        ? message(l, 'field.baitStag')
        : b === 'ray'
          ? message(l, 'field.swapBank')
          : message(l, 'field.mirrorMoth')
  /** Keep turn data separate from the animated models. */
  const paint = (action: Tactic | null): void => {
    const { hp, life, tell, stamina, dealt, taken } = battle
    field.clash({ home: d.home, route: c.route, action, dealt, taken, tell, won: hp === 0 })
    const rank = character(session.camp.story).level
    const loot =
      message(l, 'field.foeXP', { n: battle.xp }) +
      ' · ' +
      variantCopy(l).supplies +
      ' +' +
      battle.supplies
    const bank =
      b === 'ray'
        ? (battle.left ? message(l, 'field.bankLeft') : message(l, 'field.bankRight')) + ' · '
        : ''
    const hint = !life
      ? message(l, 'field.heroDown')
      : !hp
        ? message(l, 'field.foeDown') + '  ' + loot
        : !started
          ? habits(l, b)
          : bank + warning(l, tell)
    const note = !started
      ? loot
      : !finished
        ? message(l, 'field.foeStats', { a: dealt, b: taken })
        : rank > stats.level
          ? message(l, 'field.rank', { n: stats.level }) + ' → ' + rank
          : ''
    const back = finished ? message(l, 'field.closeFoe') : message(l, 'field.leaveFoe')
    const actions = finished
      ? ''
      : started
        ? `<button data-move="strike">${message(l, 'field.hitFoe')}</button><button data-move="trick">${trick}</button><button data-move="dodge" title="${message(l, 'field.feint')}" ${stamina ? '' : 'disabled'}>${message(l, 'field.dodge')} · ${stamina}</button>`
        : `<button data-move="begin">${message(l, 'field.readyFoe')}</button>`
    dlg.innerHTML = `<header><div>${beastLabel(l, d)} <b>${hp}/${battle.maxFoe}</b><progress max="${battle.maxFoe}" value="${hp}"></progress></div><div>${message(l, 'field.wildLife')} · ${message(l, 'field.rank', { n: rank })} <b>${life}/${battle.maxLife}</b><progress max="${battle.maxLife}" value="${life}"></progress></div></header>
    <section aria-live="polite"><span>${hint}</span><small>${note}</small></section>
    <footer>${actions}<button data-move="leave">${back}</button></footer>`
    if (dlg.open)
      (
        dlg.querySelector<HTMLButtonElement>('[data-move="' + action + '"]:enabled') ??
        dlg.querySelector<HTMLButtonElement>('button')
      )?.focus({ preventScroll: true })
  }
  /** Finish before input returns to the map. A queued close event could erase a new encounter. */
  const dismiss = (): void => {
    dlg.close()
    dlg.remove()
    field.clash(null)
    done()
  }
  dlg.oncancel = (event) => {
    event.preventDefault()
    dismiss()
  }
  dlg.onclick = (e) => {
    if (!(e.target instanceof HTMLButtonElement)) return
    const a = e.target.dataset['move']
    if (a === 'leave') {
      dismiss()
      return
    }
    if (finished) return
    if (a === 'begin') {
      started = true
      paint(null)
      return
    }
    if (!started || (a !== 'strike' && a !== 'trick' && a !== 'dodge') || !battle.act(a)) return
    finished = !battle.hp || !battle.life
    if (finished) session.settleFight(battle)
    sounds.play(
      !battle.life
        ? 'loss'
        : !battle.hp
          ? 'win'
          : battle.taken
            ? 'damage'
            : a === 'dodge'
              ? 'shield'
              : b === 'ray'
                ? 'tide-wave'
                : 'confirm',
    )
    paint(a)
  }
  root.append(dlg)
  paint(null)
  dlg.showModal()
}
