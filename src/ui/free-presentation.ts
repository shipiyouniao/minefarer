import { FieldPreferences } from './field-settings.js'
import type { Score } from '../platform/score.js'
import type { Presentation } from '../types/field.js'
import type { MountedGame } from '../types/variants.js'
import type { SoundEffects } from '../types/audio.js'
import type { Language } from '../types/localization.js'

/** One display controller survives in-place board restarts and difficulty changes. */
export function freePresentation(
  root: HTMLElement,
  sounds: SoundEffects,
  score: Score,
  language: () => Language,
): MountedGame {
  let boards: Presentation | undefined
  const events = new AbortController()
  const prefs = new FieldPreferences(
    root,
    sounds,
    score,
    (l) => root.querySelector<HTMLButtonElement>('[data-language="' + l + '"]')?.click(),
    () => boards?.configure(prefs.settings),
    () =>
      root
        .querySelector<HTMLButtonElement>('[data-action="toggle-sound"],[data-control="sound"]')
        ?.click(),
  )
  root.addEventListener(
    'click',
    (e) => {
      if (e.target instanceof Element && e.target.closest('[data-display]')) prefs.show(language())
    },
    { signal: events.signal },
  )
  void import('@minefarer/field')
    .then((module) => {
      if (events.signal.aborted) return
      prefs.music(module.soundtrack)
      if (window.WebGL2RenderingContext) boards = module.openBoards(root, prefs.settings)
    })
    .catch(() => {
      /* Retain the accessible board when graphics drivers are unavailable. */
    })
  return {
    dispose: () => {
      events.abort()
      boards?.dispose()
      prefs.dispose()
    },
  }
}
