/** Only public observations ever reach the renderer. Each visible square has a stable index. */
export interface FieldTile {
  readonly i: number
  readonly x: number
  readonly z: number
  readonly kind: 'open' | 'closed' | 'flag' | 'rock' | 'water' | 'bridge'
  readonly number: number
  readonly mark?: string
  readonly icon?: string
  readonly title?: string
  readonly bridge?: { readonly vertical: boolean }
  readonly tint?: string
  readonly frontier?: boolean
  readonly scope?: boolean
}

export interface FieldFrame {
  readonly id: string
  readonly width: number
  readonly height: number
  readonly player: number
  readonly tiles: readonly FieldTile[]
  readonly lesson: number | null
}

export interface FieldHooks {
  readonly activate: (index: number, secondary: boolean) => void
  readonly projected: (index: number, x: number, y: number, size: number) => void
  readonly changed: () => void
  readonly blocked: () => boolean
}

export interface FieldSettings {
  readonly leftPan: boolean
  readonly north: boolean
  readonly music: number
  readonly effects: number
}

export interface Field {
  readonly element: HTMLElement
  readonly top: boolean
  readonly follow: boolean
  draw(frame: FieldFrame, settings: FieldSettings): void
  walk(path: readonly number[]): Promise<void>
  face(action: 'follow' | 'top' | 'in' | 'out'): void
  pan(key: string, held: boolean): void
  focus(index: number | null): void
  dispose(): void
}

export const soundtrack: string
export function createField(hooks: FieldHooks): Field
