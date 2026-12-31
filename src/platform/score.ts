import type { ScoreName, ScorePart, Soundtrack, SoundEffects } from '../types/audio.js'
import type { FieldFrame, FieldSettings } from '../types/field.js'

const duration = { woodland: 40, reedbank: 30, battle: 48, percussion: 12 }
const offset = { woodland: 0.24, reedbank: 0.25, battle: 0.25, percussion: 0.25 }

/** One music clock per application. Screens supply frames and their own effects bus. */
export class Score {
  private bank: Soundtrack | null = null
  private name: ScoreName = 'woodland'
  private tension = false
  private active: ScorePart | null = null
  private previous: FieldFrame | undefined
  private context: AudioContext | null = null
  private level: GainNode | null = null
  private loading = 0
  private volume = 0
  private readonly signal: AbortSignal
  private readonly buffers = new Map<string, Promise<AudioBuffer>>()
  /** Keep the audio device alive across navigation, including Back and Forward. */
  constructor(signal: AbortSignal) {
    this.signal = signal
    for (const event of ['pointerdown', 'pointerup', 'keydown', 'click'])
      document.addEventListener(event, this.start, { capture: true, signal })
    document.addEventListener('visibilitychange', this.visibility, { signal })
    signal.addEventListener(
      'abort',
      () => {
        this.loading++
        this.buffers.clear()
        void this.context?.close().catch(() => {})
        this.active = null
        this.context = null
      },
      { once: true },
    )
  }
  /** The URLs come from the lazy field module, even on a nested Pages deployment. */
  bind(bank: Soundtrack): void {
    if (this.signal.aborted || this.bank === bank) return
    this.bank = bank
    if (this.context) void this.play()
    else this.start()
  }
  /** Set gains without moving either playhead. */
  configure(settings: FieldSettings): void {
    const resume = this.volume === 0 && settings.music > 0
    this.volume = settings.music / 100
    if (resume && this.context && this.active?.name !== this.name) void this.play()
    if (this.context) this.level?.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.03)
  }
  /** Try autoplay when permitted, otherwise unlock the same clock on the first gesture. */
  readonly start = (): void => {
    if (document.hidden || this.signal.aborted || !window.AudioContext) return
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
      return
    }
    if (!this.volume) return
    try {
      const ctx = (this.context = new AudioContext())
      const level = (this.level = ctx.createGain())
      level.gain.value = this.volume
      level.connect(ctx.destination)
      if (this.bank) void this.play()
    } catch {
      /* Audio may be disabled in embedded browsers. */
    }
  }
  /** Background tabs preserve the relative offsets of both loops. */
  readonly visibility = (): void => {
    if (document.hidden) void this.context?.suspend().catch(() => {})
    else this.start()
  }
  /** Decode at most one copy of a sample in each session. */
  private buffer(ctx: AudioContext, url: string): Promise<AudioBuffer> {
    let pending = this.buffers.get(url)
    if (!pending) {
      pending = fetch(url, { signal: this.signal })
        .then((r) => r.arrayBuffer())
        .then((bytes) => ctx.decodeAudioData(bytes))
      this.buffers.set(url, pending)
    }
    return pending
  }
  /** Use the sound device as the judge. A silent game still freezes on tab changes. */
  async fishClock(signal: AbortSignal): Promise<import('../types/pastimes.js').SongClock> {
    this.start()
    const ctx = this.context,
      bus = this.level
    if (ctx && bus && this.bank && this.volume) {
      const sample = await this.buffer(ctx, this.bank.float).catch(() => null)
      if (sample && !signal.aborted && !this.signal.aborted && ctx.state === 'running') {
        this.loading++
        const ambient = this.active?.bus.gain,
          now = ctx.currentTime,
          when = now + 0.07
        ambient?.cancelScheduledValues(now)
        ambient?.setTargetAtTime(0, now, 0.025)
        const src = ctx.createBufferSource()
        src.buffer = sample
        src.loop = true
        src.loopStart = 0.25
        src.loopEnd = 32.25
        src.connect(bus)
        src.start(when, src.loopStart)
        let closed = false
        /** Reopen the scene mix only once, including cancellation during a struggle. */
        const stop = (): void => {
          if (closed) return
          closed = true
          signal.removeEventListener('abort', stop)
          src.stop()
          src.disconnect()
          if (this.signal.aborted) return
          if (this.active?.name === this.name) ambient?.setTargetAtTime(1, ctx.currentTime, 0.1)
          else void this.play()
        }
        signal.addEventListener('abort', stop, { once: true })
        return { elapsed: () => Math.max(0, (ctx.currentTime - when) * 1000), stop }
      }
    }
    let base = performance.now(),
      paused = document.hidden ? base : null
    /** Subtract only time actually spent in the background. */
    const visibility = (): void => {
      if (document.hidden) paused ??= performance.now()
      else if (paused !== null) {
        base += performance.now() - paused
        paused = null
      }
    }
    document.addEventListener('visibilitychange', visibility, { signal })
    return {
      elapsed: () => (paused ?? performance.now()) - base,
      stop: () => document.removeEventListener('visibilitychange', visibility),
    }
  }
  /** Resolve a new cue first. Old requests cannot displace a newer selection. */
  private async play(): Promise<void> {
    const ctx = this.context,
      bank = this.bank,
      bus = this.level,
      name = this.name
    const ticket = ++this.loading
    if (!ctx || !bank || !bus || !this.volume) return
    try {
      const [melody, percussion] = await Promise.all([
        this.buffer(ctx, bank[name]),
        name === 'battle' ? this.buffer(ctx, bank.percussion).catch(() => null) : null,
      ])
      if (!this.volume || this.signal.aborted || ticket !== this.loading) return
      const when = ctx.currentTime + 0.035
      const group = ctx.createGain()
      group.connect(bus)
      group.gain.setValueAtTime(0, when)
      group.gain.linearRampToValueAtTime(1, when + 0.42)
      const voices: AudioBufferSourceNode[] = []
      /** Start the 12-second accent and the 48-second main stem on exactly the same sample. */
      const voice = (id: keyof typeof duration, buffer: AudioBuffer | null): GainNode => {
        const output = ctx.createGain()
        output.connect(group)
        if (!buffer) return output
        const src = ctx.createBufferSource()
        src.buffer = buffer
        src.loop = true
        src.loopStart = offset[id]
        src.loopEnd = offset[id] + duration[id]
        src.connect(output)
        src.start(when, src.loopStart)
        voices.push(src)
        return output
      }
      const old = this.active
      this.active = {
        name,
        bus: group,
        melody: voice(name, melody),
        accent: voice('percussion', percussion),
        voices,
      }
      this.active.accent.gain.value = this.tension ? 0.82 : 0
      this.active.melody.gain.value = this.tension ? 0.84 : 1
      if (old) {
        old.bus.gain.cancelScheduledValues(ctx.currentTime)
        old.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.112)
        for (const src of old.voices) src.stop(when + 0.65)
      }
    } catch {
      /* A missing soundtrack never prevents play or saves. */
    }
  }
  /** Forget the previous scene's contacts. A menu has no battle or regional override. */
  leaveField(): void {
    this.previous = undefined
    this.select('woodland', false)
  }
  /** Use the same mix for wild battles and guardian fights. Plain redraws never replay a hit. */
  project(frame: FieldFrame, sounds: SoundEffects): void {
    const old = this.previous,
      foe = frame.battle,
      hunt = frame.world?.hunt
    this.previous = frame
    const fighting = foe
      ? foe.shot !== 'victory' && foe.life > 0
      : !!hunt && hunt.hp > 0 && hunt.life > 0
    const name = fighting ? 'battle' : (frame.region ?? 'woodland')
    const tension =
      name === 'battle' &&
      (foe ? foe.life * 3 <= foe.maxLife : !!hunt && hunt.life * 3 <= hunt.maxLife)
    if (old?.id === frame.id && this.bank) {
      if (
        foe &&
        old.battle &&
        !foe.shot &&
        ((foe.health < old.battle.health && foe.phase === old.battle.phase) ||
          foe.life < old.battle.life)
      )
        sounds.impact?.(this.bank.impact, foe.life < old.battle.life ? 0.79 : 1.05)
      else if (
        hunt &&
        old.world?.hunt &&
        (hunt.life < old.world.hunt.life ||
          (hunt.hp < old.world.hunt.hp && hunt.enemy === old.world.hunt.enemy))
      )
        sounds.impact?.(this.bank.impact, 1.2)
    }
    this.select(name, tension)
  }
  /** Keep a playing or still-decoding loop intact when the next screen uses the same cue. */
  private select(name: ScoreName, tension: boolean): void {
    if (name !== this.name) {
      this.name = name
      this.tension = tension
      if (this.context) void this.play()
    } else if (tension !== this.tension) {
      this.tension = tension
      if (this.context && this.active?.name === name) {
        const now = this.context.currentTime
        this.active.accent.gain.setTargetAtTime(tension ? 0.82 : 0, now, 0.12)
        this.active.melody.gain.setTargetAtTime(tension ? 0.84 : 1, now, 0.12)
      }
    }
  }
}
