import type { FieldFrame, FieldTile } from '../types/field.js'
import type { MenuPage } from '../types/navigation.js'
import { width, height, index, layout } from '../game/wild-country.js'
import { cityLots, terrace } from '../game/towns.js'

/** Build only the visible town set. No campaign, save slot or timer is opened by the menu. */
export function titleFrame(page: MenuPage): FieldFrame {
  const region = page === 'free' ? 'reed-camp' : 'camp'
  const [cx, cz] = layout[region]
  const plots = cityLots()
  const tiles: FieldTile[] = []
  const water = new Set<number>()
  for (let z = cz - 32; z <= cz + 20; z++)
    for (let x = cx - 34; x <= cx + 34; x++) {
      const i = index(x, z),
        plot = plots.get(i)
      if (!plot && page === 'free' && (Math.abs(x - cx) > 6 || Math.abs(z - cz) > 3)) {
        water.add(i)
        continue
      }
      if (!plot && (Math.abs(x - cx) > 7 || Math.abs(z - cz) > 4)) continue
      const tint =
        plot?.surface === 'boards'
          ? '#d1aa75'
          : plot?.surface === 'grass'
            ? '#acb96b'
            : plot?.surface === 'brick'
              ? '#e2c59e'
              : (x + z) % 2
                ? '#e7be82'
                : '#ebc98c'
      tiles[i] = {
        i,
        x,
        z,
        rise: terrace(x, z),
        kind: 'open',
        number: 0,
        tint,
        ...(plot ? { plot } : {}),
      }
    }
  return {
    id: 'title',
    width,
    height,
    tiles,
    player: index(cx, cz),
    lesson: null,
    world: {
      region,
      animals: [],
      worn: [],
      targets: [],
      points: [],
      visible: new Uint8Array(width * height).fill(1),
      discovery: 'title',
      chartRevision: 0,
      water,
      interior: null,
      changed: [],
      sights: new Map(),
    },
  }
}

/** The menu ornament is independent of the camera and remains crisp on high-DPI screens. */
export function drawCompass(canvas: HTMLCanvasElement): void {
  canvas.width = 780
  canvas.height = 116
  const c = canvas.getContext('2d')
  if (!c) return
  c.translate(390, 58)
  c.fillStyle = c.strokeStyle = '#f6d18c'
  c.lineWidth = 2
  for (const s of [-1, 1]) {
    c.beginPath()
    c.moveTo(70 * s, 0)
    c.lineTo(353 * s, 0)
    c.stroke()
    c.beginPath()
    c.moveTo(355 * s, 0)
    c.lineTo(364 * s, 6)
    c.lineTo(379 * s, 0)
    c.lineTo(364 * s, -6)
    c.fill()
  }
  c.beginPath()
  c.arc(0, 0, 35, 0, Math.PI * 2)
  c.stroke()
  for (let i = 0; i < 8; i++) {
    c.beginPath()
    c.moveTo(0, -(i % 2 ? 30 : 56))
    c.lineTo(i % 2 ? 5 : 11, -10)
    c.lineTo(0, 0)
    c.closePath()
    c.fill()
    c.rotate(Math.PI / 4)
  }
}
