import { LineGame, barTime, directions, haulTarget } from '../game/angling.js'
import { hookAt } from '../game/pastimes.js'
import { message, translations } from '../i18n.js'
import { label } from './trade-copy.js'
import type { Language } from '../types/localization.js'
import type { FishingSpot, Rod, SongClock } from '../types/pastimes.js'
import type { CampSession } from '../application/camp-session.js'
import type { AdventureField } from './adventure-field.js'

/** One cast owns a single sound clock, from the first downbeat through the last pull. */
export function fish(
  root: HTMLElement,
  l: Language,
  camp: CampSession,
  field: AdventureField,
  spot: FishingSpot,
  owner: AbortSignal,
  refresh: () => void,
): void {
  const d = document.createElement('dialog')
  d.className = 'field-settings angling'
  const name = label(l, spot.id)
  d.setAttribute('aria-label', name)
  d.innerHTML = `<form method="dialog"><header><h2>${name}</h2><button aria-label="${translations[l].close}">×</button></header>
 <section><div class="current"><i></i><i></i><i></i><svg viewBox="0 0 320 82" aria-hidden="true"><g class="bobber"><path d="M47 0Q155 57 160 31V10" fill="none" stroke="#e7ebda"/><path d="M160 28v31" stroke="#44293a" stroke-width="3"/><rect x="154" y="17" width="12" height="27" rx="6" fill="#fb6842"/><path fill="#fff4cb" d="M154 28h12v8h-12z"/></g><ellipse cx="160" cy="45" rx="29" ry="5" stroke="#c0f4f3" fill="none"/><path fill="#13395188" d="M215 72Q239 47 269 68l12-10-2 20-11-8q-26 14-53 2"/></svg><strong></strong></div>
 <div class="line-score" hidden><span>${message(l, 'field.castLimit')} 70</span><progress max="100"></progress><b></b></div>
 <p></p><div class="pulse" hidden></div><div class="pull-keys"></div><div class="reel"></div></section></form>`
  const pool = d.querySelector<HTMLElement>('.current')!,
    status = pool.querySelector('strong')!,
    text = d.querySelector('p')!,
    buttons = d.querySelector<HTMLElement>('.reel')!,
    track = d.querySelector<HTMLElement>('.pulse')!,
    gauge = d.querySelector<HTMLElement>('.line-score')!,
    bar = d.querySelector('progress')!,
    count = gauge.querySelector('b')!,
    arrows = d.querySelector<HTMLElement>('.pull-keys')!
  const controller = new AbortController(),
    signal = controller.signal
  let rod: Rod = 'bamboo',
    phase: 'idle' | 'wait' | 'bite' | 'load' | 'play' | 'done' = 'idle',
    delay = 0,
    frame = 0,
    changed = false,
    clock: SongClock | null = null,
    game = new LineGame(0),
    page = -1
  let cursor = document.createElement('i')
  /** Buttons and keyboard use identical decisions, without the browser synthesizing another click. */
  const button = (s: string, act: () => void, into: HTMLElement = buttons): HTMLButtonElement => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'field-accept'
    b.textContent = s
    b.onclick = act
    into.append(b)
    return b
  }
  /** A result can settle only while the traveler still stands at the selected dock. */
  const finish = (points: number): void => {
    phase = 'done'
    clock?.stop()
    clock = null
    pool.classList.remove('biting')
    arrows.replaceChildren()
    track.hidden = true
    buttons.replaceChildren()
    const item = hookAt(camp.story, rod)
    const won =
      item &&
      points >= haulTarget &&
      camp.craft({ type: 'land', spot: spot.id, rod, score: points })
    if (won) changed = true
    status.textContent = won ? message(l, 'field.caught') : message(l, 'field.castMiss')
    text.textContent = won ? label(l, item) + ' × 1' : label(l, rod)
    button(message(l, 'field.castReload'), choose)
  }
  /** Set up new marker nodes only once per bar. */
  const draw = (): void => {
    if (!clock || signal.aborted || !d.isConnected || !d.open) {
      clock?.stop()
      return
    }
    const t = clock.elapsed()
    game.advance(t)
    bar.value = game.score
    count.textContent = String(game.score)
    const beats = game.bars[game.bar]
    if (!beats) {
      finish(game.score)
      return
    }
    if (page !== game.bar) {
      page = game.bar
      track.replaceChildren()
      arrows.replaceChildren()
      const keys = beats[0]!.keys
      text.textContent = keys.length ? message(l, 'field.castKeys') : message(l, 'field.castPulse')
      if (keys.length) for (const key of directions) button(key, () => press(key), arrows)
      for (const beat of beats) {
        const dot = document.createElement('span')
        dot.style.left = (beat.at * 100) / barTime + '%'
        dot.className = 'beat'
        track.append(dot)
      }
      for (const key of keys) {
        const tile = document.createElement('b')
        tile.textContent = key
        track.append(tile)
      }
      cursor = document.createElement('i')
      track.append(cursor)
    }
    cursor.style.left = ((t % barTime) * 100) / barTime + '%'
    track.querySelectorAll('span').forEach((n, i) => n.classList.toggle('spent', i < game.note))
    track.querySelectorAll('b').forEach((n, i) => {
      n.classList.toggle('used', i < game.pressed)
      n.classList.toggle('next', i === game.pressed)
    })
    status.textContent =
      t - game.feedback < 340
        ? (game.last > 0 ? '+' : '') + game.last
        : game.bar + 1 + ' / ' + game.bars.length
    frame = requestAnimationFrame(draw)
  }
  /** Wait for the actual soundtrack, not a countdown started during its download. */
  const start = async (): Promise<void> => {
    phase = 'load'
    clearTimeout(delay)
    pool.classList.remove('biting')
    status.textContent = '…'
    clock = await field.fishClock(signal)
    if (signal.aborted || !d.open) {
      clock.stop()
      return
    }
    phase = 'play'
    page = -1
    game = new LineGame(Math.floor(Math.random() * 1048576))
    track.hidden = gauge.hidden = false
    buttons.replaceChildren()
    const pull = button(message(l, 'field.castStart') + '　' + message(l, 'field.castLeft'), () =>
      press(' '),
    )
    pull.onpointerdown = (e) => {
      if (e.button === 0) press(' ')
    }
    pull.onclick = (e) => {
      if (!e.detail) press(' ')
    }
    draw()
  }
  /** One landing marker ends a directional run, even after a mistaken arrow. */
  const press = (key: string): void => {
    if (document.hidden || signal.aborted) return
    if (phase === 'bite' && key === ' ') void start()
    else if (phase === 'play' && clock) game.play(clock.elapsed(), key)
  }
  /** Only issue a bite in the foreground. */
  const bite = (): void => {
    if (document.hidden) {
      delay = window.setTimeout(bite, 350)
      return
    }
    phase = 'bite'
    pool.classList.add('biting')
    status.textContent = message(l, 'field.castHook')
    buttons.replaceChildren()
    button(message(l, 'field.castHook'), () => press(' '))
    delay = window.setTimeout(() => {
      if (document.hidden) bite()
      else finish(0)
    }, 2200)
  }
  /** Fishing never begins as a side effect of walking over the marker. */
  const cast = (choice: Rod): void => {
    rod = choice
    phase = 'wait'
    d.focus()
    buttons.replaceChildren()
    status.textContent = message(l, 'field.castWait')
    text.textContent = message(l, 'field.castLeft')
    delay = window.setTimeout(bite, 1350 + Math.random() * 1900)
  }
  /** Changing rods changes the fish, not the difficulty or timing. */
  function choose(): void {
    phase = 'idle'
    buttons.replaceChildren()
    gauge.hidden = true
    status.textContent = message(l, 'field.fishing')
    text.textContent = message(l, 'field.lockReel')
    for (const choice of ['bamboo', 'reel'] as const) {
      const id = hookAt(camp.story, choice)
      if (!id) continue
      if (choice === 'reel') text.textContent = ''
      const known = camp.story.hero?.pastimes?.caught.includes(id)
      button(label(l, choice) + ' · ' + (known ? label(l, id) : '？'), () => cast(choice)).dataset[
        'rod'
      ] = choice
    }
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (!d.open) return
      const key = (
        {
          KeyW: '↑',
          KeyA: '←',
          KeyS: '↓',
          KeyD: '→',
          ArrowUp: '↑',
          ArrowLeft: '←',
          ArrowDown: '↓',
          ArrowRight: '→',
          Space: ' ',
        } as Record<string, string>
      )[e.code]
      if (!key || phase === 'idle' || phase === 'done') return
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) press(key)
    },
    { capture: true, signal },
  )
  d.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !(e.target instanceof Element) || e.target.closest('button')) return
    press(' ')
  })
  /** Abort pending beats and restore the exploration mix, even when the field is disposed. */
  const close = (): void => {
    controller.abort()
    cancelAnimationFrame(frame)
    clearTimeout(delay)
    clock?.stop()
    owner.removeEventListener('abort', close)
    d.remove()
    if (changed && !owner.aborted) refresh()
  }
  owner.addEventListener('abort', close, { once: true })
  d.onclose = close
  root.append(d)
  choose()
  d.showModal()
}
