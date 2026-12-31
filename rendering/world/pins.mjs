// Local 24-unit strokes, cached independently of the chart's rotation and scale.
const paths = {
  camp: 'M2 19 12 4 22 19Z M9 19 12 13 15 19',
  fish: 'M2 12Q10 2 17 11L22 7V17L17 13Q10 22 2 12Z M7 11h.4 M11 7l2 -3 3 5',
  shop: 'M4 10v10h16V10M2 10l3-6h14l3 6Q19 14 16 10Q12 14 8 10Q5 14 2 10ZM9 20v-5h6v5',
  missions: 'M6 5H4v16h16V5h-2M9 3h6v4H9ZM8 13l3 3 5-5',
  achievements: 'M6 4h12v4q0 7-6 7T6 8ZM6 6H2q0 6 6 6M18 6h4q0 6-6 6M12 15v5m-5 1h10',
  equipment: 'M6 10V6Q12 1 18 6v4M4 9h16v12H4ZM8 14h8v4H8Z',
  forge: 'M3 7l5-5 9 9-5 5ZM10 13l-8 8m14-7 4 4',
  inn: 'M3 4v16m18-7v7M3 16h18v-5H3m4 0V8h3v3',
  professions: 'M2 9 12 3 22 9ZM6 10v8m6-8v8m6-8v8M3 21h18',
  cottage: 'M2 12 12 3l10 9m-17-3v12h14V9m-9 12v-7h4v7',
  kitchen: 'M3 12h18q-2 9-9 9t-9-9Zm4-4q-3-3 0-5m5 5q-3-3 0-5m5 5q-3-3 0-5',
  post: 'M2 5h20v14H2ZM2 6l10 8L22 6',
  clockshop: 'M12 3a9 9 0 1 0 .1 0M12 7v6l4 2',
  fisher: 'M12 3v13a5 5 0 0 1-10 0v-3l4 3M10 5h4M17 6l4 2-4 2Z',
  loft: 'M12 2v16M9 6l-6 10h6Zm6-1 6 11h-6ZM4 20h16',
  boatshop: 'M2 14h20l-5 6H7ZM7 14V8h10v6m-5-6V3h6',
  lights: 'M5 8h14l-2 11H7ZM4 8l8-5 8 5M12 12v3M6 21h12',
  quarry: 'M3 6Q15 0 21 13L10 8ZM13 8 4 21',
  ferry: 'M2 13l10-3 10 3-4 6H6ZM6 12V6h12v6M12 10v7M4 22h16',
  tree: 'M12 2 4 12h4l-5 6h18l-5-6h4ZM12 18v4',
  tower: 'M6 4v4h4V4h4v4h4V4h3v7h-3l1 10H5l1-10H3V4Z',
  bridge: 'M3 19V6m18 13V6M2 13Q12 2 22 13M2 16h20',
  crystal: 'M12 2 20 10 12 22 4 10ZM4 10h16M12 2v20',
  fire: 'M11 2Q25 14 16 20Q10 24 5 17Q3 11 8 7L9 13Q13 8 11 2Z',
  wind: 'M12 12 9 3l-4 3ZM12 12l9-3-3-4ZM12 12l3 9 4-3ZM12 12l-9 3 3 4Z',
  bell: 'M3 17h18l-3-4Q18 5 12 5T6 13ZM10 20h4M12 3v2',
  mine: 'M2 20h20M4 20V9l8-6 8 6v11M8 20v-7a4 4 0 0 1 8 0v7',
  road: 'M12 3v19M3 6h14l4 4-4 4H3Z',
}
const landmarks = {
  eyrie: 'tower',
  kiln: 'fire',
  kite: 'crystal',
  crossing: 'bridge',
  mill: 'wind',
  oak: 'tree',
  arch: 'mine',
  bell: 'bell',
  vane: 'wind',
  crane: 'quarry',
  crystal: 'crystal',
  gear: 'clockshop',
  scope: 'tower',
  ruin: 'tower',
  pikes: 'road',
  beacon: 'lights',
  wheel: 'wind',
  hulk: 'boatshop',
  spire: 'tower',
  willow: 'tree',
  campfire: 'fire',
  viaduct: 'bridge',
  boat: 'loft',
  cart: 'quarry',
  tent: 'camp',
  obelisk: 'crystal',
}
const cache = new Map()
export function marker(p) {
  if (p.symbol) return p.symbol
  if (p.camp) return 'camp'
  if (p.sight) return landmarks[p.sight]
  if (p.id.includes('tower') || p.id.includes('bastion')) return 'tower'
  if (p.id.includes('quarry')) return 'mine'
  if (p.id.includes('bridge')) return 'bridge'
  if (p.id === 'old-ferry') return 'ferry'
  if (p.id === 'awakening') return 'tree'
  return 'road'
}

export function pin(ctx, p, x, y, r) {
  const kind = marker(p)
  if (!cache.has(kind)) cache.set(kind, new Path2D(paths[kind]))
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r / 15, r / 15)
  ctx.beginPath()
  ctx.arc(0, 0, 14, 0, Math.PI * 2)
  ctx.fillStyle =
    kind === 'fish'
      ? '#007893'
      : p.camp
        ? '#9d4022'
        : p.sight
          ? '#765026'
          : p.symbol
            ? '#254958'
            : '#514465'
  ctx.fill()
  ctx.lineWidth = 1.8
  ctx.strokeStyle = '#fff4cd'
  ctx.stroke()
  ctx.translate(-12, -12)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.lineWidth = 2.25
  ctx.strokeStyle = kind === 'fish' ? '#f4ffff' : '#fff3d6'
  ctx.stroke(cache.get(kind))
  ctx.restore()
}
