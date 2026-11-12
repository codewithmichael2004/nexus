/**
 * Fully procedural audio — ambient pad, weather beds and interaction effects
 * are synthesised with the Web Audio API, so there are no files to load.
 * Every entry point is defensive: if audio is unavailable the experience
 * continues silently.
 */
export type SfxName =
  | 'click'
  | 'hover'
  | 'teleport'
  | 'discovery'
  | 'pulse'
  | 'chime'
  | 'shutter'
  | 'toggle'
  | 'whale'
  | 'error'
  | 'thunder'

class AudioEngine {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private sfxBus!: GainNode
  private padGain!: GainNode
  private shimmerGain!: GainNode
  private rainGain!: GainNode
  private windGain!: GainNode
  private noise!: AudioBuffer
  private muted = false
  private volume = 0.7
  private lastHover = 0
  failed = false

  get started() {
    return this.ctx !== null
  }

  /** Must be called from a user gesture (the ENTER WORLD button). */
  async start() {
    if (this.ctx || this.failed) return
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) throw new Error('Web Audio not supported')
      const ctx = new Ctor()
      this.ctx = ctx
      this.master = ctx.createGain()
      this.master.gain.value = 0
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -16
      comp.ratio.value = 3
      this.master.connect(comp).connect(ctx.destination)
      this.sfxBus = ctx.createGain()
      this.sfxBus.gain.value = 0.8
      this.sfxBus.connect(this.master)

      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

      this.buildPad()
      this.buildWeather()
      await ctx.resume()
      this.applyMaster(true)
    } catch (err) {
      console.warn('Audio unavailable:', err)
      this.failed = true
      this.ctx = null
    }
  }

  private buildPad() {
    const ctx = this.ctx!
    const reverb = this.makeReverb(4.5)
    const reverbGain = ctx.createGain()
    reverbGain.gain.value = 0.55
    reverb.connect(reverbGain).connect(this.master)

    this.padGain = ctx.createGain()
    this.padGain.gain.value = 0.05
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 700
    filter.Q.value = 0.6
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.045
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 380
    lfo.connect(lfoGain).connect(filter.frequency)
    lfo.start()
    filter.connect(this.padGain)
    this.padGain.connect(this.master)
    this.padGain.connect(reverb)

    // D minor add9 voicing — calm, slightly mysterious
    const notes = [73.42, 110, 146.83, 174.61, 220, 329.63]
    notes.forEach((f, i) => {
      for (const detune of [-6, 6]) {
        const o = ctx.createOscillator()
        o.type = i < 2 ? 'sine' : 'triangle'
        o.frequency.value = f
        o.detune.value = detune
        const g = ctx.createGain()
        g.gain.value = i < 2 ? 0.5 : 0.22
        // slow independent swells
        const sw = ctx.createOscillator()
        sw.frequency.value = 0.03 + i * 0.011
        const swg = ctx.createGain()
        swg.gain.value = g.gain.value * 0.6
        sw.connect(swg).connect(g.gain)
        sw.start()
        o.connect(g).connect(filter)
        o.start()
      }
    })

    // High shimmer that blooms at night
    this.shimmerGain = ctx.createGain()
    this.shimmerGain.gain.value = 0
    this.shimmerGain.connect(reverb)
    this.shimmerGain.connect(this.master)
    ;[880, 1318.5, 1760].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.value = 0
      const trem = ctx.createOscillator()
      trem.frequency.value = 0.07 + i * 0.05
      const tg = ctx.createGain()
      tg.gain.value = 0.012
      trem.connect(tg).connect(g.gain)
      trem.start()
      o.connect(g).connect(this.shimmerGain)
      o.start()
    })
  }

  private buildWeather() {
    const ctx = this.ctx!
    // Rain: filtered broadband noise
    const rain = ctx.createBufferSource()
    rain.buffer = this.noise
    rain.loop = true
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 900
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 7000
    this.rainGain = ctx.createGain()
    this.rainGain.gain.value = 0
    rain.connect(hp).connect(lp).connect(this.rainGain).connect(this.master)
    rain.start()

    // Wind: swept band-pass noise
    const wind = ctx.createBufferSource()
    wind.buffer = this.noise
    wind.loop = true
    wind.playbackRate.value = 0.5
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 420
    bp.Q.value = 0.8
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.08
    const lg = ctx.createGain()
    lg.gain.value = 220
    lfo.connect(lg).connect(bp.frequency)
    lfo.start()
    this.windGain = ctx.createGain()
    this.windGain.gain.value = 0.02
    wind.connect(bp).connect(this.windGain).connect(this.master)
    wind.start()
  }

  private makeReverb(seconds: number) {
    const ctx = this.ctx!
    const len = Math.floor(ctx.sampleRate * seconds)
    const ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
    }
    const conv = ctx.createConvolver()
    conv.buffer = ir
    return conv
  }

  private applyMaster(fadeIn = false) {
    if (!this.ctx) return
    const target = this.muted ? 0 : this.volume
    this.master.gain.cancelScheduledValues(this.ctx.currentTime)
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, fadeIn ? 1.2 : 0.15)
  }

  setMuted(muted: boolean) {
    this.muted = muted
    this.applyMaster()
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v))
    this.applyMaster()
  }

  setEnvironment(o: { night: boolean; weather: 'clear' | 'rain' | 'fog' | 'snow' }) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.rainGain.gain.setTargetAtTime(o.weather === 'rain' ? 0.22 : 0, t, 1.2)
    this.windGain.gain.setTargetAtTime(o.weather === 'snow' ? 0.14 : o.weather === 'fog' ? 0.09 : 0.025, t, 1.5)
    this.shimmerGain.gain.setTargetAtTime(o.night ? 1 : 0.15, t, 2)
    this.padGain.gain.setTargetAtTime(o.night ? 0.065 : 0.05, t, 2)
  }

  sfx(name: SfxName) {
    const ctx = this.ctx
    if (!ctx || this.muted) return
    try {
      const t = ctx.currentTime
      switch (name) {
        case 'hover': {
          if (performance.now() - this.lastHover < 120) return
          this.lastHover = performance.now()
          this.tone(1800, 0.04, 0.025, 'sine', 2400)
          break
        }
        case 'click':
          this.tone(880, 0.09, 0.08, 'sine', 440)
          break
        case 'toggle':
          this.tone(520, 0.12, 0.07, 'triangle', 780)
          this.tone(780, 0.14, 0.04, 'sine', 1040, 0.05)
          break
        case 'chime':
          ;[1046.5, 1318.5, 1568, 2093].forEach((f, i) => this.tone(f, 1.6, 0.06, 'sine', f, i * 0.07))
          break
        case 'pulse': {
          this.tone(110, 0.9, 0.35, 'sine', 42)
          this.noiseBurst(0.5, 0.08, 1200, 'lowpass')
          break
        }
        case 'teleport': {
          const o = ctx.createOscillator()
          const g = ctx.createGain()
          o.type = 'sawtooth'
          o.frequency.setValueAtTime(120, t)
          o.frequency.exponentialRampToValueAtTime(1600, t + 1.4)
          const f = ctx.createBiquadFilter()
          f.type = 'lowpass'
          f.frequency.setValueAtTime(400, t)
          f.frequency.exponentialRampToValueAtTime(5000, t + 1.4)
          g.gain.setValueAtTime(0.0001, t)
          g.gain.exponentialRampToValueAtTime(0.12, t + 0.4)
          g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2)
          o.connect(f).connect(g).connect(this.sfxBus)
          o.start(t)
          o.stop(t + 2.3)
          this.noiseBurst(2.2, 0.12, 2500, 'bandpass')
          break
        }
        case 'discovery':
          ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 1.4, 0.09, 'triangle', f, i * 0.09))
          break
        case 'shutter':
          this.noiseBurst(0.08, 0.3, 4000, 'highpass')
          this.noiseBurst(0.06, 0.25, 3000, 'highpass', 0.1)
          break
        case 'whale': {
          const o = ctx.createOscillator()
          const g = ctx.createGain()
          o.type = 'sine'
          o.frequency.setValueAtTime(140, t)
          o.frequency.linearRampToValueAtTime(260, t + 1.2)
          o.frequency.linearRampToValueAtTime(90, t + 3.4)
          g.gain.setValueAtTime(0.0001, t)
          g.gain.exponentialRampToValueAtTime(0.25, t + 0.6)
          g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8)
          o.connect(g).connect(this.sfxBus)
          o.start(t)
          o.stop(t + 4)
          break
        }
        case 'thunder':
          this.noiseBurst(3.2, 0.5, 180, 'lowpass', 0.3 + Math.random() * 0.8)
          break
        case 'error':
          this.tone(220, 0.25, 0.08, 'square', 160)
          break
      }
    } catch (err) {
      console.warn('sfx failed', err)
    }
  }

  private tone(freq: number, dur: number, gain: number, type: OscillatorType, endFreq: number, delay = 0) {
    const ctx = this.ctx!
    const t = ctx.currentTime + delay
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(this.sfxBus)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  private noiseBurst(dur: number, gain: number, freq: number, type: BiquadFilterType, delay = 0) {
    const ctx = this.ctx!
    const t = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(this.sfxBus)
    src.start(t)
    src.stop(t + dur + 0.05)
  }
}

export const audio = new AudioEngine()
