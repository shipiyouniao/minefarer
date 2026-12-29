import type { CityPlot, Premises, Trade } from '../types/town.js'
import type { RegionalCampId } from '../types/regional-camp.js'
import { index, width, layout, hash } from './wild-country.js'

/** Every building has a real doorway, a public counter, furniture and a shopkeeper. */
function building(city: RegionalCampId, trade: Trade, x: number, z: number): Premises {
  const inside = new Set<number>(),
    shell = new Set<number>()
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++) {
      const i = index(x + a, z + b)
      if ((Math.abs(a) === 2 || Math.abs(b) === 2) && !(a === 0 && b === 2)) shell.add(i)
      else inside.add(i)
    }
  return {
    city,
    trade,
    x,
    z,
    door: index(x, z + 2),
    merchant: index(x, z - 1),
    service: index(x, z),
    inside,
    shell,
  }
}

export const buildings: readonly Premises[] = [
  building('camp', 'shop', 130, 83),
  building('camp', 'forge', 139, 83),
  building('camp', 'professions', 144, 90),
  building('camp', 'missions', 130, 97),
  building('camp', 'achievements', 139, 97),
  building('camp', 'equipment', 144, 78),
  building('camp', 'inn', 125, 79),
  building('reed-camp', 'shop', 73, 40),
  building('reed-camp', 'forge', 84, 40),
  building('reed-camp', 'professions', 89, 46),
  building('reed-camp', 'equipment', 74, 54),
  building('reed-camp', 'missions', 68, 49),
  building('reed-camp', 'achievements', 86, 54),
  building('reed-camp', 'inn', 93, 39),
]

/** The central square retains its IDs for story actions. Surround it with two distinct street plans. */
export function cityLots(): Map<number, CityPlot> {
  const plots = new Map<number, CityPlot>()
  for (const city of ['camp', 'reed-camp'] as const) {
    const [cx, cz] = layout[city]
    const reed = city === 'reed-camp'
    for (let z = cz - 14; z <= cz + 13; z++)
      for (let x = cx - 13; x <= cx + (reed ? 18 : 14); x++) {
        const a = x - cx,
          b = z - cz,
          i = index(x, z)
        if (Math.abs(a) <= (reed ? 5 : 3) && Math.abs(b) <= (reed ? 3 : 2)) continue
        if (!reed && a < -5 && b >= -4) continue
        if (reed && a < -7 && b < -2) continue
        if (!reed && Math.abs(a) + Math.abs(b) > 23) continue
        if (reed && Math.abs(a - 2) + Math.abs(b) > 24) continue
        const pier = reed && a >= 1 && a <= 4 && (b >= 4 || b <= -4)
        if (pier && ![5, 6, 12, -4, -5, -12].includes(b)) continue
        const street = reed
          ? b === -3 || b === 4 || Math.abs(a + 2) < 2 || Math.abs(a - 8) < 2
          : Math.abs(a) < 2 || Math.abs(a - 6) < 2 || Math.abs(b - 4) < 2 || Math.abs(b + 3) < 2
        const edge = hash(x, z, 14)
        plots.set(i, {
          city,
          surface: reed
            ? pier || street
              ? 'boards'
              : 'brick'
            : street
              ? 'cobbles'
              : edge > 0.42
                ? 'grass'
                : 'brick',
          blocked: false,
        })
      }
    const furniture: readonly (readonly [number, number, NonNullable<CityPlot['feature']>])[] = reed
      ? [
          [-6, 0, 'lamp'],
          [6, 1, 'lamp'],
          [8, 4, 'cargo'],
          [-3, 5, 'cargo'],
          [10, 5, 'bench'],
          [12, 7, 'tree'],
          [0, 9, 'waterwheel'],
          [7, -2, 'planter'],
          [-7, 9, 'tree'],
          [5, -3, 'tree'],
          [-1, -6, 'lamp'],
          [-2, -6, 'planter'],
          [10, -8, 'cargo'],
          [9, -10, 'lamp'],
          [-4, 11, 'lamp'],
          [-1, 4, 'lamp'],
          [0, -9, 'waterwheel'],
        ]
      : [
          [-5, -3, 'lamp'],
          [4, -3, 'lamp'],
          [-4, 2, 'planter'],
          [4, 2, 'planter'],
          [6, 2, 'lamp'],
          [0, 8, 'fountain'],
          [3, 8, 'bench'],
          [7, 5, 'lamp'],
          [8, -5, 'tree'],
          [6, -1, 'tree'],
          [-3, 4, 'lamp'],
          [8, 9, 'tree'],
          [-5, 11, 'tree'],
          [4, 11, 'lamp'],
          [11, -4, 'planter'],
          [-7, -7, 'tree'],
          [-5, -10, 'lamp'],
          [3, -10, 'lamp'],
          [1, -7, 'planter'],
          [1, -3, 'lamp'],
          [9, 4, 'bench'],
          [3, 6, 'tree'],
          [-2, 6, 'planter'],
        ]
    for (const [dx, dz, feature] of furniture) {
      const i = index(cx + dx, cz + dz),
        old = plots.get(i)
      if (old) plots.set(i, { ...old, feature, blocked: true })
    }
  }
  for (const shop of buildings) {
    for (const i of shop.shell)
      plots.set(i, { city: shop.city, surface: 'brick', blocked: true, shop })
    for (const i of shop.inside)
      plots.set(i, {
        city: shop.city,
        surface: 'floor',
        blocked: i === shop.merchant || i === shop.merchant - 1 || i === shop.merchant + 1,
        shop,
      })
    for (let k = 1; k <= 2; k++) {
      const i = shop.door + k * width
      const prior = plots.get(i)
      if (!prior?.shop)
        plots.set(i, {
          city: shop.city,
          surface: shop.city === 'camp' ? 'cobbles' : 'boards',
          blocked: false,
        })
    }
  }
  return plots
}
