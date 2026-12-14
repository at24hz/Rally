import type { Effect } from './game'

export class AudioFX {
  ctx?: AudioContext
  master?: GainNode
  motor?: GainNode
  oscillator?: OscillatorNode
  enabled = true
  init() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      this.master = c.createGain()
      this.master.connect(c.destination)
      this.motor = c.createGain()
      this.motor.gain.value = 0
      this.motor.connect(this.master)
      this.oscillator = c.createOscillator()
      this.oscillator.type = 'triangle'
      this.oscillator.connect(this.motor)
      this.oscillator.start()
    }
    void this.ctx.resume().catch(() => {})
  }
  toggle() {
    this.enabled = !this.enabled
    this.init()
    if (this.master) this.master.gain.value = Number(this.enabled)
    if (this.enabled) this.sound('flag')
  }
  engine(playing: boolean, time = 0) {
    if (!this.motor || !this.oscillator || !this.ctx) return
    this.motor.gain.setTargetAtTime(playing ? 0.065 : 0, this.ctx.currentTime, 0.045)
    this.oscillator.frequency.value = 76 + Math.sin(time * 2) * 7 + Math.sin(time * 24) * 1.6
  }
  sound(name: Effect) {
    const c = this.ctx
    if (!c || !this.enabled) return
    const notes = {
      flag: [740, 1108],
      clear: [523, 659, 784, 1046],
      crash: [118, 70],
      stun: [380, 520],
      smoke: [200],
      low: [280, 280],
    }[name]
    notes.forEach((f, i) => {
      const noise = name === 'smoke' || name === 'crash'
      const t = c.currentTime + i * 0.1,
        len = noise ? 0.47 : 0.18
      const g = c.createGain()
      if (noise) {
        const buf = c.createBuffer(1, Math.ceil(len * c.sampleRate), c.sampleRate),
          data = buf.getChannelData(0)
        for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1
        const src = c.createBufferSource(),
          filter = c.createBiquadFilter()
        src.buffer = buf
        filter.type = 'lowpass'
        filter.frequency.value = f * (name === 'smoke' ? 14 : 4)
        src.connect(filter)
        filter.connect(g)
        src.start(t)
      } else {
        const osc = c.createOscillator()
        osc.frequency.value = f
        osc.connect(g)
        osc.start(t)
        osc.stop(t + len)
      }
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(noise ? 0.38 : 0.13, t + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, t + len)
      g.connect(this.master!)
    })
  }
}
