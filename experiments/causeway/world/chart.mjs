import { width, height, index, hash, valley } from '../../../rendering/world/terrain.mjs'
import { onChart, clamp } from '../model.mjs'
const scale = 5
const fullWidth = width * scale,
  fullHeight = height * scale

// A stable rectangle at the focus plane. The renderer still uses the full perspective frustum.
export function frameOnChart(view) {
  const span = 2 * view.distance() * Math.tan((view.camera.fov * Math.PI) / 360)
  return {
    w: span * view.camera.aspect,
    h: span / Math.sin(((view.top ? 90 : view.pitch) * Math.PI) / 180),
  }
}

export function chartPoint(x, y, labels, land) {
  const hit = labels.findLast((l) => Math.abs(l.cx - x) <= l.w / 2 && Math.abs(l.cy - y) <= l.h / 2)
  if (hit) return position(land, hit.p)
  return { x: clamp(x / scale, 0, width - 1), z: clamp(y / scale, 0, height - 1) }
}
function position(land, p) {
  if (!p.site) return land.tiles[p.anchor]
  return { x: p.site.center % width, z: Math.floor(p.site.center / width) }
}

/** Static cartography uses the layout, never the visibility or mine bits of a board. */
function landscape(land) {
  const paper = document.createElement('canvas')
  paper.width = fullWidth
  paper.height = fullHeight
  const ctx = paper.getContext('2d')
  for (let z = 0; z < height; z++)
    for (let x = 0; x < width; x++) {
      const west = valley(x, z),
        i = index(x, z),
        tile = land.tiles[i]
      const wet = land.water.has(i) || tile?.bridge
      ctx.fillStyle = wet
        ? '#71b6bb'
        : tile
          ? west
            ? '#e7d5a7'
            : '#c9cc9b'
          : west
            ? '#c3ac78'
            : '#8b9f76'
      ctx.fillRect(x * scale, z * scale, scale, scale)
      ctx.fillStyle = 'rgba(108,74,50,' + hash(x, z) * 0.075 + ')'
      ctx.fillRect(x * scale, z * scale, scale, scale)
      if (!wet && !tile && hash(x, z, 3) < 0.065 && Math.sin(x * 0.24) + Math.cos(z * 0.35) > 0.3) {
        ctx.fillStyle = west ? '#bd955779' : '#5b795a6b'
        ctx.beginPath()
        ctx.moveTo(x * scale, z * scale - 8)
        ctx.lineTo(x * scale + 5, z * scale + 5)
        ctx.lineTo(x * scale - 5, z * scale + 5)
        ctx.fill()
      }
    }
  for (const t of land.tiles) {
    if (!t?.bridge) continue
    ctx.fillStyle = '#976237'
    ctx.fillRect(t.x * scale, t.z * scale, scale, scale)
  }
  for (const p of land.places.values()) {
    const { x, z } = land.tiles[p.anchor]
    ctx.beginPath()
    ctx.arc(x * scale, z * scale, p.id.endsWith('camp') ? 10 : 6, 0, Math.PI * 2)
    ctx.fillStyle = p.id.endsWith('camp') ? '#de7034' : '#72452a'
    ctx.fill()
    ctx.strokeStyle = '#ffebba'
    ctx.lineWidth = 2.5
    ctx.stroke()
  }
  return paper
}

export function maps(land, view, settings) {
  const source = landscape(land),
    mini = document.getElementById('mini')
  mini.width = mini.height = 360
  const miniCtx = mini.getContext('2d')
  const pos = (p) => position(land, p)
  const corridor = () => [view.motion?.to, ...view.route].filter((i) => i != null)
  function overlay(ctx, unit, miniMap = false) {
    const { x, z } = view.hero.position
    const path = corridor()
    for (const site of land.sites) {
      const a = position(land, { site })
      ctx.save()
      ctx.translate(a.x * scale, a.z * scale)
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = site.done ? '#217c67' : '#803c87'
      ctx.fillRect(-5 * unit, -5 * unit, 10 * unit, 10 * unit)
      ctx.lineWidth = 1.5 * unit
      ctx.strokeStyle = '#fff4d7'
      ctx.strokeRect(-5 * unit, -5 * unit, 10 * unit, 10 * unit)
      ctx.restore()
      for (const i of site.deck ?? [])
        if (land.tiles[i]) {
          const t = land.tiles[i]
          ctx.fillStyle = '#976237'
          ctx.fillRect(t.x * scale, t.z * scale, scale, scale)
        }
    }
    if (path.length) {
      ctx.beginPath()
      ctx.moveTo(x * scale, z * scale)
      for (const i of path) ctx.lineTo(land.tiles[i].x * scale, land.tiles[i].z * scale)
      ctx.strokeStyle = '#b74b30'
      ctx.lineWidth = unit * 3
      ctx.stroke()
    }
    if (miniMap && Math.hypot(x - view.focus.x, z - view.focus.z) * scale > 154) return
    ctx.beginPath()
    ctx.arc(x * scale, z * scale, 6 * unit, 0, Math.PI * 2)
    ctx.fillStyle = '#224bbb'
    ctx.fill()
    ctx.strokeStyle = '#fff6ce'
    ctx.lineWidth = 2.3 * unit
    ctx.stroke()
  }
  function redrawMini() {
    const c = miniCtx,
      yaw = settings.north ? 0 : view.yaw
    c.save()
    c.clearRect(0, 0, 360, 360)
    c.translate(180, 180)
    c.beginPath()
    c.arc(0, 0, 178, 0, Math.PI * 2)
    c.clip()
    c.fillStyle = '#84bcbc'
    c.fill()
    c.rotate(yaw)
    c.translate(-view.focus.x * scale, -view.focus.z * scale)
    c.drawImage(source, 0, 0)
    overlay(c, 1.8, true)
    c.restore()
    const [hx, hz] = onChart(
      view.hero.position.x - view.focus.x,
      view.hero.position.z - view.focus.z,
      yaw,
    )
    if (Math.hypot(hx, hz) * scale > 154) {
      c.save()
      c.translate(180, 180)
      c.rotate(Math.atan2(hz, hx))
      c.beginPath()
      c.moveTo(170, 0)
      c.lineTo(137, -16)
      c.lineTo(144, 0)
      c.lineTo(137, 16)
      c.closePath()
      c.fillStyle = '#224bbb'
      c.fill()
      c.strokeStyle = '#fff6ce'
      c.lineWidth = 3
      c.stroke()
      c.restore()
    }
    const [x, y] = onChart(0, -118, yaw)
    c.beginPath()
    c.arc(x + 180, y + 180, 23, 0, Math.PI * 2)
    c.fillStyle = '#122e42'
    c.fill()
    c.fillStyle = '#ffdf91'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 31px Georgia'
    c.fillText('N', 180 + x, 181 + y)
  }
  function show(panel, close, walk, stop) {
    panel(
      '世界地图',
      `<div id="paper"><canvas id="atlas" width="${fullWidth}" height="${fullHeight}" aria-label="点击定位镜头，拖动视野框预览"></canvas><div id="viewportFrame" aria-hidden="true"></div></div><div class="row" id="travel"><select id="place" aria-label="选择地点"></select><button id="look">查看</button><button class="primary" id="go">走过去</button></div>`,
      'map',
    )
    const canvas = document.getElementById('atlas'),
      ctx = canvas.getContext('2d')
    const select = document.getElementById('place')
    const places = [
      ...land.sites.map((s) => ({ id: s.id, name: s.name, anchor: s.start, site: s })),
      ...land.places.values(),
    ]
    const nearest = (x, z) =>
      places.reduce((a, b) =>
        Math.hypot(pos(a).x - x, pos(a).z - z) < Math.hypot(pos(b).x - x, pos(b).z - z) ? a : b,
      )
    for (const p of places)
      select.add(new Option(p.site ? (p.site.done ? '✓ ' : '◆ ') + p.name : p.name, p.id))
    select.value = nearest(view.focus.x, view.focus.z).id
    const current = () => places.find((p) => p.id === select.value)
    const labels = []
    const frame = document.getElementById('viewportFrame'),
      sheet = canvas.closest('dialog')
    const coordinates = (e) => {
      const r = canvas.getBoundingClientRect()
      return {
        x: ((e.clientX - r.left) / r.width) * width,
        z: ((e.clientY - r.top) / r.height) * height,
      }
    }
    function positionFrame() {
      const { w, h } = frameOnChart(view)
      const { clientWidth: pw, clientHeight: ph } = canvas
      const fw = Math.min(pw, Math.max(16, (w * pw) / width))
      const fh = Math.min(ph, Math.max(14, (h * ph) / height))
      Object.assign(frame.style, {
        width: fw + 'px',
        height: fh + 'px',
        left: canvas.offsetLeft + clamp((view.focus.x * pw) / width - fw / 2, 0, pw - fw) + 'px',
        top: canvas.offsetTop + clamp((view.focus.z * ph) / height - fh / 2, 0, ph - fh) + 'px',
      })
    }
    function render() {
      labels.length = 0
      ctx.drawImage(source, 0, 0)
      overlay(ctx, 1.9)
      const compact = canvas.clientWidth < 540
      for (const p of places) {
        const { x, z } = pos(p)
        const name = p.name.split(' · ').at(-1)
        if (compact && current() !== p && !p.id.endsWith('camp')) continue
        const font = compact ? 34 : 19
        ctx.font = 'bold ' + font + 'px "Microsoft YaHei",sans-serif'
        const w = ctx.measureText(name).width + 16
        const cx = clamp(x * scale, w / 2 + 1, fullWidth - w / 2 - 1)
        const cy = z * scale + (p.site ? 1 : -1) * (compact ? 42 : p.site ? 48 : 26)
        labels.push({ p, cx, cy, w, h: font * 1.52 })
        ctx.fillStyle = p === current() ? '#272d49' : p.site ? '#f5ddfa' : '#fff5dbe8'
        ctx.beginPath()
        ctx.roundRect(cx - w / 2, cy - font * 0.76, w, font * 1.52, 7)
        ctx.fill()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = p === current() ? '#ffda84' : '#493828'
        ctx.fillText(name, cx, cy)
      }
      const a = pos(current())
      ctx.beginPath()
      ctx.arc(a.x * scale, a.z * scale, 15, 0, Math.PI * 2)
      ctx.strokeStyle = '#b64829'
      ctx.lineWidth = 4
      ctx.stroke()
    }
    let grab = null
    const overFrame = (e) => {
      const r = frame.getBoundingClientRect()
      return (
        e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
      )
    }
    function center(p) {
      view.mapPreview = true
      view.focusOn({ x: clamp(p.x, 0, width - 1), z: clamp(p.z, 0, height - 1) })
      positionFrame()
    }
    function release() {
      grab = null
      sheet.classList.remove('panning')
      canvas.style.cursor = ''
    }
    function track(e) {
      const p = coordinates(e)
      center({ x: p.x + grab.dx, z: p.z + grab.dz })
    }
    canvas.onpointerdown = (e) => {
      if (e.button !== 0 || grab) return
      e.preventDefault()
      canvas.setPointerCapture(e.pointerId)
      const p = coordinates(e),
        inside = overFrame(e)
      grab = {
        id: e.pointerId,
        dx: inside ? view.focus.x - p.x : 0,
        dz: inside ? view.focus.z - p.z : 0,
        x: e.clientX,
        y: e.clientY,
      }
      if (!inside) track(e)
    }
    canvas.onpointermove = (e) => {
      if (!grab) {
        canvas.style.cursor = overFrame(e) ? 'grab' : 'crosshair'
        return
      }
      if (e.pointerId !== grab.id) return
      if (!grab.moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 3) return
      grab.moved = true
      sheet.classList.add('panning')
      canvas.style.cursor = 'grabbing'
      track(e)
    }
    canvas.onpointerup = (e) => {
      if (e.pointerId !== grab?.id) return
      if (grab.moved) track(e)
      else {
        const p = coordinates(e)
        const pin = places.find((q) => Math.hypot(pos(q).x - p.x, pos(q).z - p.z) < 2)
        center(pin ? pos(pin) : chartPoint(p.x * scale, p.z * scale, labels, land))
      }
      release()
      select.value = nearest(view.focus.x, view.focus.z).id
      render()
    }
    canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      if (e.pointerId === grab?.id) release()
    }
    const observer = new ResizeObserver(() => {
      positionFrame()
      render()
    })
    observer.observe(canvas)
    sheet.addEventListener(
      'close',
      () => {
        release()
        observer.disconnect()
        view.mapPreview = false
      },
      { once: true },
    )
    positionFrame()
    select.onchange = render
    document.getElementById('look').onclick = () => {
      center(pos(current()))
      render()
    }
    document.getElementById('go').onclick = () => {
      close()
      stop()
      view.lookAtPlayer()
      walk(current().anchor, false, true)
    }
    render()
  }
  return { show, redrawMini }
}
