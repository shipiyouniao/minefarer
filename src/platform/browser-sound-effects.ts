import type { AudioVoice, SoundCue, SoundEffects } from '../types/audio.js'
import { cuePriority, notesForCue } from '../audio/cues.js'
import { scheduleTone } from './audio-synthesis.js'

/** Owns a lazy audio context; the application remains playable without Web Audio. */
export class BrowserSoundEffects implements SoundEffects {
  private context: AudioContext | null = null
  private readonly voices = new Set<AudioVoice>()
  private active: boolean
  private level = 1
  private mix: GainNode | null = null
  private strike: Promise<AudioBuffer> | null = null
  private readonly samples = new AbortController()

  /** Keep dialog and interaction volumes on one adjustable bus. */
  setLevel(level: number): void {
    this.level = Math.max(0, Math.min(1, level))
    if (this.mix) this.mix.gain.value = this.level
  }
  private disposed = false
  private generation = 0
  private lastStart = -Infinity
  private lastCue: SoundCue = 'tap'

  /** Read the saved preference without creating a context or starting playback. */
  constructor(enabled: boolean) {
    this.active = enabled
  }

  /** Report the user's setting independently of browser autoplay restrictions. */
  get enabled(): boolean {
    return this.active
  }

  /** Request activation synchronously inside a pointer or keyboard gesture. */
  unlock(): void {
    const context = this.contextForGesture()

    if (context && context.state !== 'running') {
      void context.resume().catch(() => {})
    }
  }

  /** Resume if necessary, discarding delayed playback after muting or backgrounding. */
  play(cue: SoundCue): void {
    // Timed speech never creates a context or queues audio behind autoplay restrictions.
    const speech = cue.startsWith('dialogue-')
    const context = speech
      ? this.active && !this.disposed
        ? this.context
        : null
      : this.contextForGesture()
    if (!context || (speech && context.state !== 'running')) return

    const generation = this.generation

    if (context.state === 'running') {
      this.schedule(context, cue)
    } else {
      void context
        .resume()
        .then(() => {
          if (
            generation === this.generation &&
            this.active &&
            !this.disposed &&
            context.state === 'running'
          ) {
            this.schedule(context, cue)
          }
        })
        .catch(() => {})
    }
  }

  /** Align the strike with contact. Cancel delayed decodes and scheduled sources on mute. */
  impact(url: string, rate: number): void {
    if (!this.level || document.hidden) return
    const ctx = this.contextForGesture()
    if (!ctx || ctx.state !== 'running') return
    const generation = this.generation
    const when = ctx.currentTime + 0.25
    this.strike ??= fetch(url, { signal: this.samples.signal })
      .then((r) => r.arrayBuffer())
      .then((bytes) => ctx.decodeAudioData(bytes))
    void this.strike
      .then((buffer) => {
        if (
          this.generation !== generation ||
          !this.active ||
          this.disposed ||
          document.hidden ||
          ctx.currentTime > when ||
          !this.level
        )
          return
        const source = ctx.createBufferSource(),
          envelope = ctx.createGain()
        source.buffer = buffer
        source.playbackRate.value = rate
        envelope.gain.value = 0.68
        source.connect(envelope)
        envelope.connect(this.output(ctx))
        const voice = { oscillator: source, envelope }
        this.voices.add(voice)
        source.addEventListener(
          'ended',
          () => {
            this.voices.delete(voice)
            source.disconnect()
            envelope.disconnect()
          },
          { once: true },
        )
        source.start(when)
      })
      .catch(() => {
        this.strike = null
      })
  }
  /** Muting cancels scheduled notes as well as any pending activation promise. */
  setEnabled(enabled: boolean): void {
    this.active = enabled

    if (!enabled) this.stop()
  }

  /** Fade voices quickly instead of cutting an oscillator at an arbitrary sample. */
  stop(): void {
    this.generation += 1
    this.lastStart = -Infinity

    for (const voice of this.voices) {
      this.release(voice)
    }

    this.voices.clear()
  }

  /** Close the device connection and invalidate every pending continuation. */
  dispose(): void {
    this.stop()
    this.disposed = true
    this.samples.abort()
    this.strike = null

    if (this.context && this.context.state !== 'closed') {
      void this.context.close().catch(() => {})
    }

    this.context = null
    this.mix = null
  }

  /** Create audio only after user input; unsupported or blocked devices are optional. */
  private contextForGesture(): AudioContext | null {
    if (!this.active || this.disposed || typeof AudioContext === 'undefined') return null

    try {
      this.context ??= new AudioContext({ latencyHint: 'interactive' })
      return this.context.state === 'closed' ? null : this.context
    } catch {
      return null
    }
  }

  /** Keep already-playing effects connected to the live effects slider. */
  private output(context: AudioContext): GainNode {
    if (!this.mix) {
      this.mix = context.createGain()
      this.mix.gain.value = this.level
      this.mix.connect(context.destination)
    }
    return this.mix
  }

  /** Bound rapid input and polyphony while keeping the final result audible. */
  private schedule(context: AudioContext, cue: SoundCue): void {
    const terminal = cue === 'win' || cue === 'loss'

    if (!cue.startsWith('dialogue-') && context.currentTime - this.lastStart < 0.035) {
      if (cuePriority(cue) <= cuePriority(this.lastCue)) return

      // An outside menu click can also reveal a cell: its gameplay cue must win.
      this.stop()
    }

    if (terminal) this.stop()

    this.lastStart = context.currentTime
    this.lastCue = cue

    for (const tone of notesForCue(cue)) {
      // Eight quiet voices leave headroom even during rapid flagging.
      if (this.voices.size >= 8) {
        const oldest = this.voices.values().next().value
        if (oldest) this.release(oldest)
      }

      const voice = scheduleTone(context, tone, context.currentTime, this.output(context))

      this.voices.add(voice)
      voice.oscillator.addEventListener('ended', () => this.voices.delete(voice), { once: true })
    }
  }

  /** Cancel future envelopes and let a brief release reach silence before disconnecting. */
  private release(voice: AudioVoice): void {
    const now = this.context?.currentTime ?? 0
    const gain = voice.envelope.gain

    // Some browsers implement Web Audio without cancelAndHoldAtTime.
    if (typeof gain.cancelAndHoldAtTime === 'function') {
      gain.cancelAndHoldAtTime(now)
    } else {
      const level = gain.value

      gain.cancelScheduledValues(now)
      gain.setValueAtTime(level, now)
    }

    gain.linearRampToValueAtTime(0, now + 0.012)
    voice.oscillator.stop(now + 0.015)
    this.voices.delete(voice)
  }
}
