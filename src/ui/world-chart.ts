import { message, translations } from '../i18n.js'
import { width, height } from '../game/wild-country.js'
import type { Field, FieldFrame, MapPoint } from '../types/field.js'
import type { Language } from '../types/localization.js'

/** Keep an upright draggable field of view in the chart and a separate heading-aware mini map. */
export class WorldChart {
  private observer: ResizeObserver | null = null
  private mini: HTMLCanvasElement | null = null
  private dialog: HTMLDialogElement | null = null
  private repaint: (() => void) | null = null

  /** Reattach the mini map to the latest game chrome. */
  mount(host: HTMLElement, l: Language): void {
    this.close()
    const b = this.mini?.parentElement ?? document.createElement('button')
    b.className = 'world-mini'
    b.dataset['storyAction'] = 'map'
    b.setAttribute('aria-label', message(l, 'field.realm') + ' · M')
    if (!this.mini) {
      this.mini = document.createElement('canvas')
      this.mini.width = this.mini.height = 336
      b.append(this.mini)
    }
    host.append(b)
  }
  /** Keep a single large chart frontmost while the player inspects nearby places. */
  show(
    root: HTMLElement,
    view: Field,
    frame: FieldFrame,
    l: Language,
    travel: (id: string) => void,
    initial?: string,
  ): void {
    const world = frame.world
    if (!world) return
    this.close()
    const dialog = document.createElement('dialog')
    this.dialog = dialog
    dialog.className = 'world-sheet'
    dialog.style.setProperty('--world-aspect', String(width / height))
    dialog.setAttribute('aria-label', message(l, 'field.realm'))
    dialog.innerHTML = `<header><h2>${message(l, 'field.realm')}</h2><button class="world-back" aria-label="${translations[l].close}">×</button></header>
     <section><canvas width="${width * 8}" height="${height * 8}"></canvas></section>
     <footer><select aria-label="${message(l, 'field.realm')}"></select><button data-here>${message(l, 'field.here')}</button><button data-jump>${message(l, 'field.jump')}</button></footer>`
    const body = dialog.querySelector('section')!
    const canvas = dialog.querySelector('canvas')!
    const select = dialog.querySelector('select')!
    const jump = dialog.querySelector<HTMLButtonElement>('[data-jump]')!
    const choices = world.points.filter((p) => p.unlocked)
    let selected =
      choices.find((p) => p.id === initial) ?? choices.find((p) => p.current) ?? choices[0]!
    /** Preserve the anchor, falling back to a dot only when both label positions overlap. */
    const layout = (): void => {
      const buttons = Array.from(body.querySelectorAll<HTMLButtonElement>('[data-point]'))
      /** Prioritize the destination and the two camps before optional points. */
      const rank = (b: HTMLButtonElement) =>
        b.dataset['point'] === selected.id
          ? 0
          : b.classList.contains('camp-pin')
            ? 1
            : b.classList.contains('minor-pin')
              ? 3
              : 2
      const box = body.getBoundingClientRect()
      // Reserve fishing and service symbols before choosing a side for nearby town names.
      const placed = choices
        .filter((p) => p.symbol)
        .map(
          (p) =>
            new DOMRect(
              box.left + ((p.x + 0.5) * box.width) / width - 10,
              box.top + ((p.z + 0.5) * box.height) / height - 10,
              20,
              20,
            ),
        )
      for (const b of buttons.sort((a, b) => rank(a) - rank(b))) {
        if (b.classList.contains('sight-pin') && rank(b) > 0) continue
        b.classList.remove('crowded')
        b.title = b.textContent ?? ''
        b.classList.toggle('pin-above', b.dataset['above'] === 'true')
        /** Keep text within the paper and clear of any higher-priority label. */
        const fits = (r: DOMRect) =>
          r.left >= box.left &&
          r.right <= box.right &&
          r.top >= box.top &&
          r.bottom <= box.bottom &&
          placed.every(
            (other) =>
              other.right + 2 < r.left ||
              other.left > r.right + 2 ||
              other.bottom + 2 < r.top ||
              other.top > r.bottom + 2,
          )
        if (!fits(b.getBoundingClientRect())) {
          b.classList.toggle('pin-above')
          if (!fits(b.getBoundingClientRect()) && rank(b) > 0) b.classList.add('crowded')
        }
        placed.push(b.getBoundingClientRect())
      }
    }
    /** Check availability using the same discovery list as the map. */
    const choose = (p: MapPoint, move = true): void => {
      selected = p
      select.value = p.id
      jump.hidden = !p.camp
      if (move) view.aim(p.x, p.z)
      for (const b of body.querySelectorAll<HTMLElement>('[data-point]'))
        b.setAttribute('aria-pressed', String(b.dataset['point'] === p.id))
      layout()
    }
    for (const p of choices) {
      select.add(new Option(p.name, p.id))
      const b = document.createElement('button')
      b.textContent = p.name
      b.className = p.camp ? 'camp-pin' : p.sight || p.symbol ? 'sight-pin' : ''
      if (p.symbol) b.dataset['symbol'] = p.symbol
      if (p.sight || p.symbol) {
        b.title = p.name
        b.setAttribute('aria-label', p.name)
      }
      b.style.left = ((p.x + 0.5) / width) * 100 + '%'
      b.style.top = ((p.z + 0.5) / height) * 100 + '%'
      const higher = [
        'lights',
        'ferry',
        'old-ferry',
        'quarry',
        'northwest-bridge',
        'quarry-passage',
        'trail',
      ].includes(p.id)
      b.dataset['above'] = String(higher)
      if (!p.camp && !p.current) b.classList.add('minor-pin')
      b.onclick = (e) => {
        if (e.detail === 0) choose(p)
      }
      b.dataset['point'] = p.id
      body.append(b)
    }
    select.onchange = () => choose(choices[select.selectedIndex]!)
    jump.onclick = () => {
      this.close()
      travel(selected.id)
    }
    dialog.querySelector<HTMLButtonElement>('[data-here]')!.onclick = () => view.face('follow')
    dialog.querySelector<HTMLButtonElement>('.world-back')!.onclick = () => this.close()
    dialog.onkeydown = (e) => {
      if (e.code === 'KeyM' && !e.repeat) {
        e.preventDefault()
        e.stopPropagation()
        this.close()
      }
    }
    dialog.onclose = () => {
      if (this.dialog === dialog) this.close()
    }
    root.append(dialog)
    dialog.showModal()
    this.observer = new ResizeObserver(layout)
    this.observer.observe(body)
    choose(selected, !!initial)
    let area = view.survey(canvas, false)
    this.repaint = () => {
      area = view.survey(canvas, false)
    }
    let drag: {
      id: number
      x: number
      z: number
      left: number
      top: number
      moved: boolean
    } | null = null
    /** Map both click and drag through the rendered canvas rectangle. */
    const at = (e: PointerEvent): { x: number; z: number } => {
      const r = canvas.getBoundingClientRect()
      return {
        x: ((e.clientX - r.left) / r.width) * width - 0.5,
        z: ((e.clientY - r.top) / r.height) * height - 0.5,
      }
    }
    body.onpointerdown = (e) => {
      if (e.button !== 0 || drag || !area) return
      const p = at(e)
      const inside = Math.abs(p.x - area.x) < area.w / 2 && Math.abs(p.z - area.z) < area.h / 2
      drag = {
        id: e.pointerId,
        x: inside ? area.x - p.x : 0,
        z: inside ? area.z - p.z : 0,
        left: e.clientX,
        top: e.clientY,
        moved: false,
      }
      body.setPointerCapture(e.pointerId)
      if (!inside) view.aim(p.x, p.z)
    }
    body.onpointermove = (e) => {
      if (!drag || e.pointerId !== drag.id) return
      if (!drag.moved && Math.hypot(drag.left - e.clientX, drag.top - e.clientY) < 3) return
      drag.moved = true
      const p = at(e)
      dialog.classList.add('surveying')
      view.aim(p.x + drag.x, p.z + drag.z)
    }
    body.onpointerup = (e) => {
      if (!drag || e.pointerId !== drag.id) return
      if (!drag.moved) {
        const hit = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest<HTMLElement>('[data-point]')
        const point = choices.find((p) => p.id === hit?.dataset['point'])
        if (point) choose(point)
      }
      drag = null
      dialog.classList.remove('surveying')
    }
    body.onlostpointercapture = body.onpointercancel = () => {
      drag = null
      dialog.classList.remove('surveying')
    }
  }
  /** A camera movement updates both scales without changing the chosen destination. */
  paint(view: Field): void {
    if (this.mini) view.survey(this.mini, true)
    this.repaint?.()
  }
  /** Release modal focus and references even during a navigation. */
  close(): void {
    this.observer?.disconnect()
    this.observer = null
    this.dialog?.close()
    this.dialog?.remove()
    this.dialog = null
    this.repaint = null
  }
}
