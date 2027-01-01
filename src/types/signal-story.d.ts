/** Persistent performances follow actual room outcomes rather than menu clicks. */
export type SignalSceneId =
  | 'quarry-rumor'
  | 'tower-response'
  | 'entry'
  | 'connected'
  | 'archive'
  | 'record'
  | 'prison'
  | 'rescued'
  | 'camp'
export type SignalSpeaker =
  | import('./adventurer.js').KeelVisit
  | 'player'
  | 'lumi'
  | 'nia'
  | 'guardian'
  | 'toma'
  | 'sander'
  | 'mel'
  | 'leda'

export type MorningScene = 'shipyard' | 'counterweight' | 'injured' | 'prototype'

/** A spoken line can carry a scene cue independent of its translation. */
export interface SignalLine {
  readonly morning?: MorningScene
  readonly speaker: SignalSpeaker
  readonly gesture?: import('./story.js').DialogueGesture
  readonly text: string
}

/** Copy includes concrete action instructions and optional objectives. */
export interface SignalCopy {
  readonly title: string
  readonly floors: readonly string[]
  readonly relay: string
  readonly gate: string
  readonly released: string
  readonly ready: string
  readonly solve: string
  readonly record: string
  readonly optional: string
  readonly continue: string
  readonly nia: string
  readonly player: string
  readonly lumi: string
  readonly guardian: string
  readonly complete: string
}
