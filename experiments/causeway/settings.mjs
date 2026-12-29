import { notesForCue } from '../../.native/app/audio/cues.js'
import { scheduleTone } from '../../.native/app/platform/audio-synthesis.js'

const key = 'minefarer.causeway.controls.v1'
const defaults = { north: true, leftPan: true, effects: 70, music: 28 }

// The MP3 includes 240 ms of matching audio on each side. Keep the decoder's
// edge samples outside playback and return to the same beat after four phrases.
export function playRiverLoop(source) {
  source.loop = true
  source.loopStart = 0.24
  source.loopEnd = source.loopStart + 40
  source.start(0, source.loopStart)
}

export function readSettings() {
  const settings = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    for (const name of ['north', 'leftPan'])
      if (typeof saved?.[name] === 'boolean') settings[name] = saved[name]
    for (const name of ['effects', 'music'])
      if (Number.isInteger(saved?.[name]) && saved[name] >= 0 && saved[name] <= 100)
        settings[name] = saved[name]
  } catch {
    /* Browser storage may be unavailable in a private window. */
  }
  return settings
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(key, JSON.stringify(settings))
  } catch {
    /* Keep the session settings. */
  }
}

/** The soundtrack and game cues share one gesture-activated device, with separate gains. */
export class FieldAudio {
  constructor(settings) {
    this.settings = settings
    this.context = null
    this.track = null
    this.status = 'idle'
  }
  unlock() {
    if (document.hidden || !window.AudioContext || (!this.settings.effects && !this.settings.music))
      return
    if (!this.context) {
      try {
        const context = new AudioContext()
        this.context = context
        for (const name of ['music', 'effects']) {
          this[name] = context.createGain()
          this[name].gain.value = this.settings[name] / 100
          this[name].connect(context.destination)
        }
      } catch {
        return
      }
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    if (this.status === 'idle' && this.settings.music) void this.loadTrack()
  }
  async loadTrack() {
    const context = this.context
    this.status = 'loading'
    try {
      const response = await fetch(new URL('./riverbank.mp3', import.meta.url))
      if (!response.ok) throw Error('Audio unavailable')
      const buffer = await context.decodeAudioData(await response.arrayBuffer())
      if (context !== this.context) return
      this.track = context.createBufferSource()
      this.track.buffer = buffer
      this.track.connect(this.music)
      playRiverLoop(this.track)
      this.status = 'ready'
    } catch {
      // Avoid retrying a failed request on every click. Moving the music slider retries.
      this.track = null
      this.status = 'failed'
    }
  }
  volume(name, value) {
    this.settings[name] = value
    if (name === 'music' && this.status === 'failed') this.status = 'idle'
    this.unlock()
    if (!this.context) return
    this[name].gain.setTargetAtTime(value / 100, this.context.currentTime, 0.015)
  }
  play(cue) {
    if (!this.context || document.hidden || !this.settings.effects) return
    const ctx = this.context
    for (const tone of notesForCue(cue)) scheduleTone(ctx, tone, ctx.currentTime, this.effects)
  }
  visibility() {
    if (!this.context) return
    if (document.hidden) void this.context.suspend().catch(() => {})
    else this.unlock()
  }
  dispose() {
    if (!this.context) return
    void this.context.close().catch(() => {})
    this.context = null
  }
}
