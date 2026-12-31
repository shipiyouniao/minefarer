import type { Language } from '../types/localization.js'
import type { Neighbor, Counter } from '../types/town.js'
import { buildings } from '../game/towns.js'
import { sentries } from '../game/town-watch.js'
import { width } from '../game/wild-country.js'

import { message } from '../i18n.js'
/** Guards assigned to different roads keep their own names. */
export function patrolName(l: Language, to: string): string {
  return to === 'quarry-yard'
    ? message(l, 'town.patrol.quarry')
    : to === 'northwest-bridge'
      ? message(l, 'town.patrol.bridge')
      : message(l, 'town.patrol.camp')
}
/** Names and stories follow the resident along the entire walk. */
export function neighbors(l: Language): Neighbor[] {
  const guards = [
    message(l, 'town.guard.fern'),
    message(l, 'town.guard.hugo'),
    message(l, 'town.guard.ann'),
    message(l, 'town.guard.rex'),
    message(l, 'town.guard.linn'),
    message(l, 'town.guard.ash'),
    message(l, 'town.guard.otto'),
    message(l, 'town.guard.rosa'),
  ]
  return [
    {
      job: 'meal',
      coat: '#bd543a',
      routine: [136, 148, 140, 148, 0],
      name: message(l, 'town.mira'),
      line: message(l, 'town.mira.line'),
    },
    {
      job: 'chat',
      coat: '#6386ae',
      routine: [145, 147, 141, 147, 0],
      name: message(l, 'town.ewan'),
      line: message(l, 'town.ewan.line'),
    },
    {
      job: 'mail',
      coat: '#bd7938',
      routine: [150, 154, 143, 154, 4],
      name: message(l, 'town.sophie'),
      line: message(l, 'town.sophie.line'),
    },
    {
      job: 'meal',
      coat: '#92618c',
      routine: [138, 155, 138, 151, 7],
      name: message(l, 'town.hazel'),
      line: message(l, 'town.hazel.line'),
    },
    {
      job: 'chat',
      coat: '#a34b55',
      routine: [85, 41, 85, 46, 0],
      name: message(l, 'town.iris'),
      line: message(l, 'town.iris.line'),
    },
    {
      job: 'meal',
      coat: '#377283',
      routine: [86, 51, 86, 46, 0],
      name: message(l, 'town.shan'),
      line: message(l, 'town.shan.line'),
    },
    {
      job: 'mail',
      coat: '#a56c47',
      routine: [92, 48, 87, 48, 9],
      name: message(l, 'town.lino'),
      line: message(l, 'town.lino.line'),
    },
    {
      job: 'fish',
      coat: '#35689c',
      routine: [76, 57, 78, 57, 2],
      name: message(l, 'town.moon'),
      line: message(l, 'town.moon.line'),
    },
    {
      job: 'fish',
      coat: '#497069',
      routine: [76, 61, 79, 61, 7],
      name: message(l, 'town.hollis'),
      line: message(l, 'town.hollis.line'),
    },
    ...sentries.map((n, k): Neighbor => {
      const x = n % width,
        z = Math.floor(n / width)
      return {
        job: 'watch',
        coat: k < 4 ? '#285278' : '#1c746e',
        routine: [x, z, x, z, 0],
        name: guards[k]!,
        line: k < 4 ? message(l, 'town.guard.woods') : message(l, 'town.guard.quay'),
      }
    }),
  ]
}
/** Stable role within one building. */
function role(c: Counter): string {
  return c.trade === 'shop' ? 'shop-' + c.category : c.trade
}
/** The guild and the outfitter have separate quartermasters. */
export function keeperName(l: Language, c: Counter): string {
  const b = buildings.find((shop) => shop.counters.includes(c))
  const job = b?.trade === 'missions' && c.trade === 'equipment' ? 'guild-kit' : role(c)
  switch ((b?.city === 'reed-camp' ? 'bay-' : '') + job) {
    case 'missions':
      return message(l, 'town.keeper.missions')
    case 'guild-kit':
      return message(l, 'town.keeper.guild-kit')
    case 'clockshop':
      return message(l, 'town.keeper.clockshop')
    case 'professions':
      return message(l, 'town.keeper.professions')
    case 'achievements':
      return message(l, 'town.keeper.achievements')
    case 'kitchen':
      return message(l, 'town.keeper.kitchen')
    case 'shop-equipment':
      return message(l, 'town.keeper.shop-equipment')
    case 'shop-relics':
      return message(l, 'town.keeper.shop-relics')
    case 'shop-professions':
      return message(l, 'town.keeper.shop-professions')
    case 'shop-camp':
      return message(l, 'town.keeper.shop-camp')
    case 'post':
      return message(l, 'town.keeper.post')
    case 'inn':
      return message(l, 'town.keeper.inn')
    case 'forge':
      return message(l, 'town.keeper.forge')
    case 'equipment':
      return message(l, 'town.keeper.equipment')
    case 'bay-missions':
      return message(l, 'town.keeper.bay-missions')
    case 'bay-guild-kit':
      return message(l, 'town.keeper.bay-guild-kit')
    case 'bay-shop-equipment':
      return message(l, 'town.keeper.bay-shop-equipment')
    case 'bay-shop-relics':
      return message(l, 'town.keeper.bay-shop-relics')
    case 'bay-shop-professions':
      return message(l, 'town.keeper.bay-shop-professions')
    case 'bay-shop-camp':
      return message(l, 'town.keeper.bay-shop-camp')
    case 'bay-achievements':
      return message(l, 'town.keeper.bay-achievements')
    case 'bay-fisher':
      return message(l, 'town.keeper.bay-fisher')
    case 'bay-forge':
      return message(l, 'town.keeper.bay-forge')
    case 'bay-equipment':
      return message(l, 'town.keeper.bay-equipment')
    case 'bay-loft':
      return message(l, 'town.keeper.bay-loft')
    case 'bay-carpenter':
      return message(l, 'town.keeper.bay-carpenter')
    case 'bay-boatshop':
      return message(l, 'town.keeper.bay-boatshop')
    case 'bay-inn':
      return message(l, 'town.keeper.bay-inn')
    case 'bay-professions':
      return message(l, 'town.keeper.bay-professions')
    default:
      throw Error('Missing keeper for ' + job)
  }
}
/** Optional conversations, independent of buying and selling. */
export function smallTalk(l: Language, c: Counter): string {
  switch (role(c)) {
    case 'missions':
      return message(l, 'town.chat.missions')
    case 'equipment':
      return message(l, 'town.chat.equipment')
    case 'professions':
      return message(l, 'town.chat.professions')
    case 'achievements':
      return message(l, 'town.chat.achievements')
    case 'shop-equipment':
      return message(l, 'town.chat.shop-equipment')
    case 'shop-relics':
      return message(l, 'town.chat.shop-relics')
    case 'shop-professions':
      return message(l, 'town.chat.shop-professions')
    case 'shop-camp':
      return message(l, 'town.chat.shop-camp')
    case 'inn':
      return message(l, 'town.chat.inn')
    case 'forge':
      return message(l, 'town.chat.forge')
    case 'carpenter':
      return message(l, 'town.chat.carpenter')
    default:
      throw Error('Missing trade conversation for ' + c.trade)
  }
}
