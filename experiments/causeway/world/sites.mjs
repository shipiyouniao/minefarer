import { index, width } from '../../../rendering/world/terrain.mjs'

// Each encounter occupies a real patch of the landscape. The player can enter
// from either side and leave at any point without resetting a partial solution.
export function sites() {
  return [
    {
      id: 'ferry',
      name: '断索渡口',
      start: index(65, 43),
      center: index(64, 37),
      reward: index(66, 39),
      description:
        '吊桥两头的绳子都松了。先探出通往绞盘的安全落脚点，再点绞盘收紧绳子。沿东边的木桥可以绕到对岸。两头都拉紧后，吊桥就能走了。',
      stations: [index(64, 35), index(64, 39)],
      deck: [index(64, 36), index(64, 37), index(64, 38)],
      active: new Set(),
    },
    {
      id: 'lights',
      name: '林间夜灯',
      start: index(124, 153),
      center: index(124, 153),
      reward: index(124, 154),
      description:
        '点一盏灯，它和左右相邻的两盏灯会一起明灭。五盏灯围成一圈，全部点亮就能拿到宝箱。',
      stations: [
        [124, 150],
        [127, 152],
        [126, 155],
        [122, 155],
        [121, 152],
      ].map(([x, z]) => index(x, z)),
      active: new Set([0, 3, 4]),
    },
    {
      id: 'quarry',
      name: '矿工的记号',
      start: index(172, 151),
      center: index(172, 148),
      reward: index(176, 148),
      description:
        '铜钉标出的矿床里有五颗雷。根据周围的数字找出它们，右击插旗。插错了就再右击两次。五面旗都插对了，东侧的宝箱就归你。',
      stations: [],
      active: new Set(),
      claims: new Set(),
    },
  ]
}
export function prepareSite(site, put, block) {
  const cx = site.center % width,
    cz = Math.floor(site.center / width)
  const area = (x, z, r, s, fn) => {
    for (let j = -s; j <= s; j++) for (let i = -r; i <= r; i++) fn(x + i, z + j, i, j)
  }
  if (site.id === 'ferry') {
    const banks = ['ooooooooooo', 'o..*..*..oo', 'o.*......*o', 'o...*..*..o', 'oo...o...oo']
    for (const sign of [-1, 1])
      for (let j = 0; j < banks.length; j++)
        for (let x = -5; x <= 5; x++) {
          const z = 37 + sign * (6 - j)
          const ch = banks[j][x + 5]
          put(64 + x, z, ch)
        }
    area(64, 37, 5, 1, (x, z) => block(x, z))
    // The winches are solid. The last tile in front of each must be surveyed.
    for (const sign of [-1, 1]) {
      put(64, 37 + sign * 4, '.')
      put(66, 37 + sign * 2, 'o')
      put(67, 37 + sign * 2, 'o')
      put(64, 37 + sign * 3, '.')
      put(64, 37 + sign * 2, 'o')
    }
  }
  if (site.id === 'lights') {
    area(cx, cz, 5, 4, (x, z, i, j) => {
      if (Math.abs(i) + Math.abs(j) <= 6) put(x, z, 'o')
    })
  }
  if (site.id === 'quarry') {
    const seam = ['o......', '..*..*.', '.*.....', '....*..', '..*....']
    area(cx, cz, 4, 3, (x, z, i, j) => {
      if (Math.abs(i) === 4 || Math.abs(j) === 3) {
        put(x, z, 'o')
        return
      }
      site.claims.add(index(x, z))
      put(x, z, seam[j + 2][i + 3])
    })
  }
}

export function siteLabel(site) {
  if (site.done) return '已完成'
  if (site.id === 'ferry') return '拉起吊桥　' + site.active.size + ' / 2'
  if (site.id === 'lights') return '点亮夜灯　' + site.active.size + ' / 5'
  return '标出魔结　' + site.active.size + ' / 5'
}
export function updateSite(world, site, station) {
  if (site.done) return []
  const changed = []
  if (site.id === 'quarry') {
    site.active = new Set([...site.claims].filter((i) => world.tiles[i].kind === 'flag'))
    site.done = site.active.size === 5 && [...site.active].every((i) => world.game.cells[i].mine)
  } else {
    const at = site.stations.indexOf(station)
    if (at < 0) return []
    if (site.id === 'lights') {
      for (const j of [at, (at + 1) % 5, (at + 4) % 5]) {
        if (!site.active.delete(j)) site.active.add(j)
      }
    } else site.active.add(at)
    site.done = site.active.size === site.stations.length
    for (const [n, i] of site.stations.entries()) {
      const t = world.tiles[i]
      t.lit = site.active.has(n)
      changed.push(t)
    }
  }
  if (site.done) {
    if (site.id === 'ferry')
      for (const i of site.stations) {
        // Retract the winches into the two abutments so the deck is walkable end to end.
        const t = world.tiles[i]
        delete t.station
        t.bridge = { vertical: true }
        t.kind = 'bridge'
      }
    for (const i of site.deck ?? []) {
      const t = world.addTile(i)
      t.kind = 'bridge'
      t.bridge = { vertical: true }
      world.water.delete(i)
      changed.push(t)
    }
    world.chests.add(site.reward)
    const prize = world.tiles[site.reward]
    world.updateChest(prize)
    changed.push(prize)
  }
  return changed
}
