import { markGlyph, onChart } from './model.mjs'
import { atlasReedbank, atlasWorld } from '../../.native/app/ui/atlas-world.js'
import { atlasChart } from '../../.native/app/ui/atlas-chart.js'
import { atlasTerrain } from '../../.native/app/ui/atlas-world-terrain.js'
import { STORY_ATLAS_SCENES } from '../../.native/app/game/story-atlas.js'

const tones = {
  open: '#f8e2b1',
  closed: '#40607b',
  flag: '#eb694e',
  rock: '#273c42',
  bridge: '#df9747',
  water: '#248795',
}
const inks = [
  '',
  '#1453a3',
  '#115640',
  '#a12e2a',
  '#69438d',
  '#6b2819',
  '#0d5360',
  '#182032',
  '#293846',
]
function circle(c, x, z, r, fill) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, z, r, 0, Math.PI * 2)
  c.fill()
}

/** Rotate coordinates rather than text. A north tick stays attached to the terrain. */
export function drawChart(canvas, view, scene, north, full = false) {
  const size = full ? 1440 : 512
  if (canvas.width !== size) {
    canvas.width = size
    canvas.height = size
  }
  const ctx = canvas.getContext('2d')
  const aim = full ? { x: (view.width - 1) / 2, z: (view.height - 1) / 2 } : scene.hero.position
  const px = full ? size / (Math.max(view.width, view.height) + 0.4) : size / 17
  const yaw = north ? 0 : scene.yaw
  const mid = size * 0.5
  const xy = (x, z) => {
    let [u, v] = onChart(x - aim.x, z - aim.z, yaw)
    return [mid + u * px, mid + v * px]
  }
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  if (!full) {
    ctx.beginPath()
    ctx.arc(mid, mid, mid - 6, 0, Math.PI * 2)
    ctx.clip()
  }
  ctx.fillStyle = full ? '#0b2334' : '#122b3c'
  ctx.fillRect(0, 0, size, size)
  ctx.save()
  ctx.translate(mid, mid)
  ctx.rotate(yaw)
  ctx.scale(px, px)
  for (const t of view.tiles) {
    const x = t.x - aim.x,
      z = t.z - aim.z
    ctx.fillStyle =
      t.mark === 'triggered'
        ? '#b43422'
        : t.mark === 'mine'
          ? '#ea8b48'
          : t.mark === 'safe'
            ? '#62c6ae'
            : t.frontier
              ? '#65beda'
              : tones[t.kind]
    const r = t.kind === 'water' ? 0.507 : 0.47
    ctx.fillRect(x - r, z - r, r * 2, r * 2)
  }
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const t of view.tiles) {
    const [x, y] = xy(t.x, t.z)
    if (full && t.number) {
      ctx.fillStyle = inks[t.number]
      ctx.font = 'bold ' + Math.floor(px * (t.icon ? 0.42 : 0.62)) + 'px sans-serif'
      ctx.fillText(String(t.number), x + (t.icon ? px * 0.21 : 0), y + (t.icon ? px * 0.21 : 0))
    }
    const landmark = t.icon === 'treasure' ? '◆' : t.icon === 'exit' ? '✦' : ''
    const mark = markGlyph[t.mark] ?? (t.kind === 'flag' ? '⚑' : '')
    if (landmark) {
      ctx.fillStyle = '#ffcd57'
      ctx.strokeStyle = '#6b370e'
      ctx.lineWidth = px * 0.084
      ctx.font = 'bold ' + Math.floor(px * (full ? 0.69 : 1.12)) + 'px Arial'
      const dx = t.number || mark ? x - px * 0.16 : x,
        dy = t.number || mark ? y - px * 0.14 : y
      ctx.strokeText(landmark, dx, dy)
      ctx.fillText(landmark, dx, dy)
    }
    if (mark) {
      ctx.fillStyle = t.mark === 'note' ? '#a7f2ff' : t.mark === 'safe' ? '#9bffb2' : '#fff'
      ctx.strokeStyle = '#173051'
      ctx.lineWidth = px * 0.075
      ctx.font = 'bold ' + Math.floor(px * (landmark ? 0.46 : full ? 0.69 : 1.12)) + 'px Arial'
      const offset = landmark ? px * 0.26 : 0
      ctx.strokeText(mark, x + offset, y + offset)
      ctx.fillText(mark, x + offset, y + offset)
    }
  }
  const [hx, hy] = xy(scene.hero.position.x, scene.hero.position.z)
  if (full) {
    const [cx, cy] = xy(scene.focus.x, scene.focus.z)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 3
    ctx.setLineDash([9, 7])
    ctx.strokeRect(cx - px * 0.57, cy - px * 0.57, px * 1.14, px * 1.14)
    ctx.setLineDash([])
  }
  ctx.save()
  ctx.translate(hx, hy)
  ctx.rotate(yaw - scene.yaw)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, full ? px * 1.65 : mid * 0.73, -Math.PI * 0.67, -Math.PI * 0.33)
  ctx.fillStyle = '#fff6d745'
  ctx.fill()
  ctx.fillStyle = '#ffcf65'
  ctx.strokeStyle = '#142334'
  ctx.lineWidth = full ? 5 : 8
  const r = full ? px * 0.5 : 29
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.lineTo(r * 0.77, r * 0.8)
  ctx.lineTo(0, r * 0.5)
  ctx.lineTo(-r * 0.77, r * 0.8)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  ctx.restore()
  if (!full) {
    const [dx, dz] = onChart(0, -mid + 34, yaw)
    circle(ctx, mid + dx, mid + dz, 31, '#122436')
    ctx.font = 'bold 43px Georgia'
    ctx.fillStyle = '#fff1b4'
    ctx.fillText('N', mid + dx, mid + dz + 3)
  }
  ctx.restore()
  return (e) => {
    const rect = canvas.getBoundingClientRect(),
      x = ((e.clientX - rect.left) / rect.width) * size,
      y = ((e.clientY - rect.top) / rect.height) * size
    const col = Math.round((x - mid) / px + aim.x),
      row = Math.round((y - mid) / px + aim.z)
    return col >= 0 && col < view.width && row >= 0 && row < view.height
      ? row * view.width + col
      : null
  }
}

/** The practice map knows only the roads that lead to this chapter. No camp saves or teleporting. */
export function practiceAtlas(cleared) {
  const winch = STORY_ATLAS_SCENES.find((scene) => scene.id === 'quarry-machine').mechanisms.find(
    (mechanism) => mechanism.kind === 'winch',
  )
  return {
    language: 'zh',
    progress: {
      mapOwned: true,
      accepted: ['repair-lift'],
      completed: ['meet-guide', 'repair-lift', 'survey-road'],
      dialogue: { completed: ['lift-repaired'] },
      world: { scenes: [{ id: 'quarry-machine', collected: true, operated: [winch.index] }] },
      arrived: true,
      facts: [
        'lift-discovered',
        'spindle-secured',
        'lift-restored',
        'tower-reached',
        'west-line-restored',
        'west-shortcut',
        'chapter-one-cleared',
        'ferry-channel-cleared',
        'pressure-cove-cleared',
        'wreck-rumor',
        ...(cleared ? ['causeway-cleared'] : []),
      ],
    },
    board: { scene: { id: 'split-bank' } },
    run: null,
  }
}

export function geographicChart(container, level, cleared, switchTo) {
  const state = practiceAtlas(cleared)
  const html =
    level === 'world'
      ? atlasWorld(state)
      : level === 'woodland'
        ? atlasChart(state)
        : atlasReedbank(state)
  container.innerHTML =
    '<div class="geo">' +
    html +
    '</div><p id="description">当前关卡在芦岸河谷的分汊河岸。选择地图标记查看地点。</p>'
  const terrain = container.querySelector('.atlas-tile-layer')
  if (terrain) terrain.innerHTML = atlasTerrain({ column: 0, row: 0, divisions: 1 })
  for (const button of container.querySelectorAll('.atlas-node')) {
    const name = button.dataset.mapName
    const id = STORY_ATLAS_SCENES[Number(button.dataset.scene)]?.id
    if (id === 'split-bank') button.classList.add('here')
    button.title = name
    button.onclick = () => {
      if (level === 'world' || button.dataset.storyAction === 'map-region') {
        switchTo(id === 'reed-camp' ? 'reedbank' : 'woodland')
        return
      }
      if (id === 'split-bank') {
        switchTo('floor')
        return
      }
      container.querySelector('#description').textContent =
        name +
        '　·　' +
        (id === 'reed-camp'
          ? '区域营地'
          : id === 'old-ferry'
            ? '沿栈道前往分汊河岸'
            : id === 'driftwood-bank'
              ? '船队停靠处'
              : '已到达')
    }
  }
}
