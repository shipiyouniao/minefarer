import { nextFrameTime } from './frame-time.mjs'
import { Cove, projector, scenery } from './table-landscape.mjs'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// A locked, tilted orthographic camera keeps ranks parallel and exposes the sides of raised keys.
// Screen Y = world Y * cos(tilt) + height * sin(tilt). Compensate at the top face, so the
// accessible buttons, Survey headers and Sonar bearings stay registered with the projection.
const tilt = Math.PI / 6
const ink = [
  '',
  '#235db7',
  '#126c58',
  '#bf432e',
  '#6548a0',
  '#983622',
  '#147584',
  '#202b42',
  '#636876',
]
const palettes = {
  classic: ['#5276a4', '#304c73', '#a0c5e9'],
  a: ['#437aa9', '#244969', '#9ddaff'],
  b: ['#9870ac', '#543e6b', '#f3caff'],
  sonar: ['#227b8a', '#155365', '#a2efdb'],
  survey: ['#617d99', '#394f69', '#c2dbec'],
}
const glyphs = ['1', '2', '3', '4', '5', '6', '7', '8', '≈', '✓', '×', '◇', '≋', '✧', '+', '✦']

// Rasterize once into a high-resolution texture atlas. Only publicly revealed counts are sampled.
function atlas() {
  const surface = document.createElement('canvas')
  surface.width = surface.height = 512
  const c = surface.getContext('2d')
  c.fillStyle = '#fff'
  c.textAlign = 'center'
  glyphs.forEach((s, i) => {
    c.font = i < 8 ? '800 116px Arial' : 'bold 104px "Segoe UI Symbol",sans-serif'
    const m = c.measureText(s)
    const x = 64 + (i % 4) * 128,
      y = 64 + Math.floor(i / 4) * 128
    c.fillText(s, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, 115)
  })
  const texture = new T.CanvasTexture(surface)
  texture.anisotropy = 4
  return texture
}

// The free edge of the pennant curls back. Its pole and foot are separate solid pieces.
function cloth() {
  const g = new T.PlaneGeometry(0.54, 0.35, 10, 3),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 0.54 + 0.5
    p.setY(i, p.getY(i) * (0.99 - 0.22 * u) + 0.035 * Math.sin(6 * u))
    p.setZ(i, 0.066 * Math.sin(6.4 * u))
  }
  g.computeVertexNormals()
  return g
}

class Table {
  constructor(invalidate, lens) {
    this.lens = lens
    scenery((this.scene = new T.Scene()))
    this.meshes = new Map()
    this.solid = new T.MeshStandardMaterial({ roughness: 0.61, metalness: 0.05 })
    this.plain = new T.MeshBasicMaterial()
    this.texture = atlas()
    this.letters = new T.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      depthWrite: false,
      alphaTest: 0.03,
    })
    this.models = {
      cap: new RoundedBoxGeometry(1, 1, 1, 2, 0.125),
      base: new RoundedBoxGeometry(1, 1, 1, 1, 0.095),
      orb: new T.SphereGeometry(0.5, 16, 10),
      cloth: cloth(),
      rod: new T.CylinderGeometry(0.5, 0.5, 1, 10),
      box: new T.BoxGeometry(),
    }
    this.matrix = new T.Object3D()
    this.color = new T.Color()
    this.motion = !matchMedia('(prefers-reduced-motion:reduce)').matches
    this.state = []
    this.starts = new Map()
    this.resize = new ResizeObserver(invalidate)
    this.update = new MutationObserver(invalidate)
  }
  attach(grid) {
    if (grid === this.grid) return
    this.grid?.classList.remove('has-table')
    this.resize.disconnect()
    this.update.disconnect()
    this.grid = grid
    if (!grid) return
    this.resize.observe(grid)
    this.resize.observe(grid.closest('.board-viewport'))
    this.update.observe(grid.closest('.board-viewport'), {
      attributes: true,
      attributeFilter: ['class'],
    })
    this.update.observe(grid, {
      attributes: true,
      subtree: true,
      attributeFilter: ['class', 'data-number', 'data-state'],
    })
    this.mode =
      grid.dataset.side ??
      (grid.closest('.survey-grid')
        ? 'survey'
        : grid.closest('.sonar-grid-wrap')
          ? 'sonar'
          : 'classic')
  }
  // A mesh per geometry, not per tile. Extra flag and mine parts grow only when needed.
  batch(id, geometry, mat) {
    let m = this.meshes.get(id)
    if (!m || m.count >= m.instanceMatrix.count) {
      const capacity = m ? m.instanceMatrix.count * 2 : 64
      const next = new T.InstancedMesh(geometry, mat, capacity)
      next.frustumCulled = false
      next.count = 0
      if (m) {
        next.setColorAt(0, this.color)
        next.instanceMatrix.array.set(m.instanceMatrix.array)
        next.instanceColor.array.set(m.instanceColor.array)
        next.count = m.count
        this.scene.remove(m)
        m.dispose()
      }
      m = next
      this.scene.add(m)
      this.meshes.set(id, m)
    }
    return m
  }
  piece(name, color, x, y, z, w, h, d, turn = 0, unlit = false) {
    const m = this.batch(
      name + (unlit ? 'flat' : ''),
      this.models[name],
      unlit ? this.plain : this.solid,
    )
    const item = this.matrix
    item.position.set(x, y, z)
    item.scale.set(w, h, d)
    item.rotation.set(0, 0, turn)
    item.updateMatrix()
    m.setMatrixAt(m.count, item.matrix)
    m.setColorAt(m.count++, this.color.set(color))
  }
  glyph(id, x, y, z, size, color) {
    const name = 'label' + id
    if (!this.models[name]) {
      const p = new T.PlaneGeometry(1, 1),
        uv = p.attributes.uv
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (uv.getX(i) + (id % 4)) / 4, (uv.getY(i) + 3 - Math.floor(id / 4)) / 4)
      this.models[name] = p
    }
    const m = this.batch(name, this.models[name], this.letters),
      item = this.matrix
    item.position.set(x, y, z)
    item.scale.set(size, size / this.lens.cos, 1)
    item.rotation.set(0, 0, 0)
    item.updateMatrix()
    m.setMatrixAt(m.count, item.matrix)
    m.setColorAt(m.count++, this.color.set(color))
  }
  paint(renderer, now, settings, hover, pressed, w, h) {
    const g = this.grid
    if (!g || !g.clientWidth) return false
    const cells = g.querySelectorAll('.cell[data-cell]')
    if (!cells.length) return false
    // The observer watches grid classes, including this one. Avoid self-invalidating idle frames.
    if (!g.classList.contains('has-table')) g.classList.add('has-table')
    const port = g.closest('.board-viewport')
    if (port.classList.contains('obscured')) return false
    const { cos, sin, camera } = this.lens
    const area = port.getBoundingClientRect(),
      rect = g.getBoundingClientRect()
    const limits = port.closest('.free-game').getBoundingClientRect()
    const edge = g.closest('.survey-grid')?.getBoundingClientRect() ?? rect
    const pad = Math.min(13, (area.height - edge.height) / 2, (area.width - edge.width) / 2)
    const brim = Math.max(0, pad)
    // Clip to the scrollable field, including sticky Survey clues. Scissoring makes both
    // Twin boards independently pannable while retaining one fixed camera and depth buffer.
    const l = Math.max(0, Math.floor(Math.max(area.left, edge.left - brim)))
    const b = Math.max(0, Math.floor(h - Math.min(limits.bottom, area.bottom, edge.bottom + brim)))
    const r = Math.min(w, Math.ceil(Math.min(area.right, edge.right + brim)))
    const t = Math.min(h, Math.ceil(h - Math.max(limits.top, area.top, edge.top - brim)))
    if (t <= b || r <= l) return false
    renderer.setScissor(l, b, r - l, t - b)
    renderer.setScissorTest(true)
    renderer.clearDepth()
    const [cover, side, etch] = palettes[this.mode]
    for (const m of this.meshes.values()) m.count = 0
    if (this.state.length !== cells.length) {
      this.state = []
      this.starts.clear()
    }
    const text = settings.fontSize / 100
    const middle = edge.left + edge.width / 2
    const surround = (size, z, color) => {
      this.piece(
        'box',
        color,
        middle,
        (h - edge.top - edge.height / 2 - z * sin) / cos,
        z - 1,
        edge.width + 2 * size,
        (edge.height + 2 * size) / cos,
        2,
        0,
        true,
      )
    }
    surround(brim, -19, '#372b29')
    surround(brim * 0.9, -14, '#ae7139')
    surround(brim * 0.76, -10, '#ffda88')
    surround(brim * 0.55, -5, this.mode === 'b' ? '#372949' : '#0e2036')
    if (brim > 5)
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          this.piece(
            'orb',
            '#ffda84',
            middle + x * (edge.width * 0.5 + brim * 0.32),
            (h - edge.top - edge.height * 0.5 + y * (edge.height * 0.5 + brim * 0.32) + 1) / cos,
            -2,
            brim * 0.44,
            brim * 0.44,
            brim * 0.42,
          )
        }
    const first = cells[0].getBoundingClientRect()
    const cols = Number(g.style.getPropertyValue('--columns'))
    const rows = Number(g.style.getPropertyValue('--rows'))
    const cw = first.width,
      ch = first.height
    const dx = (rect.width - cw) / Math.max(1, cols - 1),
      dy = (rect.height - ch) / Math.max(1, rows - 1)
    let animating = false
    for (const [i, node] of cells.entries()) {
      const x = first.left + (i % cols) * dx + cw / 2,
        y = (h - first.top - Math.floor(i / cols) * dy - ch / 2) / cos
      const c = node.classList,
        flag = c.contains('flagged'),
        mine = c.contains('mine'),
        wrong = c.contains('wrong')
      const marked = c.contains('suspected-safe'),
        raised = (c.contains('hidden') && !mine) || flag
      const known = c.contains('sonar-confirmed-mine'),
        cross = c.contains('survey-cross')
      const lit = node === hover || node.matches(':focus-visible')
      const paired =
        c.contains('paired-focus') ||
        (hover &&
          this.mode !== 'classic' &&
          hover.dataset.cell === node.dataset.cell &&
          hover !== node)
      if (this.motion && this.state[i] === true && !raised && !mine) this.starts.set(i, now)
      this.state[i] = raised
      let lift = raised ? 1 : 0
      if (this.starts.has(i)) {
        const u = (now - this.starts.get(i)) / 165
        if (u >= 1 || raised) this.starts.delete(i)
        else {
          lift = (1 - u) ** 3
          animating = true
        }
      }
      if (raised && node === pressed) lift *= 0.38
      const depth = 0.04 + 0.225 * lift,
        up = depth * sin
      // Top and foot of a key fit in one projected hit box, even on the last row.
      const top = ((0.5 - 0.5 * up) * ch) / cos,
        base = y - (0.5 * ch) / cos + top
      const tx = (dx) => x + dx * cw,
        ty = (dy) => base + (dy * ch) / cos
      const z = depth * ch
      const tint =
        wrong || c.contains('exploded')
          ? '#f1936b'
          : known
            ? '#ffce72'
            : flag
              ? '#ffdfa1'
              : marked
                ? '#a1e4c2'
                : lit
                  ? '#70cad6'
                  : paired
                    ? '#f4c377'
                    : cross
                      ? raised
                        ? '#50acb4'
                        : '#b4e3dd'
                      : raised
                        ? cover
                        : '#fff1d5'
      this.piece(
        'base',
        raised ? (flag ? '#8d5437' : side) : '#baa183',
        x,
        base,
        z * 0.43,
        cw,
        2 * top,
        z * 0.86,
      )
      this.piece('cap', tint, x, base, z * 0.78, cw * 0.995, 2 * top, z * 0.45)
      if (flag && !wrong) {
        this.piece(
          'orb',
          '#bc894d',
          tx(-0.092),
          ty(-0.29),
          z + 0.025 * ch,
          0.5 * cw,
          0.15 * ch,
          0.035 * ch,
        )
        this.piece(
          'rod',
          '#563826',
          tx(-0.17),
          ty(-0.018),
          z + 0.047 * ch,
          0.067 * cw,
          0.7 * ch,
          0.065 * ch,
        )
        this.piece(
          'orb',
          '#ffe08b',
          tx(-0.17),
          ty(0.29),
          z + 0.052 * ch,
          0.114 * cw,
          0.114 * ch,
          0.114 * ch,
        )
        this.piece(
          'cloth',
          known ? '#b65915' : '#d93126',
          tx(0.097),
          ty(0.102),
          z + 0.095 * ch,
          cw,
          ch,
          ch,
        )
      } else if (wrong || marked) {
        this.glyph(
          wrong ? 10 : 9,
          x,
          base,
          z + 0.049 * ch,
          Math.min(0.91, 0.77 * text) * ch,
          wrong ? '#942315' : '#086557',
        )
      } else if (mine) {
        for (let i = 0; i < 4; i++)
          this.piece(
            'rod',
            '#334057',
            x,
            ty(-0.032),
            z + 0.095 * ch,
            0.078 * cw,
            0.76 * ch,
            0.075 * ch,
            (i * Math.PI) / 4,
          )
        this.piece('orb', '#263449', x, ty(-0.045), z + 0.145 * ch, 0.53 * cw, 0.52 * ch, 0.39 * ch)
        this.piece(
          'orb',
          '#e8edf3',
          tx(-0.088),
          ty(0.028),
          z + 0.328 * ch,
          0.118 * cw,
          0.126 * ch,
          0.05 * ch,
        )
      } else if (raised) {
        const rune =
          this.mode === 'sonar' ? 12 : this.mode === 'b' ? 13 : this.mode === 'survey' ? 14 : 11
        this.glyph(rune, x, ty(-0.012), z + 0.05 * ch, 0.34 * ch, lit ? '#e4ffff' : etch)
      } else {
        const n = Number(node.dataset.number)
        if (c.contains('sonar-obscured'))
          this.glyph(8, x, base, z + 0.07 * ch, 0.76 * ch, '#5a7479')
        else if (n > 0 && n <= 8)
          this.glyph(n - 1, x, base, z + 0.07 * ch, Math.min(0.81, 0.65 * text) * ch, ink[n])
      }
    }
    for (const m of this.meshes.values()) {
      m.visible = m.count > 0
      if (!m.visible) continue
      m.instanceMatrix.needsUpdate = true
      m.instanceColor.needsUpdate = true
    }
    renderer.render(this.scene, camera)
    return animating
  }
  dispose() {
    this.attach(null)
    for (const m of this.meshes.values()) m.dispose()
    for (const model of Object.values(this.models)) model.dispose()
    this.texture.dispose()
    this.letters.dispose()
    this.plain.dispose()
    this.solid.dispose()
  }
}

export function openBoards(host, settings) {
  const tables = [],
    listeners = new AbortController()
  const canvas = document.createElement('canvas')
  canvas.className = 'free-landscape'
  canvas.setAttribute('aria-hidden', 'true')
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.autoClear = false
  const lens = projector(tilt)
  const cove = new Cove(lens)
  // Keep the surface alive across restarts, languages and changes of puzzle size.
  host.before(canvas)
  let pending = 0,
    next = 0,
    closed = false,
    hover = null,
    pressed = null
  const redraw = () => {
    if (!pending && !closed) pending = requestAnimationFrame(paint)
  }
  const paint = (now) => {
    pending = 0
    if (closed) return
    const deadline = nextFrameTime(now, settings.fps, next)
    if (deadline === null) return redraw()
    next = deadline
    try {
      const grids = host.querySelectorAll('main .board:has(.board-row)')
      if (renderer.getContext().isContextLost()) return
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      const ratio = Math.min(Math.max(devicePixelRatio || 1, 1.25), 2.25, 4608 / w, 3414 / h)
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
      if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio))
        renderer.setSize(w, h, false)
      lens.fit(w, h)
      renderer.setScissorTest(false)
      renderer.clear()
      cove.draw(w, h, host.querySelector('[data-free]')?.dataset.free)
      renderer.render(cove.scene, lens.camera)
      if (!host.classList.contains('live-table')) host.classList.add('live-table')
      if (hover && !hover.isConnected) hover = null
      if (pressed && !pressed.isConnected) pressed = null
      while (tables.length < grids.length) tables.push(new Table(redraw, lens))
      tables.forEach((table, i) => {
        table.attach(grids[i])
        if (table.paint(renderer, now, settings, hover, pressed, w, h)) redraw()
      })
    } catch (err) {
      console.warn('Unable to draw the puzzle board', err)
      dispose()
    }
  }
  const listen = (el, event, fn) => el.addEventListener(event, fn, { signal: listeners.signal })
  const reset = () => {
    host.classList.remove('live-table')
    tables.forEach((t) => t.grid?.classList.remove('has-table'))
  }
  listen(canvas, 'webglcontextlost', reset)
  listen(canvas, 'webglcontextrestored', redraw)
  listen(window, 'resize', redraw)
  const scroll = () => {
    next = 0
    redraw()
  }
  host.addEventListener('scroll', scroll, { capture: true, signal: listeners.signal })
  const cell = (e) =>
    e.target instanceof Element ? e.target.closest('.board .cell[data-cell]') : null
  listen(host, 'pointerover', (e) => {
    if (hover !== cell(e)) {
      hover = cell(e)
      redraw()
    }
  })
  listen(host, 'pointerleave', () => {
    hover = null
    redraw()
  })
  listen(host, 'pointerdown', (e) => {
    pressed = cell(e)
    redraw()
  })
  for (const event of ['pointerup', 'pointercancel', 'blur'])
    listen(window, event, () => {
      if (pressed) {
        pressed = null
        redraw()
      }
    })
  for (const event of ['focusin', 'focusout']) listen(host, event, redraw)
  // Twin replaces its two grids on a move. Reattach the existing contexts in the same paint.
  const observer = new MutationObserver((records) => {
    if (
      records.some((r) =>
        [...r.addedNodes, ...r.removedNodes].some(
          (n) => n.nodeType === 1 && (n.matches('.board,.board-row') || n.querySelector('.board')),
        ),
      )
    ) {
      next = 0
      redraw()
    }
  })
  observer.observe(host, { childList: true, subtree: true })
  const dispose = () => {
    closed = true
    listeners.abort()
    observer.disconnect()
    cancelAnimationFrame(pending)
    reset()
    tables.splice(0).forEach((t) => t.dispose())
    cove.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
  redraw()
  return {
    configure(s) {
      settings = s
      next = 0
      redraw()
    },
    dispose,
  }
}
