import { message, parseLanguage, translations } from '../i18n.js'
import { routeHref } from './navigation.js'
import { nativeNames } from '../locales/native-names.js'
import type { Language } from '../types/localization.js'
import type { FieldSettings } from '../types/field.js'
import type { SoundEffects } from '../types/audio.js'

/** Keep camera and audio choices local to the same deployment as the adventure slot. */
function settingsKey(): string {
  const prefix = import.meta.env.BASE_URL.endsWith('/dev/') ? 'minefarer.dev:' : ''
  return prefix + 'minefarer.field.settings.v1'
}

const choices = {
  fps: [30, 45, 60, 90, 120, 144, 0],
  fontSize: [85, 90, 100, 110, 120, 135],
  uiSize: [80, 90, 100, 110, 120, 130],
}

/** Reject bad values without resetting valid settings, including intentional silence. */
export function readFieldSettings(): FieldSettings {
  const base = {
    markers: true,
    north: true,
    leftPan: true,
    effects: 70,
    music: 28,
    fps: 0,
    fontSize: 100,
    uiSize: 100,
  }
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey()) ?? 'null')
    for (const name of ['fps', 'fontSize', 'uiSize'] as const)
      if (choices[name].includes(saved?.[name])) base[name] = saved[name]
    for (const name of ['markers', 'north', 'leftPan'] as const)
      if (typeof saved?.[name] === 'boolean') base[name] = saved[name]
    for (const name of ['effects', 'music'] as const)
      if (Number.isInteger(saved?.[name]) && saved[name] >= 0 && saved[name] <= 100)
        base[name] = saved[name]
  } catch {
    /* Private browsing can disable storage. */
  }
  return base
}

/** A live preference sheet shared by world exploration, authored stages and recollections. */
export class FieldPreferences {
  private readonly host: HTMLElement
  private readonly sounds: SoundEffects
  private readonly translate: (language: Language) => void
  private readonly refresh: () => void
  private readonly soundToggle: () => void
  private readonly slots: ((l: Language) => void) | undefined
  private song: AudioContext | null = null
  private level: GainNode | null = null
  private track = ''
  private readonly listeners = new AbortController()
  private dialog: HTMLDialogElement | null = null
  settings = readFieldSettings()

  /** Use the existing effects bus, and only decode the music following an explicit gesture. */
  constructor(
    host: HTMLElement,
    sounds: SoundEffects,
    translate: (language: Language) => void,
    refresh: () => void,
    soundToggle: () => void,
    slots?: (l: Language) => void,
  ) {
    this.host = host
    this.sounds = sounds
    this.translate = translate
    this.refresh = refresh
    this.slots = slots
    this.soundToggle = soundToggle
    this.scale()
    this.sounds.setLevel?.(this.settings.effects / 100)
    const options = { signal: this.listeners.signal }
    host.addEventListener('pointerdown', this.start, options)
    host.addEventListener('keydown', this.start, options)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) void this.song?.suspend().catch(() => {})
        else if (this.song) this.start()
      },
      options,
    )
  }

  /** Resolve the asset from the lazy renderer, including deployments beneath /dev/. */
  music(url: string): void {
    this.track = url
  }

  /** The decoder belongs to this field and must never start after navigation. */
  private readonly start = (): void => {
    if (document.hidden || !this.settings.music || !this.track || !window.AudioContext) return
    if (this.song) {
      if (this.song.state === 'suspended') void this.song.resume().catch(() => {})
      return
    }
    try {
      const audio = new AudioContext()
      this.song = audio
      const gain = audio.createGain()
      this.level = gain
      gain.gain.value = this.settings.music / 100
      gain.connect(audio.destination)
      void fetch(this.track, { signal: this.listeners.signal })
        .then((r) => r.arrayBuffer())
        .then((data) => audio.decodeAudioData(data))
        .then((buffer) => {
          if (this.song !== audio) return
          const source = audio.createBufferSource()
          source.buffer = buffer
          source.connect(gain)
          source.loop = true
          source.loopStart = 0.24
          source.loopEnd = 40.24
          source.start(0, 0.24)
        })
        .catch(() => {
          if (this.song === audio) {
            this.stopMusic()
            this.track = ''
          }
        })
    } catch {
      this.stopMusic()
    }
  }

  /** Size the controls independently of the projection and its hit-test coordinates. */
  private scale(): void {
    this.host.style.setProperty('--text-scale', String(this.settings.fontSize / 100))
    this.host.style.setProperty('--ui-scale', String(this.settings.uiSize / 100))
  }

  /** Keep the current session usable when settings storage is unavailable. */
  private save(settings: FieldSettings, redraw = true): void {
    this.settings = settings
    try {
      localStorage.setItem(settingsKey(), JSON.stringify(settings))
    } catch {
      /* Session only. */
    }
    this.level?.gain.setTargetAtTime(settings.music / 100, this.song?.currentTime ?? 0, 0.02)
    this.sounds.setLevel?.(settings.effects / 100)
    this.start()
    if (redraw) {
      this.scale()
      this.refresh()
    }
  }

  /** Reopen in the new language after the owner has rebound the game chrome. */
  show(l: Language): void {
    this.dialog?.remove()
    if (this.listeners.signal.aborted) return
    const dialog = document.createElement('dialog')
    this.dialog = dialog
    dialog.className = 'field-settings'
    dialog.addEventListener('keydown', (e) => e.stopPropagation())
    dialog.setAttribute('aria-labelledby', 'field-settings-heading')
    const t = translations[l]
    const s = this.settings
    const languages = (['zh', 'en', 'ja'] as const)
      .map((k) => `<option value="${k}" ${l === k ? 'selected' : ''}>${nativeNames[k]}</option>`)
      .join('')
    /** Use native selections so the switcher is also accessible on small touch screens. */
    const select = (
      name: 'leftPan' | 'north' | 'markers',
      label: string,
      yes: string,
      no: string,
    ): string =>
      `<label>${label}<select name="${name}"><option value="true" ${s[name] ? 'selected' : ''}>${yes}</option><option value="false" ${s[name] ? '' : 'selected'}>${no}</option></select></label>`
    /** Expose the exact audio level without requiring a test sound. */
    const slider = (name: 'music' | 'effects', title: string): string =>
      `<label>${title}<input type="range" min="0" max="100" name="${name}" value="${s[name]}" style="--volume:${s[name]}%"><output>${s[name]}%</output></label>`
    /** Limit the saved numbers to values supported by the renderers. */
    const graphic = (name: keyof typeof choices): string =>
      `<label>${name === 'fps' ? message(l, 'field.fps') : name === 'fontSize' ? message(l, 'field.fontSize') : message(l, 'field.uiSize')}<select name="${name}">${choices[name].map((n) => `<option value="${n}" ${s[name] === n ? 'selected' : ''}>${!n ? message(l, 'field.unlimited') : n + (name === 'fps' ? ' FPS' : '%')}</option>`).join('')}</select></label>`
    const world = this.host.classList.contains('in-field')
    const camera =
      world || this.host.classList.contains('in-dungeon')
        ? `<h3>${message(l, 'field.controls')}</h3>
    ${select('leftPan', message(l, 'field.mouse'), message(l, 'field.pan'), message(l, 'field.rotate'))}
    ${
      world
        ? `
    ${select('north', message(l, 'field.mini'), message(l, 'field.north'), message(l, 'field.heading'))}
    ${select('markers', message(l, 'field.markers'), message(l, 'field.on'), message(l, 'field.off'))}`
        : ''
    }
    <p>${matchMedia('(pointer: coarse)').matches ? message(l, 'field.touch') : message(l, 'field.hint')}</p>`
        : ''
    dialog.innerHTML = `<form method="dialog"><header><h2 id="field-settings-heading">${message(l, 'field.settings')}</h2><button aria-label="${t.close}">×</button></header><section>
    <label>${t.language}<select name="language">${languages}</select></label>
    ${world && this.slots ? `<button data-slots type="button">${message(l, 'field.slots')} ›</button>` : ''}
    <h3>${message(l, 'field.graphics')}</h3>
    ${graphic('fontSize')}${graphic('uiSize')}${graphic('fps')}
    ${camera}
    <h3>${message(l, 'field.audio')}</h3>
${this.sounds.enabled ? '' : `<button type="button" data-unmute>${t.soundOff} · ${message(l, 'field.effects')}</button>`}
    ${slider('effects', message(l, 'field.effects'))}${slider('music', message(l, 'field.music'))}
    </section><footer class="settings-actions">${world || this.slots || this.host.classList.contains('free-game') ? `<a data-route data-main-menu href="${routeHref({ page: 'home' }, l)}">${message(l, 'field.mainMenu')}</a>` : ''}<button class="field-accept">${camera ? message(l, 'field.resume') : t.close}</button></footer></form>`
    dialog.querySelector('[data-slots]')?.addEventListener('click', () => {
      dialog.close()
      this.slots?.(l)
    })
    dialog.querySelector('[data-unmute]')?.addEventListener('click', () => {
      this.soundToggle()
      this.show(l)
    })
    dialog.addEventListener('input', (event) => {
      const control = event.target
      if (
        control instanceof HTMLInputElement &&
        (control.name === 'music' || control.name === 'effects')
      ) {
        this.save({ ...this.settings, [control.name]: control.valueAsNumber }, false)
        control.style.setProperty('--volume', control.value + '%')
        if (control.nextElementSibling) control.nextElementSibling.textContent = control.value + '%'
      }
    })
    dialog.addEventListener('change', (event) => {
      const control = event.target
      if (!(control instanceof HTMLSelectElement)) return
      if (control.name === 'language') {
        const lang = parseLanguage(control.value)
        if (lang && lang !== l) {
          dialog.remove()
          this.translate(lang)
          if (!this.listeners.signal.aborted) {
            this.show(lang)
            this.dialog?.querySelector('select')?.focus()
          }
        }
      } else if (
        control.name === 'fps' ||
        control.name === 'uiSize' ||
        control.name === 'fontSize'
      ) {
        const n = Number(control.value)
        if (choices[control.name].includes(n)) this.save({ ...this.settings, [control.name]: n })
      } else if (
        control.name === 'leftPan' ||
        control.name === 'north' ||
        control.name === 'markers'
      ) {
        this.save({ ...this.settings, [control.name]: control.value === 'true' })
      }
    })
    dialog.onclose = () => dialog.remove()
    this.host.append(dialog)
    dialog.showModal()
  }

  /** Clear the context identity before draining asynchronous decoders. */
  private stopMusic(): void {
    void this.song?.close().catch(() => {})
    this.song = null
    this.level = null
  }

  /** Release all resources when leaving the adventure. */
  dispose(): void {
    this.host.style.removeProperty('--text-scale')
    this.host.style.removeProperty('--ui-scale')
    this.listeners.abort()
    this.dialog?.remove()
    this.stopMusic()
  }
}
