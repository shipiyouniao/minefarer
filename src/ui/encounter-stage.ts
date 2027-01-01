import { encounterShot } from './encounter-shot.js'
import { message } from '../i18n.js'
import { bossScript } from './boss-scripts.js'
import { spriteImage } from './dungeon-sprites.js'
import { professionSprite } from './profession-presentation.js'
import { campaignStage } from '../game/campaign-catalog.js'
import { campaignName } from './campaign-copy.js'
import type { DungeonSprite } from '../types/dungeon-ui.js'
import type { SoundEffects } from '../types/audio.js'
import type { CampaignStageId, CampaignStageProgress } from '../types/campaign.js'
import type { Expedition } from '../types/variants.js'
import type { Language } from '../types/localization.js'

const passageSprites: Partial<Record<CampaignStageId, DungeonSprite>> = {
  'tower-galleries': 'entrance',
  'tower-relay': 'archive',
  'ridge-observatory': 'survey-notes',
  'old-waterway': 'tide-core',
  'tower-control': 'mechanist-gears',
  'quarry-rescue': 'rescuer',
  'reed-channels': 'river-dock',
  'pressure-cove': 'river-boat',
  waterwheel: 'river-dock',
  'borrowed-lane': 'river-dock',
  'broken-causeway': 'cartographer-charts',
}

/** A short, modal shot between the committed game state and its dialogue or settlement. */
export class EncounterStage {
  private dialog: HTMLDialogElement | null = null
  private timer = 0
  private impact = 0
  private readonly seen = new Map<string, string>()
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)')
  /** Keep campaign and lantern attempts independent even when their seeds coincide. */
  private storageKey(run: Expedition): string {
    return 'minefarer:shot:' + location.pathname + ':' + (run.departure.campaign ?? 'expedition')
  }

  /** One last-shot token per slot is enough. Story dialogue owns durable completion. */
  private key(run: Expedition): string {
    return [run.departure.seed, run.floor, run.encounter?.kind, run.phase].join('/')
  }

  /** Recover an interrupted arrival on its first turn, never on later turns or after its dialogue. */
  pending(run: Expedition, progress: CampaignStageProgress): boolean {
    if (this.dialog) return true
    if (this.reduced.matches || !encounterShot(run, progress)) return false
    const key = this.key(run)
    const slot = this.storageKey(run)
    if (this.seen.get(slot) === key) return false
    try {
      return sessionStorage.getItem(slot) !== key
    } catch {
      return true
    }
  }

  /** Entrances and departures share one cancellable timeline with no dispatch or reward writes. */
  present(
    root: HTMLElement,
    run: Expedition,
    language: Language,
    sounds: SoundEffects,
    done: () => void,
  ): void {
    if (this.dialog) return
    const arrival = run.phase === 'boss'
    const script = run.encounter && bossScript(run.encounter.kind, language)
    const stage = run.departure.campaign && campaignStage(run.departure.campaign).id
    const crossing = !script && stage
    const label = script?.title ?? (stage ? campaignName(language, stage) : '')
    const title = arrival
      ? label
      : crossing
        ? message(language, 'stage.crossed')
        : message(language, 'stage.cleared')
    const dialog = document.createElement('dialog')
    this.dialog = dialog
    dialog.className = 'encounter-stage'
    dialog.dataset['shot'] = arrival ? 'arrival' : crossing ? 'passage' : 'victory'
    dialog.dataset['foe'] = script?.kind ?? 'road'
    dialog.setAttribute('aria-labelledby', 'shot-name')
    const sprites =
      script?.kind === 'mirror'
        ? [spriteImage('mirror-dawn'), spriteImage('mirror-dusk')]
        : [spriteImage(script?.sprite ?? (stage && passageSprites[stage]) ?? 'exit')]
    const sea = script?.kind === 'keelcrab' || script?.kind === 'tide'
    dialog.innerHTML = `<div class="shot-horizon" aria-hidden="true">
      <div class="shot-moon"></div>
      <div class="shot-ridge"></div><div class="shot-ridge near"></div>
      <div class="shot-floor"></div>
      <div class="shot-seal"></div>
      ${script && script.kind !== 'mirror' ? [0, 1].map(() => spriteImage(script.prop, 'shot-prop')).join('') : ''}
      <div class="shot-shadow"></div>
      <div class="shot-actor">${sprites.join('')}</div>
      <div class="shot-wave"></div>
      <div class="shot-hero">${spriteImage(professionSprite(run.departure.profession))}</div>
      <div class="shot-sparks">${Array.from({ length: 16 }, (_, i) => `<i style="--ray:${i * 22.5}deg;--delay:${(i % 4) * 45}ms"></i>`).join('')}</div>
    </div><div class="shot-caption"><span>${arrival ? '◆' : label}</span><h2 id="shot-name">${title}</h2></div>
    <button type="button" autofocus>${message(language, 'stage.skip')} <span aria-hidden="true">↠</span></button>`
    root.append(dialog)
    /** Mark watched only on completion or an explicit skip. A pause cancels pending effects. */
    const finish = (): void => {
      if (this.dialog !== dialog) return
      const slot = this.storageKey(run)
      const key = this.key(run)
      this.seen.set(slot, key)
      try {
        sessionStorage.setItem(slot, key)
      } catch {
        /* In-memory fallback. */
      }
      this.dispose()
      done()
    }
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault()
      finish()
    })
    dialog.addEventListener('keydown', (event) => event.stopPropagation())
    dialog.querySelector('button')!.addEventListener('click', (event) => {
      event.stopPropagation()
      finish()
    })
    dialog.showModal()
    if (arrival)
      this.impact = window.setTimeout(
        () => sounds.play(sea ? 'tide-wave' : script?.kind === 'echo' ? 'sonar-pulse' : 'shield'),
        800,
      )
    this.timer = window.setTimeout(finish, arrival ? 2750 : crossing ? 1650 : 2100)
  }

  /** Teardown must not advance the story, acknowledge an unseen line or leave a delayed sound. */
  dispose(): void {
    window.clearTimeout(this.impact)
    window.clearTimeout(this.timer)
    this.dialog?.close()
    this.dialog?.remove()
    this.dialog = null
  }
}
