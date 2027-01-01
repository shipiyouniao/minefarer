import { landmarkX, landmarkZ } from './landmarks.mjs'
import { Valley, terrainHeight } from './valley.mjs'
import { Journey } from './world/journey.mjs'
import { survey, questMarkers } from './world/navigation.mjs'
import { CameraGesture } from './gesture.mjs'
import { clamp } from './geometry.mjs'

export { openTitle } from './title.mjs'
export { openBoards } from './table.mjs'
export const soundtrack = {
  float: new URL('./float.mp3', import.meta.url).href,
  woodland: new URL('./riverbank.mp3', import.meta.url).href,
  reedbank: new URL('./meadow.mp3', import.meta.url).href,
  battle: new URL('./redoubt.mp3', import.meta.url).href,
  percussion: new URL('./sprint.mp3', import.meta.url).href,
  impact: new URL('./strike.mp3', import.meta.url).href,
}

/** The board is replaced by each UI render. Keep one WebGL context, input owner and camera. */
export function createField(hooks, initial) {
  const element = document.createElement('div')
  element.className = 'field-surface'
  element.setAttribute('aria-hidden', 'true')
  const canvas = document.createElement('canvas')
  const labels = document.createElement('canvas')
  const tip = document.createElement('span')
  tip.hidden = true
  element.append(canvas, labels, tip)
  const scene = initial.world
    ? new Journey(canvas, labels, initial, redraw)
    : new Valley(canvas, labels, redraw)
  const bubble = document.createElement('div')
  bubble.className = 'puzzle-whisper'
  bubble.setAttribute('role', 'status')
  bubble.hidden = true
  element.append(bubble)
  const seenHints = new Set()
  let currentHint,
    expires = 0

  /** A first glance near a puzzle, anchored to the real object without moving the camera. */
  function whisper() {
    const hint = scene.view.hint
    const tile = hint && scene.view.tiles[hint.tile]
    if (
      !tile ||
      scene.dramaticCue ||
      scene.combat?.current ||
      scene.portrait ||
      element.closest('#app')?.querySelector('dialog[open]')
    ) {
      bubble.hidden = true
      return
    }
    if (currentHint !== hint.key && seenHints.has(hint.key)) {
      bubble.hidden = true
      return
    }
    if (currentHint === hint.key && performance.now() >= expires) {
      bubble.hidden = true
      return
    }
    const p = scene.screen(
      tile.x,
      terrainHeight(tile) + (tile.station != null ? 1.4 : 0.87),
      tile.z,
    )
    if (!p.visible || p.x < 14 || p.x > scene.w - 14 || p.y < 0 || p.y > scene.h - 22) {
      bubble.hidden = true
      return
    }
    if (bubble.textContent !== hint.text) bubble.textContent = hint.text
    bubble.hidden = false
    const w = bubble.offsetWidth,
      h = bubble.offsetHeight
    const x = clamp(p.x, w / 2 + 9, scene.w - w / 2 - 9)
    const hero = scene.screen(
      scene.hero.position.x,
      scene.hero.position.y + 1.12,
      scene.hero.position.z,
    )
    const radius = (scene.h / scene.distance()) * 0.85
    const overHero =
      Math.abs(hero.x - x) < w / 2 + radius && Math.abs(p.y - 10 - h / 2 - hero.y) < h / 2 + radius
    const below = p.y < h + 65 || (overHero && p.y > hero.y)
    const y = below
      ? p.y + (scene.h / scene.distance()) * 1.55 + 10
      : overHero
        ? Math.min(hero.y - radius - 10, p.y - 10)
        : p.y - 10
    if (
      (!below && y < h + 7) ||
      (below && y + h > scene.h - 12) ||
      (scene.view.world && x - w / 2 < 172 && y < 208)
    ) {
      bubble.hidden = true
      return
    }
    bubble.classList.toggle('below', below)
    bubble.style.left = x + 'px'
    bubble.style.top = y + 'px'
    bubble.style.setProperty('--tip', clamp(p.x - x + w / 2, 12, w - 12) + 'px')
    if (currentHint !== hint.key) {
      currentHint = hint.key
      seenHints.add(hint.key)
      expires = performance.now() + 4800
      setTimeout(() => {
        if (currentHint === hint.key) bubble.hidden = true
      }, 4800)
    }
  }

  let cue = null
  const syncDialogue = () => {
    const line = element.closest('#app')?.querySelector('dialog.dialogue-bar[open]')
    if (!cue && !line) return
    if (
      line === cue &&
      line &&
      line.dataset.cast === scene.dramaticCue?.cast &&
      line.dataset.signalScene === scene.dramaticCue?.scene &&
      line.dataset.line === scene.dramaticCue?.line &&
      line.dataset.gesture === scene.dramaticCue?.gesture
    )
      return
    cue = line
    scene.dramaticCue = line
      ? {
          cast: line.dataset.cast,
          scene: line.dataset.signalScene,
          morning: line.dataset.morning,
          line: line.dataset.line,
          gesture: line.dataset.gesture,
          start: performance.now(),
        }
      : null
    scene.dirty = true
  }
  const cues = new MutationObserver(syncDialogue)
  const app = document.querySelector('#app')
  if (app)
    cues.observe(app, {
      subtree: true,
      attributes: true,
      attributeFilter: ['open', 'data-cast', 'data-gesture', 'data-line', 'data-signal-scene'],
    })
  scene.inputBlocked = () => !!scene.view?.world && hooks.blocked()
  const follow = scene.followCenter.bind(scene)
  scene.followCenter = () => {
    const p = follow()
    const target = scene.view.tiles[scene.view.lesson]
    if (target && !scene.view.convoy && scene.w < 700) {
      p.x = target.x
      p.z = target.z
    }
    return p
  }
  const points = new Map()
  const events = new AbortController()
  let firstDraw = true
  let settings,
    drag,
    pinch,
    hold,
    hoverFrame = 0,
    hoverPoint,
    hovered = null,
    keyboard = null,
    finish,
    area = [],
    route = []
  function redraw() {
    whisper()
    if (scene.combat?.current || (scene.view.mill && scene.dramaticCue) || scene.hasRiverCue())
      return hooks.changed()
    const t = scene.view.tiles[scene.view.lesson]
    if (t) {
      const p = scene.tileAnchor(t.i)
      hooks.projected(t.i, p.x, p.y, (scene.h / scene.distance()) * 1.3)
    }
    const ctx = scene.ctx
    const names = scene.labelsInView
      ? scene.labelsInView.slice()
      : (scene.visibleTiles ?? scene.view.tiles).filter((t) => t.title && t.station == null)
    if (scene.view.world?.residents)
      for (const [id, a] of scene.residents.actors) {
        if (!a.root.visible) continue
        const p = a.root.position
        names.push({
          i: a.cell,
          title: scene.view.world.residents[id].name,
          kind: 'open',
          rise: p.y - 0.06,
          x: p.x,
          z: p.z,
          icon: 'neighbor',
        })
      }
    if (scene.view.world)
      for (const a of scene.view.world.animals) {
        const model = scene.combat.models.get(a.id)
        if (!model?.root.visible || a.activity === 'alert') continue
        const p = model.root.position
        names.push({ i: a.position, title: a.name, kind: 'open', rise: p.y - 0.06, x: p.x, z: p.z })
      }
    // The world fills the viewport. Skip both drawing and picking labels behind its controls.
    const hud =
      scene.view.world && names.length
        ? Array.from(
            element
              .closest('.story-main')
              ?.querySelectorAll('.story-banner, .story-sidebar, .field-tools') ?? [],
            (el) => el.getBoundingClientRect(),
          )
        : []
    const size = clamp(scene.h * 0.017, 12, 22)
    ctx.font = 'bold ' + size + 'px system-ui,sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const occupied = []
    const actor = scene.screen(
      scene.hero.position.x,
      scene.hero.position.y + 0.85,
      scene.hero.position.z,
    )
    const unit = scene.h / scene.distance()
    for (const tile of names) {
      if (
        !tile.title ||
        (!scene.view.world && tile.i === scene.view.player) ||
        (scene.motion && !scene.view.world) ||
        (tile.i === scene.view.lesson && tile.icon === 'exit')
      )
        continue
      const p = scene.screen(
        landmarkX(tile),
        terrainHeight(tile) +
          (tile.plot?.shop && tile.i === tile.plot.shop.door
            ? tile.plot.shop.landing
              ? 4.22
              : 2.45
            : ['guide', 'nia', 'toma', 'watch', 'neighbor'].includes(tile.icon) ||
                tile.plot?.shop?.counters.some((d) => d.merchant === tile.i)
              ? 1.94
              : tile.icon === 'waypost'
                ? 0.71
                : 1.41),
        landmarkZ(tile),
      )
      const w = ctx.measureText(tile.title).width + 18,
        h = size + 10
      let x = p.x,
        y =
          Math.abs(actor.x - p.x) < w / 2 + unit * 0.6 && Math.abs(actor.y - p.y) < unit * 1.7
            ? Math.min(p.y - h / 2 - 2, actor.y - unit * 1.34 - h)
            : p.y - h / 2 - 2
      const blocked = (x, y) =>
        !p.visible ||
        x - w / 2 < 4 ||
        y - h / 2 < 4 ||
        x + w / 2 > scene.w - 4 ||
        y + h / 2 > scene.h - 4 ||
        hud.some(
          (r) =>
            x + w / 2 > r.left - 4 &&
            x - w / 2 < r.right + 4 &&
            y + h / 2 > r.top - 4 &&
            y - h / 2 < r.bottom + 4,
        ) ||
        occupied.some(
          (other) => Math.abs(other.x - x) < (other.w + w) / 2 + 2 && Math.abs(other.y - y) < h + 3,
        ) ||
        scene.labelHits.some(
          (other) =>
            Math.abs(other.x - x) < other.w + w / 2 && Math.abs(other.y - y) < other.h + h / 2,
        )
      if (blocked(x, y)) {
        // Keep pier and workshop names in view without intercepting mine clues.
        if (!scene.view.mill) continue
        const anchors = [
          [0, -1],
          [0, -2],
          [1, 0],
          [-1, 0],
          [1, -1],
          [-1, -1],
          [0, 2],
          [1, -2],
          [-1, -2],
          [1, 1],
          [-1, 1],
          [0, -3],
          [2, 0],
          [-2, 0],
        ]
        const at = anchors
          .map(([dx, dy]) => [x + dx * (w / 2 + 10), y + dy * (h + 3)])
          .find(([px, py]) => !blocked(px, py))
        if (!at) continue
        ;[x, y] = at
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(p.x, p.y)
        ctx.strokeStyle = '#603918b8'
        ctx.lineWidth = 1.4
        ctx.stroke()
      }
      occupied.push({ x, y, w })
      ctx.beginPath()
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 7)
      ctx.fillStyle = '#182840e8'
      ctx.fill()
      ctx.strokeStyle = '#efc886'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.fillStyle = '#fff2ce'
      ctx.fillText(tile.title, x, y)
      scene.labelHits.push({ index: tile.i, x, y, w: w / 2, h: h / 2 })
    }
    if (scene.view.world && settings.markers) questMarkers(scene)
    hooks.changed()
  }
  function hover(i) {
    hovered = i
    const lesson = scene.view.lesson
    const marks = area.length
      ? area
      : (scene.visibleTiles ?? scene.view.tiles).filter((t) => t.scope).map((t) => t.i)
    scene.highlight(i ?? keyboard, route, lesson != null ? [lesson] : [], marks, '#ffe09b')
  }
  function cancelHover() {
    cancelAnimationFrame(hoverFrame)
    hoverFrame = 0
  }
  function reset() {
    cancelHover()
    points.clear()
    drag = pinch = null
    scene.panKeys.clear()
    clearTimeout(hold)
    canvas.classList.remove('dragging')
    tip.hidden = true
    if (hovered !== null) hover(null)
  }
  function coords(p) {
    const box = canvas.getBoundingClientRect()
    return { x: p.clientX - box.left, y: p.clientY - box.top }
  }
  function pair() {
    const [a, b] = [...points.values()]
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)),
    }
  }
  function pick(p) {
    if (!scene.view || !scene.labelHits || !scene.w) return null
    return scene.pick(p.x, p.y)
  }
  // The sheet owns the canvas while open. Only turntable gestures pass through the modal.
  const blocked = () => !scene.portrait && hooks.blocked()
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    cancelHover()
    element.parentElement?.querySelector('.field-choice')?.remove()
    if (blocked()) return
    canvas.setPointerCapture(e.pointerId)
    const p = coords(e)
    points.set(e.pointerId, p)
    tip.hidden = true
    clearTimeout(hold)
    if (points.size > 1) {
      drag = null
      pinch = pair()
      return
    }
    const index = scene.portrait ? null : pick(p)
    drag = new CameraGesture(e, index, settings.leftPan)
    if (scene.portrait) drag.pan = false
    // Use canvas coordinates for the ray pair even inside a non-fullscreen game panel.
    const box = canvas.getBoundingClientRect()
    drag.moveView = {
      pan: (a, b) =>
        scene.pan({ x: a.x - box.left, y: a.y - box.top }, { x: b.x - box.left, y: b.y - box.top }),
      orbit: (x, y) => scene.orbit(x, y),
    }
    drag.previous = { x: e.clientX, y: e.clientY }
    if (index != null && e.pointerType !== 'mouse')
      hold = setTimeout(() => {
        if (drag && !drag.used && !hooks.blocked()) {
          drag.used = true
          hooks.activate(index, true)
        }
      }, 475)
  }
  canvas.onpointermove = (e) => {
    if (blocked()) return
    const p = coords(e)
    if (points.has(e.pointerId)) {
      points.set(e.pointerId, p)
      if (points.size === 2 && pinch) {
        const next = pair()
        scene.zoom(Math.log(pinch.d / next.d))
        if (!scene.portrait) scene.pan(pinch, next)
        pinch = next
      } else if (drag) {
        const q = { x: e.clientX, y: e.clientY }
        drag.move(drag.moveView, drag.previous, q)
        drag.previous = q
        if (drag.used) {
          clearTimeout(hold)
          canvas.classList.add('dragging')
          if (hovered != null) hover(null)
        }
      }
      return
    }
    if (scene.portrait || points.size || e.pointerType !== 'mouse' || scene.motion) return
    hoverPoint = p
    if (!hoverFrame) hoverFrame = requestAnimationFrame(updateHover)
  }
  function updateHover() {
    hoverFrame = 0
    if (points.size || scene.portrait || scene.motion || blocked()) return
    const p = hoverPoint
    const index = pick(p)
    if (index !== hovered) hover(index)
    const text = scene.view.tiles[index]?.tip ?? scene.view.tiles[index]?.title
    tip.hidden = !text
    if (text) {
      tip.textContent = text
      tip.style.left = clamp(p.x + 14, 4, scene.w - tip.offsetWidth - 4) + 'px'
      tip.style.top = Math.max(5, p.y - tip.offsetHeight - 12) + 'px'
    }
  }
  canvas.onpointerleave = () => {
    if (!points.size) reset()
  }
  canvas.onpointerup = (e) => {
    const tap = drag?.isTap(e) ? drag.i : null
    reset()
    if (tap != null && !hooks.blocked()) hooks.activate(tap, e.button === 2)
  }
  canvas.onpointercancel = reset
  canvas.onlostpointercapture = (e) => {
    if (points.has(e.pointerId)) reset()
  }
  canvas.onwheel = (e) => {
    if (blocked()) return
    e.preventDefault()
    scene.zoom(clamp(e.deltaY * 0.0014, -0.25, 0.25))
  }
  canvas.addEventListener('webglcontextlost', reset, { signal: events.signal })
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      scene.dirty = true
    },
    { signal: events.signal },
  )
  window.addEventListener('blur', reset, { signal: events.signal })
  return {
    element,
    get top() {
      return scene.top
    },
    get follow() {
      return scene.follow
    },
    configure(options) {
      if (scene.autoFollow !== options.cameraFollow) {
        scene.autoFollow = options.cameraFollow
        scene.follow = scene.autoFollow && (!scene.top || !!scene.view?.world)
      }
      settings = options
      scene.fps = options.fps
      scene.textScale = options.fontSize / 100
      scene.nextDraw = 0
      scene.dirty = true
    },
    draw(frame, options) {
      this.configure(options)
      // Rebuilding the story root can detach an open bar without mutating its open attribute.
      if (cue && !cue.isConnected) {
        cue = null
        scene.dramaticCue = null
      }
      const newLesson = scene.view?.lesson !== frame.lesson
      const same = scene.view?.id === frame.id
      if (!same || !frame.tiles[keyboard]) keyboard = null
      area = []
      route = []
      reset()
      // A UI update must never resolve an outstanding walk as if it had arrived.
      const moving = same && frame.world && scene.motion && scene.view.player === frame.player
      if (!moving) {
        finish?.()
        scene.motion = null
      }
      // The HUD is still being reattached here. A temporary measurement would survive
      // if the final canvas size is unchanged and ResizeObserver has nothing to report.
      if (firstDraw || !same || !scene.w || !scene.h) scene.resize()
      if (!frame.hint && !frame.world?.hunt) currentHint = null
      scene.draw(frame, same)
      if (firstDraw || !same) syncDialogue()
      // Center a new teaching target once on phones, even with movement tracking disabled.
      if (
        !moving &&
        (newLesson || scene.follow || !same || firstDraw) &&
        frame.lesson != null &&
        scene.w < 700 &&
        !frame.convoy
      )
        scene.focus.copy(scene.followCenter())
      if (!same && !frame.world) {
        scene.pitch = 55
        scene.yaw = -0.12
        scene.offset =
          !frame.battle && frame.width < 14 ? (scene.w > scene.h * 1.2 ? 0.07 : -0.12) : 0
        scene.focus.copy(scene.followCenter())
        if (frame.convoy) {
          scene.yaw = 0
          scene.overview()
        }
      }
      firstDraw = false
      hover(null)
    },
    stopWalk() {
      const m = scene.motion
      if (!m || !scene.view.world) return null
      const index = m.path[Math.min(m.path.length - 1, Math.floor(m.distance ?? 0))]
      scene.motion = null
      finish?.()
      scene.dirty = true
      return index
    },
    walk(path) {
      reset()
      if (path.length < 2) return Promise.resolve()
      return new Promise((resolve) => {
        finish = () => {
          finish = null
          resolve()
        }
        scene.walk(path, finish)
      })
    },
    portrait(slot, worn, beast) {
      if (!scene.view.world) return
      reset()
      if (slot && !scene.portrait) {
        scene.residents?.hide()
        if (scene.guide) scene.guide.root.visible = false
        scene.previewIn(slot)
        for (const model of scene.combat.models.values()) model.root.visible = false
      } else if (!slot && scene.portrait) {
        scene.combat.preview(null)
        scene.previewIn(null)
        scene.combat.sync(scene.view.world.animals)
      }
      if (slot) scene.combat.preview(beast)
      scene.equip(worn)
      scene.dirty = true
    },
    turnPortrait(direction) {
      if (scene.portrait) scene.orbit(direction * 78, 0)
    },
    populate(animals, changed = []) {
      if (changed.length) scene.stream.invalidate(changed)
      if (!scene.view.world) return
      scene.view = { ...scene.view, world: { ...scene.view.world, animals } }
      scene.combat.sync(animals)
      scene.dirty = true
    },
    residents() {
      return scene.residents?.positions() ?? new Map()
    },
    volley(shots) {
      scene.residents?.volley(shots)
      scene.combat?.volley(shots)
    },
    greet(meeting) {
      if (scene.residents) scene.residents.talking = meeting
    },
    clash(state) {
      reset()
      scene.combat?.show(state)
    },
    face(action) {
      if (action === 'follow') {
        if (scene.view.world) scene.lookAtPlayer()
        else scene.track()
      } else if (action === 'top') scene.overview()
      else scene.zoom(action === 'in' ? -0.18 : 0.18)
    },
    pan(key, held) {
      if (held) scene.panKeys.add(key)
      else scene.panKeys.delete(key)
    },
    survey(canvas, mini) {
      if (scene.view.world) return survey(scene, canvas, mini, settings.north)
    },
    aim(x, z) {
      scene.focusOn?.({ x, z })
    },
    point(i) {
      return scene.view.tiles[i] ? scene.tileAnchor(i) : null
    },
    sail(paths) {
      return scene.fleet?.sail(paths) ?? Promise.resolve()
    },
    hit(x, y) {
      const b = canvas.getBoundingClientRect()
      if (x < b.left || y < b.top || x >= b.right || y >= b.bottom || !b.width || !b.height)
        return null
      return pick({ x: x - b.left, y: y - b.top })
    },
    shift(permutation, active) {
      return scene.shift(permutation, active)
    },
    hints(targets, path) {
      if (!scene.view) return
      area = targets
      route = path
      hover(hovered)
    },
    focus(index) {
      keyboard = scene.view?.tiles[index] ? index : null
      // Scrolling the accessible grid cannot bring an offscreen projected square into view.
      if (keyboard !== null && scene.view.dungeon && scene.w && scene.h) {
        const tile = scene.view.tiles[keyboard]
        const p = scene.tileAnchor(keyboard)
        const pad = Math.min(scene.w / 4, scene.h / 4, scene.h / scene.distance())
        if (!p.visible || p.x < pad || p.x > scene.w - pad || p.y < pad + 55 || p.y > scene.h - pad)
          scene.shiftFocus(tile.x - scene.focus.x, tile.z - scene.focus.z)
      }
      hover(null)
    },
    dispose() {
      if (scene.portrait) scene.previewIn(null)
      events.abort()
      reset()
      finish?.()
      cues.disconnect()
      scene.dispose()
      element.remove()
    },
  }
}
