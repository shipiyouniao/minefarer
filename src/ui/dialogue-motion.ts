import type { DialogueGesture, StoryDialogueBeat } from '../types/story.js'

/** Portraits move toward the other speaker, with a matching pose in the world rig. */
export function portraitMotion(gesture: DialogueGesture, player: boolean): Keyframe[] {
  const toward = player ? 1 : -1
  /** Mirror the same action for the left and right portraits. */
  const pose = (x: number, y: number, degrees: number): Keyframe => ({
    transform: `translate(${x * toward}px, ${y}px) rotate(${degrees * toward}deg)`,
  })
  const rest = pose(0, 0, 0)
  switch (gesture) {
    case 'decline':
      return [rest, pose(-2, 0, -5), pose(-3, 0, 4), pose(-1, 0, -2), rest]
    case 'startle':
      return [rest, { ...pose(-4, -8, -6), offset: 0.21 }, pose(-2, 2, -2), rest]
    case 'wake':
      return [pose(0, 7, 6), pose(0, -2, -2), rest]
    case 'sigh':
      return [rest, pose(-1, 4, 5), pose(-1, 5, 5), rest]
    case 'listen':
      return [rest, pose(5, 0, -6), pose(5, 0, -6), rest]
    case 'brace':
      return [rest, pose(-4, 3, -7), pose(-4, 3, -5), rest]
    case 'inspect':
      return [rest, pose(4, 4, 7), pose(4, 4, 7), rest]
    case 'greet':
      return [rest, pose(0, -4, -3), pose(0, -1, 4), rest]
    case 'raise':
      return [rest, pose(1, -4, -7), pose(1, -4, -7), rest]
    case 'offer':
      return [rest, pose(8, 0, 4), pose(8, 0, 4), rest]
    case 'point':
      return [rest, pose(4, -2, 5), rest]
    case 'steady':
      return [rest, pose(0, 1, 0), rest]
    case 'nod':
      return [rest, pose(0, 3, 3), rest]
  }
}

/** Only the authored handover owns a prop. The blade comes back to the traveler. */
export function handover(prop: NonNullable<StoryDialogueBeat['prop']>): HTMLElement {
  const token = document.createElement('span')
  token.className = 'story-handover'
  token.dataset['prop'] = prop
  token.setAttribute('aria-hidden', 'true')
  const drawing =
    prop === 'knife'
      ? '<path fill="#e8f6fc" d="M14 20 32 2q2 10-5 17l-8 6z"/><path fill="#a46536" d="m12 20 6 6-9 9-6-6z"/><path stroke="#ffc552" stroke-width="4" d="m10 17 12 12"/>'
      : prop === 'satchel'
        ? '<rect fill="#ba783f" x="4" y="9" width="28" height="22" rx="4"/><path fill="#e2a557" d="M4 10h28v9l-14 4-14-4z"/><path fill="none" d="M11 9V5h14v4"/><rect fill="#ffdb68" x="15" y="18" width="6" height="7"/>'
        : '<path fill="#fff0bd" d="m3 6 10-3 10 4 10-3v26l-10 3-10-4-10 3z"/><path fill="none" stroke="#ba5e3b" stroke-dasharray="2 3" d="M7 24Q17 5 26 15"/><path stroke="#b73723" d="m23 11 6 6m-6 0 6-6"/>'
  token.innerHTML = `<svg viewBox="0 0 36 36" stroke="#613919" stroke-width="2" stroke-linejoin="round">${drawing}</svg>`
  return token
}
