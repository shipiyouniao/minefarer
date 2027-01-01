import { width, height, index, hash, valley, ladders, stairs, chasm } from './terrain.mjs'
import { clamp } from '../geometry.mjs'

import { landmarkX, landmarkZ } from '../landmarks.mjs'
import { pin } from './pins.mjs'
function gem(ctx, x, y, r, main, angle) {
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  if (main) {
    for (const [a, b] of [
      [0, -1.25],
      [0.88, 0],
      [0, 1.25],
      [-0.88, 0],
    ])
      ctx.lineTo(a * r, b * r)
    ctx.closePath()
  } else ctx.arc(0, 0, 0.87 * r, 0, 2 * Math.PI)
  ctx.fillStyle = main ? '#ffbd37' : '#35f0e2'
  ctx.strokeStyle = '#18283d'
  ctx.lineWidth = r * 0.32
  ctx.stroke()
  ctx.fill()
  if (angle != null) {
    ctx.rotate(angle)
    ctx.beginPath()
    ctx.moveTo(r * 1.2, -0.52 * r)
    ctx.lineTo(r * 1.92, 0)
    ctx.lineTo(r * 1.2, 0.52 * r)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
  }
  ctx.restore()
}

/** Use bearing from the focus, even for targets behind the perspective camera. */
export function questMarkers(scene) {
  const { w, h, yaw, view, ctx } = scene
  const r = clamp(h * 0.013, 9, 17)
  const occupied = []
  const shown = new Set()
  for (const target of view.world.targets) {
    if (shown.has(target.i)) continue
    shown.add(target.i)
    const shared = view.world.targets.some((t) => t.i === target.i && t.main !== target.main)
    const t = view.tiles[target.i]
    if (!t || target.i === view.lesson) continue
    const local = scene.screen(
      landmarkX(t),
      (t.rise ?? 0) + (t.icon === 'waypost' ? 0.78 : t.icon ? 1.8 : 0.55),
      landmarkZ(t),
    )
    const dx = landmarkX(t) - scene.focus.x,
      dz = landmarkZ(t) - scene.focus.z
    const x = dx * Math.cos(yaw) - dz * Math.sin(yaw)
    const y = dx * Math.sin(yaw) + dz * Math.cos(yaw)
    const clipped =
      !local.visible || local.x < 28 || local.x > w - 28 || local.y < 55 || local.y > h - 82
    const k = Math.min(
      (w / 2 - 30) / Math.max(0.01, Math.abs(x)),
      (h / 2 - 92) / Math.max(0.01, Math.abs(y)),
    )
    let a = clipped ? w / 2 + x * k : local.x
    let b = clipped ? h / 2 + y * k : local.y - 12
    const hit = scene.labelHits.find((h) => h.index === target.i)
    if (!clipped && hit) b = Math.min(b, hit.y - hit.h - r - 6)
    if (a > w - 80 && b > h - 380) a = w - 86
    if (a > w - Math.max(155, w * 0.21) && b < 175) b = 183
    if (occupied.some((o) => Math.hypot(o.a - a, o.b - b) < r * 2.7))
      a += a > w / 2 ? -r * 2.6 : r * 2.6
    occupied.push({ a, b })
    gem(ctx, a, b, r, shared || target.main, clipped ? Math.atan2(y, x) : null)
    if (shared) gem(ctx, a, b, r * 0.43, false, null)
    if (!clipped) scene.labelHits.push({ index: t.i, x: a, y: b, w: r * 1.1, h: r * 1.3 })
  }
}

const factor = 5
function paper(view) {
  const canvas = document.createElement('canvas')
  canvas.width = width * factor
  canvas.height = height * factor
  const ctx = canvas.getContext('2d')
  const { world, tiles } = view
  ctx.scale(factor, factor)
  ctx.fillStyle = '#b9d1df'
  ctx.fillRect(0, 0, width, height)
  for (let i = 0; i < world.visible.length; i++) {
    const x = i % width,
      z = Math.floor(i / width)
    if (!world.visible[i]) {
      if (hash(x, z, 1) < 0.011) {
        ctx.fillStyle = '#eff8fa21'
        ctx.beginPath()
        ctx.ellipse(x, z, hash(x, z) * 8 + 3, hash(x, z) * 4 + 1.5, -0.28, 0, 2 * Math.PI)
        ctx.fill()
      }
      continue
    }
    const west = valley(x, z)
    ctx.fillStyle = tiles[i]?.bridge
      ? '#ac7749'
      : world.water.has(i)
        ? '#74b3be'
        : tiles[i]
          ? west
            ? '#f3d99d'
            : '#d6d8ab'
          : west
            ? '#ccb97e'
            : '#95ae83'
    if (tiles[i]?.rise) ctx.fillStyle = tiles[i].rise > 1 ? '#b58061' : '#cfb68f'
    if (chasm.has(i)) ctx.fillStyle = '#4b495a'
    if (stairs.has(i)) ctx.fillStyle = '#f5db9f'
    if (ladders.has(i)) ctx.fillStyle = '#914e38'
    if (tiles[i]?.bridge) ctx.fillStyle = '#ac7749'
    if (tiles[i]?.plot?.shop)
      ctx.fillStyle = tiles[i].plot.shop.shell.has(i) ? '#804331' : '#d77943'
    else if (tiles[i]?.plot?.surface === 'boards') ctx.fillStyle = '#cf9c68'
    else if (tiles[i]?.plot?.surface === 'cobbles') ctx.fillStyle = '#ded6c4'
    ctx.fillRect(x, z, 1.02, 1.02)
    if (!tiles[i] && !world.water.has(i) && hash(x, z) < 0.1) {
      ctx.fillStyle = west ? '#af855d77' : '#34766966'
      ctx.beginPath()
      ctx.moveTo(x, z - 0.5)
      ctx.lineTo(x - 0.5, z + 0.56)
      ctx.lineTo(x + 0.5, z + 0.56)
      ctx.fill()
    }
  }
  return canvas
}

/** Draw the overview and round minimap from the same fog-safe, unrotated base layer. */
export function survey(scene, canvas, mini, north) {
  const { view, focus, hero } = scene
  const w = canvas.width,
    h = canvas.height
  if (!scene.paper || scene.chartRevision !== view.world.chartRevision) {
    scene.paper = paper(view)
    scene.chartRevision = view.world.chartRevision
    scene.miniPaint = null
  }
  // Idle residents and wildlife move their own labels without moving the map.
  // A new world snapshot also invalidates markers, even when the terrain did not change.
  if (mini) {
    const prev = scene.miniPaint
    const yaw = north ? 0 : scene.yaw
    if (
      prev &&
      prev.view === view &&
      prev.canvas === canvas &&
      prev.w === w &&
      prev.h === h &&
      prev.yaw === yaw &&
      prev.fx === focus.x &&
      prev.fz === focus.z &&
      prev.x === hero.position.x &&
      prev.z === hero.position.z
    )
      return
    scene.miniPaint = {
      view,
      canvas,
      w,
      h,
      yaw,
      fx: focus.x,
      fz: focus.z,
      x: hero.position.x,
      z: hero.position.z,
    }
  }
  const ctx = canvas.getContext('2d')
  const k = mini ? w / 30 : w / width
  const a = mini && !north ? scene.yaw : 0
  const pos = (x, z) => {
    const u = (x - focus.x) * k,
      v = (z - focus.z) * k
    return mini
      ? [w / 2 + u * Math.cos(a) - v * Math.sin(a), h / 2 + u * Math.sin(a) + v * Math.cos(a)]
      : [(x + 0.5) * k, (z + 0.5) * k]
  }
  ctx.save()
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#bed1de'
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  if (mini) {
    ctx.translate(w / 2, h / 2)
    ctx.rotate(a)
    ctx.translate(-(focus.x + 0.5) * k, -(focus.z + 0.5) * k)
  }
  ctx.drawImage(scene.paper, 0, 0, width * k, height * k)
  ctx.restore()
  const r = mini ? w / 40 : Math.max(6, w / 126)
  for (const p of view.world.points) {
    const [x, y] = pos(p.x, p.z)
    if (mini && Math.hypot(x - w / 2, y - h / 2) > w * 0.51) continue
    const size = p.symbol === 'fish' || p.camp ? 1.95 : p.symbol ? 1.52 : 1.25
    pin(ctx, p, x, y, r * size)
  }
  for (const t of view.world.targets) {
    let [x, y] = pos(t.i % width, Math.floor(t.i / width))
    const d = Math.hypot(x - w / 2, y - h / 2)
    let angle
    if (mini && d > w * 0.425) {
      angle = Math.atan2(y - h / 2, x - w / 2)
      x = w / 2 + w * 0.423 * Math.cos(angle)
      y = h / 2 + h * 0.423 * Math.sin(angle)
    }
    // Separate a shared main/side bearing along the rim so neither arrow is clipped.
    if (view.world.targets.some((other) => other.i === t.i && other.main !== t.main)) {
      const offset = (t.main ? -1 : 1) * r * 1.55
      if (angle === undefined) x += offset
      else {
        x -= Math.sin(angle) * offset
        y += Math.cos(angle) * offset
      }
    }
    gem(ctx, x, y, r * 1.31, t.main, angle)
  }
  const [x, y] = pos(hero.position.x, hero.position.z)
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = '#2558c5'
  ctx.fill()
  ctx.strokeStyle = '#fff8ec'
  ctx.lineWidth = r * 0.37
  ctx.stroke()
  if (mini) {
    ctx.textAlign = 'center'
    ctx.font = 'bold ' + w * 0.066 + 'px system-ui'
    ctx.fillStyle = '#16273c'
    ctx.fillText('N', w * (0.5 + 0.414 * Math.sin(a)), w * (0.524 - 0.414 * Math.cos(a)))
  } else {
    const span = 2 * scene.distance() * Math.tan((scene.camera.fov * Math.PI) / 360)
    const ww = span * scene.camera.aspect * k,
      hh = (span * k) / Math.sin(((scene.top ? 90 : scene.pitch) * Math.PI) / 180)
    const [x, z] = pos(focus.x, focus.z)
    ctx.fillStyle = '#ffe39038'
    ctx.fillRect(x - ww / 2, z - hh / 2, ww, hh)
    ctx.strokeStyle = '#183552'
    ctx.lineWidth = Math.max(3, w / 310)
    ctx.strokeRect(x - ww / 2, z - hh / 2, ww, hh)
    ctx.restore()
    return { x: focus.x, z: focus.z, w: ww / k, h: hh / k }
  }
  ctx.restore()
}
