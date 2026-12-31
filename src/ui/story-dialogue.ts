import { dialogueBar } from './dialogue-bar.js'
import { message } from '../i18n.js'
import type { StoryDialogueBeat, StoryViewState } from '../types/story.js'
import { storyDialogueEvent } from '../game/story-events.js'
import { spriteImage } from './dungeon-sprites.js'
import { professionSprite } from './profession-presentation.js'

/** Finished narrative events have no residual panel on the board. */
export function storyDialogueTemplate(state: StoryViewState): string {
  if (!storyDialogueEvent(state)) return ''
  return dialogueBar(
    state.language,
    'story',
    spriteImage(professionSprite(state.run ? 'explorer' : state.loadout.profession)),
    '<img class="story-guide" src="' +
      import.meta.env.BASE_URL +
      'assets/story/guide.png" alt="" draggable="false">',
  )
}

/** Brief exchanges respond to the scene while the current teaching objective stays beside them. */
export function storyDialogue(state: StoryViewState): readonly StoryDialogueBeat[] {
  const { language, run } = state
  const event = storyDialogueEvent(state)
  if (event === 'quarry-brake')
    return [
      { speaker: 'player', line: message(language, 'story.brake-scene-1'), gesture: 'point' },
      { speaker: 'lumi', line: message(language, 'story.brake-scene-2'), gesture: 'brace' },
    ]

  if (event === 'quarry-release')
    return [
      { speaker: 'player', line: message(language, 'story.release-scene-1'), gesture: 'nod' },
      { speaker: 'lumi', line: message(language, 'story.release-scene-2'), gesture: 'sigh' },
    ]

  if (event === 'quarry-winch')
    return [
      { speaker: 'lumi', line: message(language, 'story.winch-scene-1'), gesture: 'point' },
      { speaker: 'player', line: message(language, 'story.winch-scene-2'), gesture: 'steady' },
    ]

  if (event === 'quarry-lead')
    return [{ speaker: 'lumi', line: message(language, 'story.quarry-lead'), gesture: 'point' }]

  if (event === 'spindle-found')
    return [{ speaker: 'lumi', line: message(language, 'story.spindle-found'), gesture: 'brace' }]

  if (event === 'lift-repaired')
    return [
      { speaker: 'player', line: message(language, 'story.lift-fixed'), gesture: 'listen' },
      { speaker: 'lumi', line: message(language, 'story.lift-answer'), gesture: 'point' },
    ]

  if (event === 'tower-arrival')
    return [
      { speaker: 'lumi', line: message(language, 'story.tower-arrival'), gesture: 'point' },
      { speaker: 'lumi', line: message(language, 'story.address'), gesture: 'sigh' },
    ]

  if (event === 'north-road-start')
    return [
      { speaker: 'lumi', line: message(language, 'story.north-start-1'), gesture: 'point' },
      { speaker: 'lumi', line: message(language, 'story.twice'), gesture: 'listen' },
      { speaker: 'player', line: message(language, 'story.north-start-2'), gesture: 'nod' },
    ]

  if (event === 'north-road-found')
    return [
      { speaker: 'player', line: message(language, 'story.north-found-1'), gesture: 'point' },
      { speaker: 'lumi', line: message(language, 'story.north-found-2'), gesture: 'steady' },
    ]

  if (event === 'north-road-report')
    return [
      { speaker: 'player', line: message(language, 'story.north-report-1'), gesture: 'nod' },
      { speaker: 'lumi', line: message(language, 'story.north-report-2'), gesture: 'point' },
      { speaker: 'player', line: message(language, 'story.ink'), gesture: 'inspect' },
    ]

  if (!run) {
    if (event === 'road')
      return [{ speaker: 'lumi', line: message(language, 'story.road-line'), gesture: 'point' }]

    if (event === 'guide')
      return [
        { speaker: 'player', line: message(language, 'story.home-question'), gesture: 'inspect' },
        { speaker: 'lumi', line: message(language, 'story.guide-line'), gesture: 'steady' },
        { speaker: 'player', line: message(language, 'story.askHome'), gesture: 'listen' },
        { speaker: 'lumi', line: message(language, 'story.lookFor'), gesture: 'sigh' },
        { speaker: 'player', line: message(language, 'story.go-together'), gesture: 'nod' },
        {
          speaker: 'lumi',
          line: message(language, 'story.giftMap'),
          gesture: 'offer',
          prop: 'map',
        },
        {
          speaker: 'player',
          line: message(language, 'story.knife'),
          gesture: 'offer',
          prop: 'knife',
        },
        {
          speaker: 'lumi',
          line: message(language, 'field.bladeGift'),
          gesture: 'decline',
          prop: 'knife',
        },
      ]

    return [
      ...(state.progress.completed.includes('lost-satchel')
        ? [
            {
              speaker: 'player' as const,
              line: message(language, 'story.return-bag'),
              gesture: 'offer' as const,
              prop: 'satchel' as const,
            },
          ]
        : []),
      { speaker: 'lumi', line: message(language, 'story.arrival-line'), gesture: 'greet' },
      { speaker: 'player', line: message(language, 'story.thanks'), gesture: 'nod' },
      { speaker: 'lumi', line: message(language, 'story.sixLegs'), gesture: 'inspect' },
      { speaker: 'player', line: message(language, 'story.lamp'), gesture: 'raise' },
      { speaker: 'lumi', line: message(language, 'story.island'), gesture: 'startle' },
      { speaker: 'lumi', line: message(language, 'story.invite'), gesture: 'point' },
    ]
  }

  if (run.phase === 'fallen')
    return [{ speaker: 'lumi', line: message(language, 'story.fallen'), gesture: 'steady' }]

  if (state.feedback === 'hurt')
    return [{ speaker: 'lumi', line: message(language, 'story.hurt'), gesture: 'steady' }]

  if (run.floor === 1 && run.collected)
    return [
      { speaker: 'player', line: message(language, 'story.found-bag'), gesture: 'inspect' },
      { speaker: 'lumi', line: message(language, 'story.keep-bag'), gesture: 'nod' },
    ]

  if (run.floor === 1)
    return [
      { speaker: 'player', line: message(language, 'story.other-world'), gesture: 'nod' },
      { speaker: 'lumi', line: message(language, 'story.trail-line'), gesture: 'point' },
    ]

  if (run.floor === 2)
    return [{ speaker: 'lumi', line: message(language, 'story.approach-line'), gesture: 'greet' }]

  // The event also owns restored beats and actions completed ahead of the suggested order.
  if (event === 'wake')
    return [
      { speaker: 'player', line: message(language, 'story.where-am-i'), gesture: 'wake' },
      { speaker: 'lumi', line: message(language, 'story.wake-line'), gesture: 'brace' },
      { speaker: 'player', line: message(language, 'story.sawOne'), gesture: 'inspect' },
      { speaker: 'lumi', line: message(language, 'story.seeIt'), gesture: 'startle' },
    ]

  // The anchored coach owns device-specific instructions after the exchange.
  if (event === 'flag')
    return [{ speaker: 'lumi', line: message(language, 'story.flag-line'), gesture: 'inspect' }]
  if (event === 'open')
    return [{ speaker: 'lumi', line: message(language, 'story.open-line'), gesture: 'point' }]
  return event === 'travel'
    ? [
        { speaker: 'lumi', line: message(language, 'story.travel-line'), gesture: 'greet' },
        { speaker: 'lumi', line: message(language, 'story.fox'), gesture: 'listen' },
      ]
    : []
}
