import type { StorageLike } from '../types/storage.js'

/** Give the WebGL campaign, its backup and recollections one fresh slot on each deployment. */
export class AdventureStorage implements StorageLike {
  private readonly storage: StorageLike

  /** Wrap the existing deployment boundary without changing other games or preferences. */
  constructor(storage: StorageLike) {
    this.storage = storage
  }

  /** Map every member of the shared envelope family, including recovery copies. */
  private key(key: string): string {
    return key.replace(/^minesweeper\.variants\.v1\.expedition(?=\.|$)/, 'minefarer.adventure.v1')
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
