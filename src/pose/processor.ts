import { thresholds as t } from '../config/thresholds'

export type Input = {
  run: boolean
  sprint: boolean
  one_two: boolean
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

export class Processor {
  private last = -Infinity
  private calibrated = false
  private start = -Infinity
  private baseline?: { hip:number; width:number; height:number; offset:number }
  private steps:number[] = []
  private side = 0
  private wings?:number
  private until = { jump:-Infinity, big:-Infinity, jet:-Infinity, pair:-Infinity }
  private previous = idle()
  status = 'Frame shoulders, hips and knees'

  sample(p:readonly Joint[], now:number): Input {
    const [l,r,a,b,h,k,u,v] = [11,12,15,16,23,24,25,26].map(i => p[i])
    const lost = now - this.last > t.frameGap
    if (lost) {
      this.wings = undefined
      this.steps = []
      this.side = 0
      this.previous = idle()
      if (!this.calibrated) this.baseline = undefined
    }
    if (!visible(l) || !visible(r) || !visible(h) || !visible(k)) {
      if (lost) this.status = 'Frame shoulders, hips and knees'
      return this.previous
    }
    this.last = now
    const hip = (h.y+k.y)/2
    const height = hip - (l.y+r.y)/2
    const width = Math.abs(l.x-r.x)
    // Mirror selfie coordinates so leaning toward your left moves left.
    const offset = (h.x+k.x-l.x-r.x)/2
    if (!this.baseline || !this.calibrated) {
      if (Math.min(width,height) < t.minScale) {
        this.baseline = undefined
        this.status = 'Face camera and stand upright'
        return idle()
      }
      if (!this.baseline || Math.abs(hip-this.baseline.hip) > height*t.drift) {
        this.start = now
        this.baseline = {hip,height,width,offset}
      }
      const remaining = t.calibration - (now-this.start)
      if (remaining > 0) {
        this.status = 'Stand still · '+Math.ceil(remaining/1000)+'s'
        return idle()
      }
    }
    this.calibrated = true
    this.status = 'Ready'
    const base = this.baseline
    const rise = (base.hip-hip)/base.height
    const lean = (offset-base.offset)/base.width
    const lane = Math.abs(lean) >= t.lean ? (lean<0 ? -1 : 1)
      : lean*this.previous.lane > t.recenter ? this.previous.lane : 0
    const hands = visible(a) && visible(b)
    const raised = hands && a.y < l.y && b.y < r.y
    const spread = hands && Math.abs(a.x-b.x) > base.width*t.wingspan &&
      Math.max(a.y-l.y,b.y-r.y) < t.wingSlack*base.height
    if (raised || spread) {
      this.wings ??= now
      if (now-this.wings >= t.jetDelay) this.until.jet = now+t.jetGrace
    } else this.wings = undefined

    const duck = -rise > (this.previous.duck ? t.duckRelease : t.duckDrop)
    if (duck) this.until.jump = this.until.big = -Infinity
    if (rise >= t.jumpHipRise) {
      this.until.jump = now+t.jumpHold
      if (raised || rise >= t.bigJumpHipRise) this.until.big = now+t.bigHold
    }

    this.steps = this.steps.filter(time => now-time <= t.cadenceWindow)
    const delta = visible(u) && visible(v) ? (u.y-v.y)/base.height : 0
    const gap = now-(this.steps.at(-1) ?? -Infinity)
    if (Math.abs(delta) >= t.kneeLift && gap >= t.debounce &&
        (gap > t.idle || Math.sign(delta) !== this.side)) {
      if (gap > t.idle) this.steps = []
      if (gap <= t.pairInterval) this.until.pair = now+t.pairHold
      this.steps.push(now)
      this.side = Math.sign(delta)
    }
    const n = this.steps.length
    const run = n >= 2 && now-this.steps[n-1] <= t.idle
    const sprint = run && n >= t.sprintSteps &&
      now-this.steps[n-t.sprintSteps] <= t.sprintInterval*(t.sprintSteps-1)
    return this.previous = {
      run,sprint,lane,duck, jump:now<this.until.jump, big_jump:now<this.until.big,
      jet:now<this.until.jet, one_two:now<this.until.pair
    }
  }
}
