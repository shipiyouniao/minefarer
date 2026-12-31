import { beastHealth } from '../game/ecology.js'
import { Skirmish } from '../game/wildlife.js'
import { catalogued, character, STARTER, surveyXP } from '../game/adventurer.js'
import { message } from '../i18n.js'
import type { StorySession } from '../application/story-session.js'
import type { Language } from '../types/localization.js'
import type { SoundEffects } from '../types/audio.js'
import type { WorldField } from './world-field.js'
import { index, width } from '../game/wild-country.js'
import type { FieldFrame, FieldTile } from '../types/field.js'
import type { Beast, Contact, Species, WildBlock } from '../types/wildlife.js'
import type { AdventureField } from './adventure-field.js'
import { variantCopy } from './variant-copy.js'

/** Field and journal use one name per species. */
export function speciesName(l: Language, beast: Beast): string {
  if (beast === 'hare') return message(l, 'field.hare')
  if (beast === 'owl') return message(l, 'field.owl')
  if (beast === 'crab') return message(l, 'field.crab')
  if (beast === 'heron') return message(l, 'field.heron')
  return beast === 'fox'
    ? message(l, 'field.fox')
    : beast === 'stag'
      ? message(l, 'field.stag')
      : beast === 'ray'
        ? message(l, 'field.ray')
        : message(l, 'field.moth')
}
/** Opponent name and level, without disclosing tactics. */
export function beastLabel(l: Language, d: Species): string {
  return speciesName(l, d.beast) + ' · ' + message(l, 'field.rank', { n: d.level })
}

/** Project changes into the existing terrain. Keep the pre-fight frame for clearing overlays. */
function projection(b: Skirmish, l: Language, original: FieldFrame): FieldFrame {
  const { trail } = b
  const tiles = original.tiles.slice()
  const changed: FieldTile[] = []
  const live = !!b.life && !!b.hp
  const route = !b.stats.attack && live ? b.retreat() : []
  const warning = new Set(b.targets),
    ordinary = new Set(b.alive.filter((f) => f.animal.beast !== 'ray').flatMap((f) => f.forecast)),
    waves = new Set(b.alive.filter((f) => f.animal.beast === 'ray').flatMap((f) => f.forecast))
  for (const i of b.ground) {
    const old = tiles[i]!
    const enemy = b.alive.find((f) => f.square === i),
      lamp = i === b.lamp && b.alive.some((f) => f.animal.beast === 'moth' && !f.exposed) && live
    const kind = trail.flags.has(i)
      ? 'flag'
      : trail.safe(i)
        ? old.bridge
          ? 'bridge'
          : 'open'
        : 'closed'
    const number = trail.safe(i) ? (trail.land.nearby.get(i) ?? 0) : 0
    const danger = live && warning.has(i)
    const tip = [
      message(l, 'field.wildTile', { row: old.z + 1, col: old.x + 1 }),
      enemy
        ? beastLabel(l, enemy.animal)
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
    const legal = live && !enemy && typeof b.plan(i) !== 'string'
    const tile: FieldTile = {
      ...old,
      kind,
      number,
      danger,
      forecast: live && waves.has(i),
      overlap: live && waves.has(i) && ordinary.has(i),
      tip,
      footing: legal && kind === 'open',
      ...(route.includes(i) && i !== b.player ? { tint: '#80dec9' } : {}),
      ...(lamp ? { label: '★', tint: '#ffc54a' } : {}),
      ...(trail.triggered.has(i) ? { mark: 'triggered' } : {}),
      frontier: kind === 'closed' && legal,
    }
    tiles[i] = tile
    changed.push(tile)
  }
  const opponents = b.alive.map((f) => ({
    id: f.animal.id,
    square: f.square,
    exposed: f.exposed,
    aim: f.aim,
  }))
  const hunt = {
    turn: b.turn,
    maxLife: b.maxLife,
    opponents,
    enemy: b.enemy,
    exposed: b.focus.exposed,
    hp: b.hp,
    life: b.life,
    flash: b.flash,
  }
  const animals = b.population.members
    .filter(
      (a) =>
        a.hp && original.tiles[a.position] && original.world!.animals.some((d) => d.id === a.id),
    )
    .map((a) => ({ ...a }))
  return {
    ...original,
    player: b.player,
    lesson: null,
    tiles,
    world: { ...original.world!, animals, hunt, changed, targets: [], guidePath: route },
  }
}

/** Only an unsuccessful action needs a short status. */
function blocked(l: Language, problem: WildBlock): string {
  switch (problem) {
    case 'unarmed':
      return message(l, 'field.unarmed')
    case 'points':
      return message(l, 'field.wildAP')
    case 'range':
      return message(l, 'field.wildRange')
    case 'approach':
      return message(l, 'field.wildPath')
    case 'spent':
      return message(l, 'field.wildSpent')
    case 'flags':
      return message(l, 'field.wildFlag')
    case 'glow':
      return message(l, 'field.wildMoth')
    case 'shell':
      return message(l, 'field.wildStag')
    case 'over':
      return ''
  }
}

/** The field owns all visuals and pointer gestures. The HUD only owns combat actions. */
export function fightWild(
  root: HTMLElement,
  l: Language,
  c: Contact,
  world: WorldField,
  session: StorySession,
  field: AdventureField,
  sounds: SoundEffects,
  signal: AbortSignal,
  done: () => void,
): (language: Language) => void {
  const d = c.animal,
    initialRecords = catalogued(session.camp.story.hero ?? STARTER),
    stats = character(session.camp.story),
    terrain = world.terrain,
    b = new Skirmish(
      c,
      stats,
      world.exploration,
      (n) =>
        world.available(n) &&
        !!world.tile(n) &&
        (!world.tile(n)?.icon || world.tile(n)?.icon === 'waypost'),
      world.wildlife,
    )
  const side = b.radius * 2 + 1
  const footprint = Array.from({ length: side * side }, (_, j) =>
    index(
      (b.enemy % width) + (j % side) - b.radius,
      Math.floor(b.enemy / width) + Math.floor(j / side) - b.radius,
    ),
  )
  const live = field.active
  const dlg = document.createElement('dialog')
  dlg.className = 'wild-battle'
  dlg.setAttribute('aria-label', beastLabel(l, d))
  let ticker: ReturnType<typeof setInterval> | undefined
  let last = performance.now()
  let notice: ReturnType<typeof setTimeout> | undefined
  let closed = false,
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
  grid.style.setProperty('--side', String(side))
  board.append(grid)
  board.hidden = true
  status.setAttribute('aria-live', 'polite')
  dlg.append(header, board, status, bar)
  /** Restore ordinary field picking, clear colored tiles, and keep the final position. */
  const dismiss = (): void => {
    if (closed) return
    closed = true
    clearInterval(ticker)
    clearTimeout(notice)
    signal.removeEventListener('abort', dismiss)
    window.removeEventListener('keydown', escape, true)
    if (!signal.aborted && live) {
      field.clash(null)
      field.fighting({
        ...terrain,
        player: b.player,
        world: {
          ...terrain.world!,
          animals: world.present(),
          changed: [...b.ground, b.enemy].map((i) => terrain.tiles[i]!),
        },
      })
    }
    dlg.close()
    dlg.remove()
    if (signal.aborted) return
    if (!live) field.clash(null)
    done()
  }
  /** A nonmodal combat HUD must also respond to Escape when the canvas has focus. */
  const escape = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || root.querySelector('dialog[open]:not(.wild-battle)')) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!busy && (!b.life || !b.hp)) dismiss()
    else if (live) root.querySelector<HTMLButtonElement>('[data-field-action="settings"]')?.click()
  }
  /** Show the same accessible cell controls under the projected board and in the flat fallback. */
  const display = (): void => {
    clearTimeout(notice)
    status.hidden = false
    const finished = !b.life || !b.hp
    const rank = character(session.camp.story).level
    const records = finished ? catalogued(session.camp.story.hero ?? STARTER) - initialRecords : 0
    const loot =
      message(l, 'field.foeXP', { n: b.xp }) + ' · ' + variantCopy(l).supplies + ' +' + b.supplies
    const target = b.focus.animal
    const roster =
      b.alive.length > 1
        ? '<div class="foes">' +
          b.alive
            .map(
              (f) =>
                '<button data-enemy="' +
                f.square +
                '" aria-pressed="' +
                (f.square === b.enemy) +
                '">' +
                speciesName(l, f.animal.beast) +
                ' ' +
                f.animal.hp +
                '</button>',
            )
            .join('') +
          '</div>'
        : ''
    header.innerHTML = `<div>${beastLabel(l, target)} <b>${target.hp}/${beastHealth(target)}</b><progress max="${beastHealth(target)}" value="${target.hp}"></progress></div><div>${message(l, 'field.wildLife')} · ${message(l, 'field.rank', { n: rank })} <b>${b.life}/${b.maxLife}</b><progress max="${b.maxLife}" value="${b.life}"></progress></div>`
    if (!finished) {
      header.insertAdjacentHTML(
        'beforeend',
        `<div class="wild-points">${message(l, 'battle-presentation.turn')} ${b.turn}<br>${message(l, 'battle-presentation.action-points')} <b>${b.points}/${b.budget}</b></div>`,
      )
      header.insertAdjacentHTML('beforeend', roster)
      header.insertAdjacentHTML(
        'beforeend',
        '<div class="turn-clock" role="timer"><span>◴</span><progress max="' +
          b.clock.interval +
          '" value="' +
          b.clock.remaining +
          '"></progress><b>' +
          Math.ceil(b.clock.remaining / 1000) +
          '</b></div>',
      )
    }
    if (finished) {
      status.innerHTML = `<span>${b.hp ? message(l, 'field.heroDown') : message(l, 'field.foeDown') + ' ' + loot}</span><small>${rank > stats.level ? message(l, 'field.rank', { n: stats.level }) + ' → ' + rank : ''}</small>`
      if (records > 0) {
        const credit = document.createElement('small')
        credit.dataset['record'] = String(records)
        credit.textContent = message(l, 'field.fieldCredit', { n: records * surveyXP })
        if (Math.floor((records + initialRecords) / 4) > Math.floor(initialRecords / 4))
          credit.textContent += ' · ' + message(l, 'field.defense') + ' +1'
        status.append(credit)
      }
      bar.replaceChildren()
      clearInterval(ticker)
      notice = setTimeout(dismiss, records ? 2350 : 1350)
    } else {
      status.innerHTML = '<span></span>'
      status.hidden = true
      const attack = stats.attack
        ? `<button data-move="attack" ${typeof b.plan(b.enemy) === 'string' ? 'disabled' : ''}>${message(l, 'battle-presentation.attack')} · 2</button>`
        : ''
      bar.innerHTML = `<button data-move="end">${message(l, 'battle-presentation.end-turn')}</button>${attack}<button data-move="flag" aria-pressed="${flags}">${message(l, 'story.flag')}</button>`
      if (!stats.attack) {
        const hint = document.createElement('strong')
        hint.className = 'guide-flight'
        hint.textContent = message(l, 'field.retreatLine')
        bar.prepend(hint)
      }
    }
    const frame = projection(b, l, terrain)
    dlg.dataset['turn'] = String(b.turn)
    dlg.dataset['life'] = String(b.life)
    dlg.dataset['hp'] = String(b.hp)
    dlg.dataset['position'] = String(b.player)
    dlg.dataset['enemyCell'] = String(b.enemy)
    if (!stats.attack && frame.world?.guidePath?.length) {
      const route = frame.world.guidePath
      dlg.dataset['escape'] = String(route[Math.min(route.length - 1, b.points)])
    } else delete dlg.dataset['escape']
    if (live) field.fighting(frame)
    for (const [j, i] of footprint.entries()) {
      let el = grid.children[j] as HTMLButtonElement | undefined
      if (!el) {
        el = document.createElement('button')
        el.dataset['wildCell'] = String(i)
        el.onfocus = () => {
          focus = i
        }
        el.oncontextmenu = (e) => {
          e.preventDefault()
          void act(i, true)
        }
        grid.append(el)
      }
      const t = frame.tiles[i]
      const ground = b.ground.has(i) || i === b.enemy
      el.disabled = finished || !ground
      el.tabIndex = i === focus ? 0 : -1
      if (!t || !ground) {
        el.className = 'rock'
        continue
      }
      el.className = t.kind + (t.danger ? ' danger' : '') + (t.frontier ? ' edge' : '')
      el.setAttribute('aria-label', t.tip!)
      el.textContent =
        (i === b.player ? '♟' : b.alive.some((f) => f.square === i) ? '◆' : (t.label ?? '')) +
        (t.kind === 'flag' ? '⚑' : String(t.number || ''))
    }
  }
  /** Validate again after walking. No input may land on the underlying world. */
  const act = async (i: number, secondary = false): Promise<void> => {
    if (closed || busy) return
    if (!b.hp || !b.life) {
      dismiss()
      return
    }
    if (!secondary && b.enemy !== i && b.alive.some((f) => f.square === i)) {
      b.select(i)
      display()
    }
    const plan = b.plan(i, secondary)
    if (typeof plan === 'string') {
      sounds.play('blocked')
      status.querySelector('span')!.textContent = blocked(l, plan)
      status.hidden = false
      clearTimeout(notice)
      notice = setTimeout(() => {
        status.hidden = true
      }, 1100)
      return
    }
    busy = true
    const old =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset['move']
        : undefined
    if (plan.path.length > 1) await field.walk(plan.path)
    if (closed) return
    b.act(i, secondary)
    session.settleFight(b)
    busy = false
    // Repeated flag toggles must not steal time from the enemy clock.
    if (plan.action === 'end' || plan.path.length > 1) last = performance.now()
    if (b.escaped) {
      dismiss()
      if (world.land.cells[b.player]?.plot) {
        const shots = world.defendTown()
        if (shots.length) {
          field.volley(shots)
          field.populate(world.present())
          session.saveTrail(world.exploration.checkpoint())
          sounds.play('damage')
        }
      }
      return
    }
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
    display()
    if (old && b.hp && b.life)
      bar
        .querySelector<HTMLButtonElement>('[data-move="' + old + '"]:enabled')
        ?.focus({ preventScroll: true })
  }
  /** The existing renderer switches input routing without moving its camera. */
  const begin = (): void => {
    dlg.classList.add('fighting')
    board.hidden = false
    if (live) {
      dlg.classList.add('on-trail')
      dlg.show()
      field.clash(c, (i, alt) => {
        void act(i, alt || flags)
      })
    } else dlg.showModal()
    if (c.opening || c.route.length > 1) session.settleFight(b)
    if (c.opening) {
      sounds.play(b.hp ? 'confirm' : 'win')
    }
    display()
    if (!b.hp || !b.life) return
    last = performance.now()
    ticker = setInterval(() => {
      const now = performance.now()
      const dt = now - last
      last = now
      if (!b.hp || !b.life || closed) return
      if (
        b.surge(
          dt,
          busy ||
            document.hidden ||
            !document.hasFocus() ||
            !!root.querySelector('dialog[open]:not(.wild-battle)'),
        )
      ) {
        session.settleFight(b)
        sounds.play(!b.life ? 'loss' : b.taken ? 'damage' : 'shield')
        display()
      }
      const meter = header.querySelector('.turn-clock progress')
      if (meter instanceof HTMLProgressElement) {
        meter.max = b.clock.interval
        meter.value = b.clock.remaining
        header.querySelector('.turn-clock b')!.textContent = String(
          Math.ceil(b.clock.remaining / 1000),
        )
      }
    }, 100)
    if (!live) bar.querySelector('button')?.focus({ preventScroll: true })
  }
  dlg.oncancel = (e) => {
    e.preventDefault()
    if (!busy && (!b.life || !b.hp)) dismiss()
  }
  dlg.onclick = (e) => {
    if (!(e.target instanceof HTMLButtonElement)) return
    const { move, wildCell } = e.target.dataset
    if (busy || closed || !b.hp || !b.life) return
    if (e.target.dataset['enemy'] !== undefined) {
      b.select(Number(e.target.dataset['enemy']))
      display()
    } else if (move === 'flag') {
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
    const w = width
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
    } while (footprint.includes(n) && !b.ground.has(n) && n !== b.enemy)
    if (Math.abs(delta) === 1 && Math.floor(n / w) !== Math.floor(focus / w)) return
    const next = grid.children[footprint.indexOf(n)] as HTMLButtonElement | undefined
    if (next) {
      ;(grid.children[footprint.indexOf(focus)] as HTMLButtonElement).tabIndex = -1
      next.tabIndex = 0
      next.focus({ preventScroll: true })
    }
  }
  window.addEventListener('keydown', escape, true)
  signal.addEventListener('abort', dismiss, { once: true })
  root.append(dlg)
  begin()
  // The renderer, movement promise and combat clock remain bound to this encounter.
  return (language) => {
    l = language
    dlg.setAttribute('aria-label', beastLabel(l, d))
    if (!busy && !closed) display()
  }
}
