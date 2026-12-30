import { Skirmish } from '../game/wildlife.js'
import { character } from '../game/adventurer.js'
import { message } from '../i18n.js'
import type { StorySession } from '../application/story-session.js'
import type { Language } from '../types/localization.js'
import type { SoundEffects } from '../types/audio.js'
import type { Field, FieldFrame } from '../types/field.js'
import type { Beast, Contact, Den, WildBlock } from '../types/wildlife.js'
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

/** Show only revealed clues, forecast cells and affordable approaches to the renderer. */
function layout(b: Skirmish, l: Language, gear: readonly string[]): FieldFrame {
  const w = b.game.config.width
  return {
    id: 'wild-' + b.den.home,
    width: w,
    height: w,
    player: b.player,
    lesson: null,
    dungeon: true,
    wild: {
      actor: b.enemy,
      kind: b.den.beast,
      turn: b.turn,
      life: b.life,
      health: b.hp,
      gear,
      exposed: b.exposed,
      flash: b.flash,
    },
    tiles: b.game.cells.map((c, i) => {
      const x = i % w,
        z = Math.floor(i / w),
        enemy = i === b.enemy,
        lamp = b.lamp === i && !b.exposed
      const kind = enemy
        ? 'open'
        : b.walls.includes(i)
          ? 'rock'
          : c.visibility === 'revealed'
            ? 'open'
            : c.visibility === 'hidden'
              ? 'closed'
              : 'flag'
      const number = c.visibility === 'revealed' ? c.adjacent : 0
      const danger = b.targets.includes(i)
      const tip = [
        message(l, 'field.wildTile', { row: z + 1, col: x + 1 }),
        enemy
          ? beastLabel(l, b.den)
          : kind === 'flag'
            ? message(l, 'story.flag')
            : kind === 'closed'
              ? message(l, 'field.wildCovered')
              : number || '',
        i === b.player ? message(l, 'field.wildHere') : '',
        lamp ? message(l, 'field.wildLamp') : '',
        danger ? message(l, 'field.wildDanger') : '',
      ]
        .filter(Boolean)
        .join(' · ')
      return {
        i,
        x,
        z,
        kind,
        number,
        tip,
        danger,
        frontier: kind === 'closed' && typeof b.plan(i) !== 'string',
        ...(lamp ? { label: '★', tint: '#f4ac41' } : {}),
        ...(enemy ? { tint: b.exposed ? '#7ddcc9' : '#ee9a72' } : {}),
        ...(b.scorched.has(i) ? { mark: 'triggered' } : {}),
        ...(kind === 'rock' ? { icon: 'masonry' } : {}),
      }
    }),
  }
}

/** A missed attack and lighting the moth lamp create distinct openings. */
function counsel(l: Language, b: Skirmish, problem?: WildBlock): string {
  if (problem === 'points')
    return message(l, 'profession-skill-template.not-enough-action-points-end-your-turn')
  if (problem === 'range') return message(l, 'field.wildRange')
  if (problem === 'approach') return message(l, 'field.wildPath')
  if (problem === 'spent') return message(l, 'field.wildSpent')
  if (problem === 'flags') return message(l, 'field.wildFlag')
  if (b.den.beast === 'moth')
    return b.exposed ? message(l, 'field.wildLit') : message(l, 'field.wildMoth')
  if (b.exposed && !b.struck) return message(l, 'field.wildBreak')
  if (b.den.beast === 'fox') return message(l, 'field.wildFox')
  return b.den.beast === 'stag' ? message(l, 'field.wildStag') : message(l, 'field.wildRay')
}

/** Keep the approach camera until the player chooses to enter the tactical field. */
export function fightWild(
  root: HTMLElement,
  l: Language,
  c: Contact,
  session: StorySession,
  field: AdventureField,
  sounds: SoundEffects,
  signal: AbortSignal,
  done: () => void,
): void {
  const d = c.den,
    stats = character(session.camp.story),
    b = new Skirmish(d, stats)
  const dlg = document.createElement('dialog')
  dlg.className = 'wild-battle'
  dlg.setAttribute('aria-label', beastLabel(l, d))
  const loot =
    message(l, 'field.foeXP', { n: b.xp }) + ' · ' + variantCopy(l).supplies + ' +' + b.supplies
  const gear = session.camp.story.hero?.worn ?? []
  let view: Field | null = null,
    active = false,
    closed = false,
    busy = false,
    flags = false,
    focus = b.player
  const header = document.createElement('header'),
    board = document.createElement('div'),
    grid = document.createElement('div'),
    status = document.createElement('section'),
    bar = document.createElement('footer')
  board.className = 'wild-ground'
  grid.className = 'wild-grid'
  grid.style.setProperty('--side', String(b.game.config.width))
  board.append(grid)
  board.hidden = true
  status.setAttribute('aria-live', 'polite')
  dlg.append(header, board, status, bar)
  /** Release the short-lived dungeon renderer on exit, even while a walk is pending. */
  const dismiss = (): void => {
    if (closed) return
    closed = true
    signal.removeEventListener('abort', dismiss)
    view?.dispose()
    dlg.close()
    dlg.remove()
    if (signal.aborted) return
    field.clash(null)
    done()
  }
  /** Show the same accessible cell controls under the projected board and in the flat fallback. */
  const display = (problem?: WildBlock, note = ''): void => {
    const finished = !b.life || !b.hp
    const rank = character(session.camp.story).level
    header.innerHTML = `<div>${beastLabel(l, d)} <b>${b.hp}/${b.maxFoe}</b><progress max="${b.maxFoe}" value="${b.hp}"></progress></div><div>${message(l, 'field.wildLife')} · ${message(l, 'field.rank', { n: rank })} <b>${b.life}/${b.maxLife}</b><progress max="${b.maxLife}" value="${b.life}"></progress></div>`
    if (active && !finished) {
      header.insertAdjacentHTML(
        'beforeend',
        `<div class="wild-points">${message(l, 'battle-presentation.turn')} ${b.turn}<br>${message(l, 'battle-presentation.action-points')} <b>${b.points}/${b.budget}</b></div>`,
      )
    }
    if (!active || finished) {
      status.innerHTML = `<span>${!active ? habits(l, d.beast) : b.hp ? message(l, 'field.heroDown') : message(l, 'field.foeDown') + ' ' + loot}</span><small>${!active ? loot : rank > stats.level ? message(l, 'field.rank', { n: stats.level }) + ' → ' + rank : ''}</small>`
      bar.innerHTML = `${active ? '' : '<button data-move="begin">' + message(l, 'field.readyFoe') + '</button>'}<button data-move="leave">${active ? message(l, 'field.closeFoe') : message(l, 'field.leaveFoe')}</button>`
      if (!active) return
    } else {
      status.innerHTML = `<span>${counsel(l, b, problem)}</span><small>${note || message(l, 'field.wildDanger')}</small>`
      bar.innerHTML = `<button data-move="end">${message(l, 'battle-presentation.end-turn')}</button><button data-move="attack" ${typeof b.plan(b.enemy) === 'string' ? 'disabled' : ''}>${message(l, 'battle-presentation.attack')} · 2</button><button data-move="flag" aria-pressed="${flags}">${message(l, 'story.flag')}</button><button data-move="leave">${message(l, 'field.wildRetreat')}</button>`
    }
    const frame = layout(b, l, gear)
    view?.draw(frame, field.controls)
    for (const tile of frame.tiles) {
      let el = grid.children[tile.i] as HTMLButtonElement | undefined
      if (!el) {
        el = document.createElement('button')
        el.dataset['wildCell'] = String(tile.i)
        el.onfocus = () => {
          focus = tile.i
          if (view)
            requestAnimationFrame(() => {
              if (!closed && document.activeElement === el) view?.focus(focus)
            })
        }
        el.onblur = () => view?.focus(null)
        el.oncontextmenu = (e) => {
          e.preventDefault()
          void act(tile.i, true)
        }
        grid.append(el)
      }
      el.className = tile.kind + (tile.danger ? ' danger' : '') + (tile.frontier ? ' edge' : '')
      el.setAttribute('aria-label', tile.tip!)
      el.disabled = finished || tile.kind === 'rock'
      el.tabIndex = tile.i === focus ? 0 : -1
      // Keep a revealed clue readable even under the traveler or the moth lamp.
      const piece = tile.i === b.player ? '♟' : tile.i === b.enemy ? '◆' : (tile.label ?? '')
      el.textContent = piece + (tile.kind === 'flag' ? '⚑' : String(tile.number || ''))
    }
    if (finished) bar.querySelector('button')?.focus({ preventScroll: true })
  }
  /** Validate again after walking. No input may land on the underlying world. */
  const act = async (i: number, secondary = false): Promise<void> => {
    if (!active || closed || busy || !b.hp || !b.life) return
    const plan = b.plan(i, secondary)
    if (typeof plan === 'string') {
      sounds.play('blocked')
      status.querySelector('span')!.textContent = counsel(l, b, plan)
      return
    }
    busy = true
    const old =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset['move']
        : undefined
    if (view && plan.path.length > 1) await view.walk(plan.path)
    if (closed) return
    b.act(i, secondary)
    if (!b.hp || !b.life) session.settleFight(b)
    busy = false
    sounds.play(
      !b.life
        ? 'loss'
        : !b.hp
          ? 'win'
          : b.taken
            ? 'damage'
            : plan.action === 'end'
              ? 'shield'
              : plan.action === 'flag'
                ? 'flag'
                : plan.action === 'step'
                  ? 'navigate'
                  : plan.action === 'attack'
                    ? 'confirm'
                    : 'reveal',
    )
    const note =
      plan.action === 'end' && !b.taken
        ? message(l, 'field.wildSafe')
        : b.taken && plan.action !== 'end'
          ? message(l, 'field.wildMine', { n: b.taken })
          : b.taken || b.dealt
            ? message(l, 'field.foeStats', { a: b.dealt, b: b.taken })
            : ''
    display(undefined, note)
    if (old && b.hp && b.life)
      bar
        .querySelector<HTMLButtonElement>('[data-move="' + old + '"]:enabled')
        ?.focus({ preventScroll: true })
  }
  /** An isolated camera allows the player to resume exploration at exactly the same angle. */
  const begin = async (): Promise<void> => {
    active = true
    busy = true
    dlg.classList.add('fighting')
    board.hidden = false
    const help = document.createElement('details')
    help.innerHTML = `<summary>${message(l, 'field.wildLearn')}</summary><p>${message(l, 'field.wildStep')}</p>`
    header.after(help)
    field.clash(null)
    try {
      view = await field.huntingGround(
        {
          activate: (i, alt) => {
            void act(i, alt || flags)
          },
          projected: () => {},
          changed: () => {},
          blocked: () => busy || closed || !b.hp || !b.life,
        },
        layout(b, l, gear),
      )
    } catch {
      view = null
    }
    if (closed) {
      view?.dispose()
      return
    }
    if (view) {
      board.prepend(view.element)
      board.classList.add('rendered')
    }
    busy = false
    display()
    bar.querySelector('button')?.focus({ preventScroll: true })
  }
  dlg.oncancel = (e) => {
    e.preventDefault()
    dismiss()
  }
  dlg.onclick = (e) => {
    if (!(e.target instanceof HTMLButtonElement)) return
    const { move, wildCell } = e.target.dataset
    if (move === 'leave') return dismiss()
    if (busy || closed || !b.hp || !b.life) return
    if (move === 'begin' && !active) void begin()
    else if (move === 'flag') {
      flags = !flags
      e.target.setAttribute('aria-pressed', String(flags))
    } else if (move === 'attack') void act(b.enemy)
    else if (move === 'end') void act(-1)
    else if (wildCell !== undefined) void act(Number(wildCell), flags)
  }
  grid.onkeydown = (e) => {
    if (e.key.toLowerCase() === 'f') {
      e.preventDefault()
      void act(focus, true)
      return
    }
    const w = b.game.config.width
    const delta =
      e.key === 'ArrowUp'
        ? -w
        : e.key === 'ArrowDown'
          ? w
          : e.key === 'ArrowLeft'
            ? -1
            : e.key === 'ArrowRight'
              ? 1
              : 0
    if (!delta) return
    e.preventDefault()
    let n = focus
    do {
      n += delta
    } while (b.walls.includes(n) && n !== b.enemy)
    if (Math.abs(delta) === 1 && Math.floor(n / w) !== Math.floor(focus / w)) return
    const next = grid.children[n] as HTMLButtonElement | undefined
    if (next) {
      ;(grid.children[focus] as HTMLButtonElement).tabIndex = -1
      next.tabIndex = 0
      next.focus({ preventScroll: true })
    }
  }
  signal.addEventListener('abort', dismiss, { once: true })
  root.append(dlg)
  field.clash(c)
  display()
  dlg.showModal()
}
