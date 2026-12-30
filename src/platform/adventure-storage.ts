import type { AdventureSlot, StorageLike } from '../types/storage.js'

const selector = 'minefarer.adventure.active'
export const adventureSlots: readonly AdventureSlot[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27,
  28, 29, 30,
]

/** Pin a running adventure to one slot even when another tab changes the default. */
export class AdventureStorage implements StorageLike {
  private readonly storage: StorageLike
  readonly slot: AdventureSlot

  /** Wrap the existing deployment boundary without changing other games or preferences. */
  constructor(storage: StorageLike, slot?: AdventureSlot) {
    this.storage = storage
    if (slot !== undefined && !adventureSlots.includes(slot))
      throw new RangeError('Invalid adventure slot')
    try {
      const saved = slot ?? Number(storage.getItem(selector))
      this.slot = adventureSlots.find((id) => id === saved) ?? 1
    } catch {
      this.slot = slot ?? 1
    }
  }

  /** Read a sibling without changing this session's autosave destination. */
  at(slot: AdventureSlot): AdventureStorage {
    return new AdventureStorage(this.storage, slot)
  }

  /** Change only the next bootstrap, after the slot picker has checked the target. */
  activate(): void {
    this.storage.setItem(selector, String(this.slot))
    if (this.storage.getItem(selector) !== String(this.slot)) throw new Error('Slot unavailable')
  }

  /** Map every member of the shared envelope family, including recovery copies. */
  private key(key: string): string {
    return key.replace(
      /^minesweeper\.variants\.v1\.expedition(?=\.|$)/,
      this.slot === 1 ? 'minefarer.adventure.v1' : `minefarer.adventure.slot${this.slot}.v1`,
    )
  }

  /** Never fall through to a retired save, even when the new slot is empty. */
  getItem(key: string): string | null {
    return this.storage.getItem(this.key(key))
  }

  /** Keep checkpoint writes in the fresh slot. */
  setItem(key: string, value: string): void {
    this.storage.setItem(this.key(key), value)
  }

  /** A reset cannot erase the previous adventure. */
  removeItem(key: string): void {
    this.storage.removeItem(this.key(key))
  }
}

/** Confine guest progress to this page, even if the browser restores storage permission later. */
export class GuestStorage implements StorageLike {
  private readonly items = new Map<string, string>()
  /** Keep checkpoints accessible across in-page campaign and Recollection transitions. */
  getItem(key: string): string | null {
    return this.items.get(key) ?? null
  }
  /** Store only in memory. There is deliberately no browser backing store here. */
  setItem(key: string, value: string): void {
    this.items.set(key, value)
  }
  /** Forget a single transient checkpoint. */
  removeItem(key: string): void {
    this.items.delete(key)
  }
}
