// Node preview checks consume the same native output as the development server.
export * from '../../.native/app/game/escarpments.js'
export * from '../../.native/app/game/wild-country.js'
import { size } from '../../.native/app/game/wild-country.js'
export const chunk = (x, z) => Math.floor(x / size) + ',' + Math.floor(z / size)
