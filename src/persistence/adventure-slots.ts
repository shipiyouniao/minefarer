import { AdventureStorage } from '../platform/adventure-storage.js'
import { storyEnvelopeStatus } from './story-encoder.js'
import { loadExpeditionSave } from './variant-decoders.js'
import type { ExpeditionSave } from '../types/variants.js'

import { EMPTY_CAMP } from '../game/expedition.js'
export const adventureKey = 'minesweeper.variants.v1.expedition'

/** A backup without a valid primary still counts as occupied. Never treat it as free space. */
export function probeSlot(disk: AdventureStorage): ExpeditionSave | null | 'protected' {
  const value = disk.getItem(adventureKey)
  if (value === null) return disk.getItem(adventureKey + '.backup') === null ? null : 'protected'
  if (storyEnvelopeStatus(value) !== 'supported') return 'protected'
  const decoded = loadExpeditionSave(value)
  return decoded && !decoded.recovered ? decoded.save : 'protected'
}

/** Fork exactly the saved checkpoint. Check the destination again just before writing. */
export function copySlot(
  from: AdventureStorage,
  to: AdventureStorage,
  expected: string | null,
): boolean {
  if (from.slot === to.slot) return false
  const value = from.getItem(adventureKey)
  const source = probeSlot(from)
  if (!value || !source || source === 'protected') return false
  return writeSlot(to, expected, value)
}

/** Back up the exact revision the user chose. Refuse newer or malformed saves, even on a fork. */
function writeSlot(to: AdventureStorage, expected: string | null, value: string): boolean {
  if (probeSlot(to) === 'protected' || to.getItem(adventureKey) !== expected) return false
  if (expected !== null) to.setItem(adventureKey + '.backup', expected)
  to.setItem(adventureKey, value)
  return to.getItem(adventureKey) === value
}

/** An empty envelope lets StorySession create the same prologue used by direct fresh starts. */
export function startSlot(to: AdventureStorage, expected: string | null): boolean {
  const fresh: ExpeditionSave = { version: 4, camp: EMPTY_CAMP, journal: null, records: [] }
  return writeSlot(to, expected, JSON.stringify(fresh))
}
