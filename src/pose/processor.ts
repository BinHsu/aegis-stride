import { thresholds as t } from '../config/thresholds'

export type Input = {
  run: boolean
  sprint: boolean
  one_two: boolean
  strike?: -1 | 1
  jump: boolean
  big_jump: boolean
  jet: boolean
  duck: boolean
  lane: -1 | 0 | 1
}
export const idle = (): Input => ({
  run:false, sprint:false, one_two:false, jump:false, big_jump:false,
  jet:false, duck:false, lane:0
})

export type Joint = { x:number; y:number; visibility?:number }
export function visible(p?:Joint): p is Joint {
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
    (p.visibility ?? 1) >= t.visibility
}

export type Mode = 'standing' | 'seated'

function inFrame(p:Joint, margin = 0) {
  return visible(p) && p.x >= margin && p.x <= 1-margin && p.y >= margin && p.y <= 1-margin
}

export class Processor {
  private readonly seated:boolean
  private readonly framing:string
  private count = 0
  private anchor = 0
  private lowered = -Infinity
  private last = -Infinity
  private calibrated = false
  private start = -Infinity
  private baseline?: { hip:number; width:number; height:number; offset:number }
  private steps:number[] = []
  private side = 0
  private lifted = 0
  private arms = false
  private hadKnees = true
  private wings?:number
  private until = { jump:-Infinity, big:-Infinity, jet:-Infinity, pair:-Infinity }
  private previous = idle()
  status:string
  hint = ''

  constructor(mode:Mode = 'standing') {
    this.seated = mode === 'seated'
    this.status = this.framing = this.seated ? 'Frame shoulders and wrists' : 'Frame shoulders, hips and knees'
  }

  private resetCadence() {
    this.steps = []
    this.side = this.lifted = 0
    this.until.pair = -Infinity
  }

  sample(p:readonly Joint[], now:number): Input {
    const [l,r,a,b,h,k,u,v] = [11,12,15,16,23,24,25,26].map(i => p[i])
    const lost = now - this.last > t.frameGap
    if (lost) {
      this.wings = undefined
      this.lowered = -Infinity
      this.hint = ''
      this.hadKnees = true
      this.resetCadence()
      this.previous = idle()
      if (!this.calibrated) this.baseline = undefined
    }
    const required = this.seated ? [l,r,a,b] : [l,r,h,k]
    if (!required.every(visible)) {
      if (lost) this.status = this.framing
      return this.previous
    }
    this.last = now
    const shoulders = (l.y+r.y)/2
    const width = Math.abs(l.x-r.x)
    // In seated mode the shoulder midpoint replaces the hip reference.
    const hip = this.seated ? shoulders : (h.y+k.y)/2
    const height = this.seated ? width : hip-shoulders
    // Mirror selfie coordinates so leaning toward your left moves left.
    const offset = ((this.seated ? 0 : h.x+k.x)-l.x-r.x)/2
    if (!this.baseline || !this.calibrated) {
      const close = Math.max(width,height) > t.maxScale ||
        required.some(joint => !inFrame(joint,t.edgeMargin))
      if (close || Math.min(width,height) < t.minScale) {
        this.baseline = undefined
        this.status = close ? 'Step back — too close' : 'Step closer and face camera'
        return idle()
      }
      // Keep drift relative to the start so gradual motion cannot chase the mean.
      if (!this.baseline || Math.abs(hip-this.anchor) > height*t.drift) {
        this.start = now
        this.anchor = hip
        this.count = 1
        this.baseline = {hip,height,width,offset}
      } else {
        const base = this.baseline
        this.count++
        base.hip += (hip-base.hip)/this.count
        base.height += (height-base.height)/this.count
        base.width += (width-base.width)/this.count
        base.offset += (offset-base.offset)/this.count
      }
      const remaining = t.calibration - (now-this.start)
      if (remaining > 0) {
        this.status = (this.seated ? 'Sit still · ' : 'Stand still · ')+Math.ceil(remaining/1000)+'s'
        return idle()
      }
    }
    this.calibrated = true
    this.status = 'Ready'
    const knees = inFrame(u) && inFrame(v)
    this.hint = !this.seated && !knees ? 'Step back to show knees or pump arms to run' : ''
    const base = this.baseline
    const rise = (base.hip-hip)/base.height
    const lean = (offset-base.offset)/base.width
    const lane = Math.abs(lean) >= t.lean ? (lean<0 ? -1 : 1)
      : lean*this.previous.lane > t.recenter ? this.previous.lane : 0
    const hands = visible(a) && visible(b)
    const raised = hands && a.y < l.y && b.y < r.y
    const spread = hands && Math.abs(a.x-b.x) > base.width*t.wingspan &&
      Math.max(a.y-l.y,b.y-r.y) < t.wingSlack*base.height
    const horizontal = hands && Math.abs(a.y-l.y) <= t.wingSlack*base.width &&
      Math.abs(b.y-r.y) <= t.wingSlack*base.width
    const glide = this.seated ? horizontal && Math.abs(a.x-b.x) > base.width*t.seatedSpan
      : raised || spread
    if (glide) {
      this.wings ??= now
      if (now-this.wings >= t.jetDelay) this.until.jet = now+t.jetGrace
    } else this.wings = undefined

    const drop = this.seated ? t.shoulderDip : t.duckDrop
    const duck = -rise > (this.previous.duck ? t.duckRelease : drop)
    if (duck) this.until.jump = this.until.big = -Infinity
    else if (this.seated) {
      const reach = Math.min(l.y-a.y,r.y-b.y)/base.width
      if (reach <= 0) this.lowered = now
      if (reach >= t.highReach || (reach >= t.wristRaise && now-this.lowered <= t.quickRaise)) {
        this.until.jump = now+t.jumpHold
        if (reach >= t.highReach) this.until.big = now+t.bigHold
        this.lowered = -Infinity
      }
    } else if (rise >= t.jumpHipRise) {
      this.until.jump = now+t.jumpHold
      if (raised || rise >= t.bigJumpHipRise) this.until.big = now+t.bigHold
    }

    // Fall back immediately, but require two consecutive sightings to return to knees.
    const arms = this.seated || !knees || !this.hadKnees
    this.hadKnees = knees
    if (arms !== this.arms) {
      this.resetCadence()
      this.arms = arms
    }
    this.steps = this.steps.filter(time => now-time <= t.cadenceWindow)
    const delta = !arms ? (u.y-v.y)/base.height :
      inFrame(a) && inFrame(b) ? (a.y-b.y)/base.width : 0
    const lift = arms ? t.pumpLift : t.kneeLift
    const gap = now-(this.steps.at(-1) ?? -Infinity)
    let strike: Input['strike']
    if (Math.abs(delta) >= lift && gap >= t.debounce &&
        (gap > t.idle || Math.sign(delta) !== this.side)) {
      if (gap > t.idle) this.steps = []
      if (gap <= t.pairInterval) this.until.pair = now+t.pairHold
      this.steps.push(now)
      this.side = delta > 0 ? 1 : -1
      if (this.side !== this.lifted) strike = this.side as -1|1
    }
    this.lifted = Math.abs(delta) >= lift ? Math.sign(delta) : 0
    const n = this.steps.length
    const run = n >= 2 && now-this.steps[n-1] <= t.idle
    const sprint = run && n >= t.sprintSteps &&
      now-this.steps[n-t.sprintSteps] <= t.sprintInterval*(t.sprintSteps-1)
    return this.previous = {
      ...(strike ? {strike} : {}),
      run,sprint,lane,duck, jump:now<this.until.jump, big_jump:now<this.until.big,
      jet:now<this.until.jet, one_two:now<this.until.pair
    }
  }
}
