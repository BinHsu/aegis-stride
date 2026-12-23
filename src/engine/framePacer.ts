// All timings in seconds of active play. The floor is a half-step below .7.
export class FramePacer {
  private ceiling: number
  private cooldown = 0
  private slow = 0
  private stable = 0
  frameTime = 1/60
  scale: number
  inferenceHz = 24

  constructor(devicePixelRatio: number) {
    this.ceiling = Math.max(.65, Math.min(1.5, Math.floor(devicePixelRatio*10)/10))
    this.scale = this.ceiling
  }

  step(dt: number) {
    if (!(dt > 0 && dt <= .25)) return
    this.frameTime += (dt - this.frameTime) * .05
    this.cooldown -= dt
    this.slow = this.scale === .65 && this.frameTime > .028 ? this.slow + dt : 0
    this.stable = this.frameTime < .018 ? this.stable + dt : 0
    if (this.cooldown > 0) return

    const before = this.scale
    if (this.slow >= 1 && this.inferenceHz > 12) {
      this.inferenceHz -= 6
      this.slow = 0
    } else if (this.stable >= 1 && this.inferenceHz < 24) {
      this.inferenceHz += 6
      this.stable = 0
    } else if (this.frameTime > .021) {
      this.scale = Math.max(.65, Math.round(this.scale*10 - 1)/10)
    } else if (this.frameTime < .017 && this.inferenceHz === 24) {
      this.scale = Math.min(this.ceiling, (Math.floor(this.scale*10) + 1)/10)
    }
    if (this.scale !== before) this.cooldown = 1
  }
}
