import type { ChordIssue } from '../types/story.js'

/** A wrong flag still counts. Never inspect covered hazards to decide whether to open. */
export function chordIssue(clue: number, flags: number, hidden: number): ChordIssue | null {
  return flags === clue && hidden > 0 ? null : { clue, flags, hidden }
}
