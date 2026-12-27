import type { Input } from '../pose/processor'
import { hazards, type Hazard, type Stage } from '../themes/schema'

export const cruise = 8, topSpeed = 12
// Reserve a five-unit buffer and two seconds to change pose, even
// if a player accelerates to maximum speed immediately after a gate.
export const spacing = (speed: number) => 5 + Math.max(2 * topSpeed, 3 * speed)

export function clears(key: Hazard, input: Input) {
  const feet = input.jet ? 2 : input.big_jump ? 1.6 : input.jump ? 1 : 0
  const head = feet + (input.duck ? 1 : 1.8)
  switch (key) {
    case 'left': return input.lane === -1
    case 'right': return input.lane === 1
    case 'jump': return feet > .75
    case 'big_jump': return feet > 1.35
    case 'duck': return head < 1.2
    default: return input[key]
  }
}

export class Run {
  distance = 0
  speed = 0
  cleared = 0
  combo = 0
  bestCombo = 0
  stumble = 0
  gate = 18
  cue: Hazard = 'jump'
  prompt?: Hazard
  hp = 100
  private lastSide?: Input['strike']
  private previousSide?: Input['strike']
  private grace = 0
  private credit = new Map<Hazard, number>()

  // Weighted round robin keeps even low-weight actions in rotation.
  private advance(stage: Stage) {
    let total = 0, best = -Infinity
    for (const key of hazards) {
      const weight = stage.obstacles[key].weight
      total += weight
      const value = (this.credit.get(key) ?? 0) + weight
      this.credit.set(key, value)
      if (value > best) {
        this.cue = key
        best = value
      }
    }
    this.credit.set(this.cue, best - total)
    this.hp = 100
    this.lastSide = undefined
    this.gate += spacing(this.speed)
    this.prompt = undefined
    this.grace = 0
  }

  tick(dt: number, input: Input, stage: Stage) {
    this.stumble = Math.max(0, this.stumble - dt)
    const target = !input.run ? 0 : this.stumble ? 4 : input.sprint ? topSpeed : cruise
    this.speed += Math.sign(target - this.speed) * Math.min(18 * dt, Math.abs(target - this.speed))
    this.distance += this.speed * dt
    const offset = this.distance - this.gate
    // Consume edges even outside the cue so a held pose cannot score on entry.
    const strike = input.strike !== this.previousSide ? input.strike : undefined
    this.previousSide = input.strike
    const lead = Math.max(11, Math.min(14, this.speed * 1.4))
    if (-offset <= lead) this.prompt = this.cue
    if (this.cue === 'jet' || this.cue === 'one_two') {
      if (!this.prompt) return
      if (this.cue === 'one_two' && strike && strike !== this.lastSide) {
        this.hp -= 50
        this.lastSide = strike
      }
      this.grace = (this.cue === 'jet' ? input.jet : this.hp === 0) ? 1 : 0
    } else {
      // Other obstacles accept a recent attempt at the crossing.
      if (clears(this.cue, input)) this.grace = .42
      else this.grace = Math.max(0, this.grace - dt)
      if (offset < 0) return
    }
    if (!this.grace && offset < 1) return
    if (this.grace) {
      this.cleared++
      this.combo++
      this.bestCombo = Math.max(this.bestCombo, this.combo)
    } else {
      this.combo = 0
      this.stumble = .65
      this.speed *= .5
    }
    this.advance(stage)
  }
}
