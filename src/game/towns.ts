import { stairHeight } from './escarpments.js'
import type { CityPlot, Counter, Premises, Trade } from '../types/town.js'
import type { RegionalCampId } from '../types/regional-camp.js'
import { cottageX, cottageZ } from './house.js'
import { index, width, layout } from './wild-country.js'

/** Every building has a real doorway, a public counter, furniture and a shopkeeper. */
function building(
  city: RegionalCampId,
  trade: Trade,
  x: number,
  z: number,
  facing: Premises['facing'],
  halfWidth = 2,
  halfDepth = 2,
): Premises {
  const hall = trade === 'missions',
    market = trade === 'shop',
    temple = trade === 'professions'
  const cottage = trade === 'cottage'
  // A builder's coordinates run along the facade and toward the street.
  const front = { north: -width, east: 1, south: width, west: -1 }[facing]
  const lateral = { north: -1, east: -width, south: 1, west: width }[facing]
  /** Rotate the door, furniture and arrival positions by the same quarter turn. */
  const at = (a: number, b: number): number => index(x, z) + a * lateral + b * front
  const inside = new Set<number>(),
    shell = new Set<number>()
  for (let a = -halfWidth; a <= halfWidth; a++)
    for (let b = -halfDepth; b <= halfDepth; b++) {
      const i = at(a, b)
      if ((Math.abs(a) === halfWidth || Math.abs(b) === halfDepth) && !(a === 0 && b === halfDepth))
        shell.add(i)
      else inside.add(i)
    }
  const counters: Counter[] = []
  /** A counter has its own service square on the public side of the desk. */
  const counter = (
    dx: number,
    role: Trade,
    category: Counter['category'] = 'all',
    span = 1,
    dz = 1 - halfDepth,
  ): void => {
    const merchant = at(dx, dz)
    counters.push({ trade: role, category, merchant, service: merchant + front, span })
  }
  if (trade === 'loft') {
    counter(-1, 'loft', 'all', 0)
    counter(1, 'carpenter', 'all', 0)
  } else if (hall) {
    counter(-4, 'missions', 'all', 1, 0)
    counter(3, 'equipment')
  } else if (market) {
    counter(-3, 'shop', 'equipment', 0)
    counter(-1, 'shop', 'relics', 0)
    counter(1, 'shop', 'professions', 0)
    counter(3, 'shop', 'camp', 0)
  } else if (!cottage) counter(0, trade)
  const furniture = new Map<
    number,
    'table' | 'rack' | 'altar' | 'bed' | 'anvil' | 'goods' | 'statue' | 'banister'
  >()
  if (hall) {
    // Rails enforce the same change of floor the steps show in the cutaway.
    for (const side of [-1, 1]) {
      for (let j = 2; j < halfWidth; j++) furniture.set(at(side * j, -1), 'banister')
      for (let j = 0; j < 3; j++) furniture.set(at(side * 2, j), 'banister')
      furniture.set(at(side * 5, 3), 'rack')
      furniture.set(at(side * 4, 3), 'table')
    }
    furniture.set(at(-4, -4), 'rack')
    furniture.set(at(-3, -4), 'table')
    furniture.set(at(4, 1), 'table')
    furniture.set(at(5, 1), 'rack')
  } else if (market || temple) {
    for (const k of [-1, 1]) {
      furniture.set(at(k * (halfWidth - 1), 1), market ? 'goods' : 'statue')
      furniture.set(at(k * (halfWidth - 1), 2), market ? 'goods' : 'altar')
    }
  } else
    furniture.set(
      at(-1, 1),
      trade === 'inn'
        ? 'bed'
        : trade === 'forge'
          ? 'anvil'
          : trade === 'equipment'
            ? 'rack'
            : 'statue',
    )
  if (
    trade === 'kitchen' ||
    trade === 'post' ||
    trade === 'clockshop' ||
    trade === 'loft' ||
    trade === 'fisher' ||
    trade === 'boatshop'
  ) {
    furniture.set(
      at(-1, 1),
      trade === 'kitchen'
        ? 'goods'
        : trade === 'loft'
          ? 'bed'
          : trade === 'boatshop'
            ? 'rack'
            : 'table',
    )
    furniture.set(at(-1, 0), trade === 'kitchen' ? 'table' : trade === 'post' ? 'goods' : 'bed')
  }
  if (trade === 'loft') furniture.delete(at(-1, 0))
  if (cottage) furniture.clear()
  const reward =
    trade === 'kitchen' || trade === 'clockshop' || trade === 'fisher' || trade === 'boatshop'
  return {
    ...(reward ? { chest: at(1, 1) } : {}),
    city,
    trade,
    x,
    z,
    halfWidth,
    halfDepth,
    door: at(0, halfDepth),
    facing,
    front,
    lateral,
    ...(hall ? { landing: at(0, -2) } : {}),
    inside,
    shell,
    counters,
    furniture,
  }
}

/** Resolve both the keeper and the sides of their counter without treating furniture as a keeper. */
export function counterAt(shop: Premises, i: number): Counter | undefined {
  return shop.counters.find(
    (c) => i === c.merchant || (c.span > 0 && Math.abs(c.merchant - i) === Math.abs(shop.lateral)),
  )
}

export const buildings: readonly Premises[] = [
  // Lanternrest: the guild and shrine overlook the tree avenue from the north terrace.
  building('camp', 'missions', 133, 134, 'south', 6, 5),
  building('camp', 'clockshop', 144, 128, 'south'),
  building('camp', 'professions', 154, 132, 'south', 4, 4),
  building('camp', 'achievements', 165, 134, 'west', 3, 3),
  building('camp', 'kitchen', 133, 148, 'east', 3, 2),
  building('camp', 'shop', 155, 149, 'west', 5, 3),
  building('camp', 'post', 165, 147, 'west'),
  building('camp', 'inn', 156, 161, 'north', 4, 3),
  building('camp', 'forge', 134, 162, 'north', 3, 3),
  building('camp', 'equipment', 144, 164, 'north', 2, 2),
  // Reedbank: customs and the market share the quay. The houses face a terraced green.
  building('reed-camp', 'cottage', cottageX, cottageZ, 'south', 3, 3),
  building('reed-camp', 'missions', 90, 32, 'south', 6, 5),
  building('reed-camp', 'shop', 74, 34, 'south', 4, 3),
  building('reed-camp', 'achievements', 62, 50, 'east', 3, 3),
  building('reed-camp', 'fisher', 61, 62, 'north'),
  building('reed-camp', 'forge', 73, 54, 'east', 3, 2),
  building('reed-camp', 'equipment', 68, 63, 'north'),
  building('reed-camp', 'loft', 79, 65, 'north', 3, 2),
  building('reed-camp', 'boatshop', 89, 57, 'north', 5, 3),
  building('reed-camp', 'inn', 104, 44, 'west', 4, 3),
  building('reed-camp', 'professions', 104, 57, 'west', 4, 4),
]

/** Each rise has a level top and a broad approach from the lower square. */
export function terrace(x: number, z: number): number {
  const north = Math.min(5, 144 - z, z - 116, x - 119, 174 - x)
  const east = Math.min(5, x - 95, 118 - x, z - 20, 69 - z)
  const court = Math.min(5, 42 - z, z - 21, x - 79, 117 - x)
  return Math.max(0, north, east, court) * 0.31
}

/** The street stays level while the cutaway reveals a walkable gallery above the entry hall. */
function indoor(shop: Premises, i: number): Pick<CityPlot, 'stair' | 'elevation'> {
  if (!shop.landing) return {}
  const dx = (i % width) - shop.x,
    dz = Math.floor(i / width) - shop.z
  const x = dx * (shop.lateral % width) + dz * Math.trunc(shop.lateral / width)
  const z = dx * (shop.front % width) + dz * Math.trunc(shop.front / width)
  if (z <= -2) return { elevation: stairHeight(5) }
  if (z <= 2 && Math.abs(x) <= 2) return { elevation: stairHeight(3 - z), stair: true }
  return {}
}

/** Streets are laid out before individual doorsteps and decorations. */
export function cityLots(): Map<number, CityPlot> {
  const plots = new Map<number, CityPlot>()
  for (const city of ['camp', 'reed-camp'] as const) {
    const [cx, cz] = layout[city]
    const reed = city === 'reed-camp'
    for (let z = reed ? 25 : 124; z <= (reed ? 68 : 168); z++)
      for (let x = reed ? 57 : 125; x <= (reed ? 110 : 168); x++) {
        const i = index(x, z),
          a = x - cx,
          b = z - cz
        if (Math.abs(a) <= (reed ? 5 : 3) && Math.abs(b) <= (reed ? 3 : 2)) continue
        if (reed) {
          if ((x <= 69 && z < 44) || (x < 61 && z > 65) || (x > 98 && z > 63) || (x < 70 && z < 32))
            continue
          if ((z <= 30 && x < 82) || (z < 27 && x < 98)) continue
          if ((z > 62 && x > 83) || (z > 65 && x < 75)) continue
          const water = x >= 79 && x <= 82 && z < 63
          const crossing = (z >= 50 && z <= 52) || (z >= 38 && z <= 40) || (z >= 58 && z <= 60)
          if (water && !crossing) continue
          const dock =
            (x >= 77 && x <= 84) || (z >= 59 && x <= 82) || (x >= 85 && x <= 97 && z >= 52)
          const street =
            (z >= 43 && z <= 49) ||
            (x >= 67 && x <= 71) ||
            (x >= 86 && x <= 91) ||
            (z >= 38 && z <= 41) ||
            (x >= 96 && x <= 99)
          plots.set(i, {
            city,
            surface: dock ? 'boards' : street ? 'brick' : 'grass',
            blocked: false,
          })
        } else {
          if (
            (x < 130 && z >= 148) ||
            (x >= 167 && z > 141) ||
            (z >= 156 && x > 161) ||
            (z < 126 && x < 140) ||
            (z > 165 && x < 140)
          )
            continue
          if (z >= 145 && z <= 155 && x >= 164) continue
          const street =
            Math.abs(a) <= 2 ||
            Math.abs(z - 143) <= 2 ||
            Math.abs(z - 155) <= 2 ||
            Math.abs(x - 149) <= 2 ||
            Math.abs(x - 138) <= 1 ||
            Math.abs(x - 161) <= 1
          const plaza = Math.abs(x - 143) <= 8 && z >= 143 && z <= 159
          plots.set(i, {
            city,
            surface: street ? 'cobbles' : plaza ? 'brick' : 'grass',
            blocked: false,
          })
        }
      }
    const furniture: readonly (readonly [number, number, NonNullable<CityPlot['feature']>])[] = reed
      ? [
          [3, -6, 'greatWheel'],
          [-6, 0, 'lamp'],
          [6, 1, 'lamp'],
          [7, 5, 'cargo'],
          [12, 4, 'bench'],
          [18, -7, 'planter'],
          [18, 2, 'tree'],
          [20, 7, 'lamp'],
          [10, -6, 'lamp'],
          [15, -6, 'lamp'],
          [-5, -6, 'planter'],
          [-1, -6, 'lamp'],
          [-11, 0, 'lamp'],
          [-12, 9, 'tree'],
          [-7, 12, 'cargo'],
          [-14, 11, 'bench'],
          [-18, 10, 'lamp'],
          [-15, 12, 'planter'],
          [8, 14, 'waterwheel'],
          [18, 14, 'cargo'],
          [13, -2, 'fountain'],
          [11, -1, 'bench'],
          [15, -1, 'bench'],
          [18, -3, 'tree'],
          [18, -2, 'tree'],
          [24, -10, 'planter'],
          [28, -10, 'planter'],
        ]
      : [
          [0, -6, 'lanternTree'],
          [-5, -3, 'lamp'],
          [4, -3, 'lamp'],
          [-4, 2, 'planter'],
          [4, 2, 'planter'],
          [0, 8, 'fountain'],
          [3, 8, 'bench'],
          [-3, 8, 'bench'],
          [7, 5, 'lamp'],
          [8, -5, 'tree'],
          [6, -1, 'tree'],
          [-3, 4, 'lamp'],
          [8, 9, 'tree'],
          [-5, 11, 'tree'],
          [4, 11, 'lamp'],
          [1, -3, 'lamp'],
          [9, 4, 'bench'],
          [-13, -11, 'lamp'],
          [-7, -11, 'lamp'],
          [-5, -8, 'tree'],
          [5, -8, 'tree'],
          [-4, -14, 'lamp'],
          [4, -14, 'lamp'],
          [11, -12, 'planter'],
          [15, -12, 'tree'],
          [-12, 3, 'lamp'],
          [-9, 6, 'cargo'],
          [17, -10, 'lamp'],
          [16, 3, 'planter'],
          [-7, 6, 'bench'],
          [-10, -8, 'planter'],
          [20, -12, 'bench'],
          [1, -18, 'lamp'],
        ]
    for (const [dx, dz, feature] of furniture) {
      const i = index(cx + dx, cz + dz),
        old = plots.get(i)
      if (feature === 'lanternTree' || feature === 'greatWheel') {
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++) {
            const n = i + a + width * b
            plots.set(n, {
              city,
              surface: reed ? 'boards' : 'grass',
              blocked: true,
              ...(a || b ? {} : { feature }),
            })
          }
      } else if (old) plots.set(i, { ...old, feature, blocked: true })
    }
  }
  for (const shop of buildings) {
    for (const i of shop.shell)
      plots.set(i, { city: shop.city, surface: 'brick', blocked: true, shop })
    for (const i of shop.inside)
      plots.set(i, {
        city: shop.city,
        surface: 'floor',
        ...indoor(shop, i),
        blocked: !!counterAt(shop, i) || shop.furniture.has(i),
        shop,
      })
    for (let k = 1; k <= 3; k++) {
      const i = shop.door + k * shop.front
      const prior = plots.get(i)
      if (!prior?.shop)
        plots.set(i, {
          city: shop.city,
          surface: shop.city === 'camp' ? 'cobbles' : 'boards',
          blocked: false,
        })
    }
  }
  const home = buildings.find((b) => b.trade === 'cottage')!
  for (let x = -3; x <= 3; x++) {
    for (let row = 2; row <= 3; row++)
      plots.set(home.door + width * row + x, {
        city: 'reed-camp',
        surface: 'boards',
        blocked: false,
      })
    const garden = [-2, -1, 1, 2].indexOf(x)
    plots.set(home.door + width + x, {
      city: 'reed-camp',
      surface: 'boards',
      blocked: false,
      ...(garden === -1 ? {} : { garden }),
    })
  }
  return plots
}
