import type { Hazard, Stage } from '../themes/schema'

const words: Record<Hazard,string> = {
  jump:'Jump', big_jump:'Big jump', duck:'Duck', left:'Lean left', right:'Lean right',
  sprint:'Sprint', one_two:'One-two', jet:'Glide',
}
const scales = { major:[0,2,4,7,9], minor:[0,3,5,7,10] }
type Channel = 'music' | 'sfx'
type Settings = { muted:boolean; volume:number; music:boolean; voice:boolean; sfx:boolean }

// Keep blocked audio devices and speech services independent of gameplay.
function optional(play:()=>void) {
  try { play() } catch { /* Visual cues remain available. */ }
}

export class RunAudio {
  private ctx?: AudioContext
  private master?: GainNode
  private active = new Map<OscillatorNode,Channel>()
  private settings:Settings = { muted:false, volume:.75, music:true, voice:true, sfx:true }
  private chapter?: Stage
  private prompting = false
  private beat = 0
  private next = 0
  private countdown = ''
  private paused = false
  private finished = false
  private tail?:number

  constructor() {
    optional(()=>{
      const ctx = this.ctx = new AudioContext()
      this.master = ctx.createGain()
      this.master.gain.value = this.settings.volume
      this.master.connect(ctx.destination)
      void ctx.resume().catch(()=>{})
    })
    document.addEventListener('visibilitychange',this.visibility)
    window.addEventListener('pagehide',this.dispose)
  }

  private visibility = () => {
    if (document.hidden) {
      if (this.finished) this.dispose()
      else this.pause(true)
    }
  }

  configure(settings:Settings) {
    const previous = this.settings
    this.settings = settings
    optional(()=>{ if (this.master) this.master.gain.value = settings.volume })
    if (!this.enabled('voice') || previous.volume !== settings.volume) this.cancel()
    for (const channel of ['music','sfx'] as const)
      if (!this.enabled(channel)) this.stop(channel)
  }

  private enabled(key:Channel|'voice') {
    return !this.paused && !this.settings.muted && this.settings.volume > 0 && this.settings[key]
  }

  private cancel() {
    optional(()=>window.speechSynthesis.cancel())
  }

  private stop(channel?:Channel) {
    for (const [osc,kind] of this.active) {
      if (channel && kind !== channel) continue
      optional(()=>osc.disconnect())
      optional(()=>osc.stop())
      this.active.delete(osc)
    }
    if (channel !== 'sfx') this.next = 0
  }

  pause(value:boolean) {
    this.paused = value
    if (value) {
      this.cancel()
      this.stop()
    } else if (this.ctx?.state === 'suspended') optional(()=>void this.ctx?.resume().catch(()=>{}))
  }

  private note(channel:Channel, hz:number, start:number, length:number, level:number, type:OscillatorType) {
    const ctx = this.ctx, master = this.master
    if (!ctx || !master || !this.enabled(channel) || ctx.state !== 'running') return
    optional(()=>{
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = type
      osc.frequency.value = hz
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(level,start+.008)
      gain.gain.exponentialRampToValueAtTime(.0001,start+length)
      osc.connect(gain).connect(master)
      osc.onended = () => this.active.delete(osc)
      this.active.set(osc,channel)
      osc.start(start)
      osc.stop(start+length)
    })
  }

  private chime(notes:number[], gap=.08, length=.3, level=.23) {
    const now = this.ctx?.currentTime ?? 0
    notes.forEach((hz,i)=>this.note('sfx',hz,now+i*gap,length,level,'sine'))
  }

  calibrate(status:string) {
    if (this.finished || this.paused || status === this.countdown) return
    this.countdown = status
    this.chapter = undefined
    this.cancel()
    this.stop()
    if (status.endsWith('2s')) this.chime([392,494])
    if (status.endsWith('1s')) this.chime([494,659])
  }

  private cue(stage:Stage, hazard:Hazard) {
    this.chime([stage.obstacles[hazard].cue],0,.14)
    if (!this.enabled('voice')) return
    optional(()=>{
      const speech = window.speechSynthesis
      // An unspecified voice can silently select an online service.
      const voice = speech.getVoices().find(v=>v.localService && /^en(-|$)/i.test(v.lang))
      if (!voice) return
      const line = new SpeechSynthesisUtterance(words[hazard])
      line.voice = voice
      line.lang = voice.lang
      line.volume = this.settings.volume
      line.rate = 1.2
      speech.cancel()
      speech.speak(line)
    })
  }

  update(stage:Stage, index:number, prompt:Hazard|undefined, crossed:boolean, combo:number) {
    if (this.finished || this.paused) return
    if (stage !== this.chapter) {
      this.stop('music')
      this.chapter = stage
      this.countdown = ''
      this.beat = 0
    }
    this.groove(stage,index)
    if (!crossed && prompt && !this.prompting) this.cue(stage,prompt)
    this.prompting = !!prompt && !crossed
    if (crossed) {
      if (this.enabled('voice')) this.cancel()
      if (!combo) this.chime([155,95],.055,.26)
      else if (combo % 5 === 0) this.chime([523,659,784,1047,1319],.08,.35,.4)
      else this.chime([880,1320,1760],.065,.32,.44)
    }
  }

  // Schedule eighth notes on the audio clock. Skip missed beats after a frame stall.
  private groove(stage:Stage, index:number) {
    if (!this.enabled('music') || this.ctx?.state !== 'running') return
    const now = this.ctx.currentTime
    const forest = stage.backdrop === 'forest'
    const step = 30 / (stage.music?.bpm ?? (forest ? 92 : 120) + index*4)
    const scale = scales[stage.music?.scale ?? (forest ? 'minor' : 'major')]
    const root = (forest ? 147 : 110) * 2 ** ([0,5,-2,3][index%4]/12)
    this.next = Math.max(now,this.next)
    while (this.next < now+.12) {
      const pulse = this.beat++ % 8
      const degree = (forest ? [0,2,4,1,3,1,4,2] : [0,3,2,4,1,2,0,3])[pulse]
      const hz = root * 2 ** (scale[(degree+index)%scale.length]/12)
      if (pulse % 4 === 0 || (!forest && pulse === 3))
        this.note('music',root*.5,this.next,step*2,.14,'sine')
      if (pulse !== (forest ? 5 : 2))
        this.note('music',hz*2,this.next,step*(forest ? 1.9 : .82),.09,forest ? 'sine' : 'triangle')
      this.next += step
    }
  }

  finish(celebrate:boolean) {
    if (this.finished) return
    this.finished = true
    this.cancel()
    this.stop()
    if (!celebrate || !this.enabled('sfx') || this.ctx?.state !== 'running') return this.dispose()
    this.chime([392,523,659,784,1047],.11,.45)
    this.tail = window.setTimeout(this.dispose,950)
  }

  dispose = () => {
    this.finished = true
    document.removeEventListener('visibilitychange',this.visibility)
    window.removeEventListener('pagehide',this.dispose)
    window.clearTimeout(this.tail)
    this.stop()
    optional(()=>void this.ctx?.close().catch(()=>{}))
    this.ctx = undefined
  }
}
