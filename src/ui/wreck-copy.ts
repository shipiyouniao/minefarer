import { message } from '../i18n.js'
import type { Language } from '../types/localization.js'
import type { CampaignSceneId } from '../types/campaign.js'
import type { SignalLine } from '../types/signal-story.js'

/** The optional rescue has an invitation, four playable steps, a reveal and a concrete return. */
export function wreckLines(
  language: Language,
  scene: CampaignSceneId,
  ferrySold = false,
): readonly SignalLine[] {
  const lines =
    scene === 'wreck-rumor'
      ? [
          message(language, 'keelcrab.lead-1'),
          message(language, 'keelcrab.lead-2'),
          message(language, 'keelcrab.lead-3'),
        ]
      : scene === 'wreck-entry'
        ? [message(language, 'convoy.entry-1'), message(language, 'convoy.entry-2')]
        : scene === 'wreck-narrows'
          ? [message(language, 'convoy.second-1'), message(language, 'convoy.second-2')]
          : scene === 'wreck-junction'
            ? [message(language, 'convoy.third-1'), message(language, 'convoy.third-2')]
            : scene === 'wreck-crossing'
              ? [message(language, 'convoy.fourth-1'), message(language, 'convoy.fourth-2')]
              : scene === 'wreck-sheltered'
                ? [message(language, 'convoy.rescued-1'), message(language, 'convoy.rescued-2')]
                : scene === 'wreck-crab'
                  ? [
                      message(language, 'keelcrab.scene'),
                      message(language, 'keelcrab.entry'),
                      message(language, 'convoy.net'),
                      message(language, 'convoy.wind'),
                      message(language, 'convoy.fire'),
                    ]
                  : [
                      message(language, 'keelcrab.end-1'),
                      message(language, 'keelcrab.end-2'),
                      ferrySold
                        ? message(language, 'sail.late-ferry')
                        : message(language, 'convoy.ending'),
                      ferrySold
                        ? message(language, 'sail.late-bell')
                        : message(language, 'field.boatNews'),
                    ]
  return lines.map((text, i) => ({
    speaker: i === 1 || (scene === 'wreck-crab' && i === 3) ? 'player' : 'nia',
    text,
    gesture:
      scene === 'wreck-rumor'
        ? 'listen'
        : scene === 'wreck-crab'
          ? i === 0
            ? 'startle'
            : 'brace'
          : i === 1
            ? 'inspect'
            : 'point',
  }))
}
