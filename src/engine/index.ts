import * as T from 'three'
import type { Input } from '../pose/processor'
import type { Stage, ThemePack } from '../themes/schema'
import { boulevard, loopLength, obstacle, release } from './meshBuilder'
import { FramePacer } from './framePacer'
import { Run } from './simulation'

const assets = import.meta.glob<string>('../../themes/local/*/*.glb', {
  eager: true, query: '?inline', import: 'default',
})

export class World {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(72, 1, .04, 100)
  private light = new T.HemisphereLight(0xffffff, 0xaabbff)
  private sky = new T.Color()
  private fog = new T.Fog(0, 9, 78)
  private road = new T.Group()
  private ahead = new T.Group()
  private barrier = new T.Group()
  private stage?: Stage
  private run = new Run()
  private success = 0
  private cueDelay = 0
  private velocity = 0
  private pacer = new FramePacer(devicePixelRatio)
  private muted = false
  private lines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({
    color: 0xffffff, transparent: true, opacity: .35,
  }))

  constructor(private canvas: HTMLCanvasElement, private pack: ThemePack, private reduced: boolean, private audio?: AudioContext) {
    this.renderer = new T.WebGLRenderer({canvas, powerPreference:'high-performance'})
    this.scene.background = this.sky
    this.scene.fog = this.fog
    this.camera.position.y = 1.65
    this.camera.rotation.x = -.12
    this.scene.add(this.camera, this.light)
    const points = []
    for (let i = 0; i < 36; i++) {
      const x = Math.cos(i * Math.PI / 18), y = Math.sin(i * Math.PI / 18)
      points.push(x,y,-1, x,y,-1.25)
    }
    this.lines.geometry.setAttribute('position', new T.Float32BufferAttribute(points,3))
    this.camera.add(this.lines)
  }

  private tone(hz: number) {
    const ctx = this.audio
    if (!ctx || this.muted) return
    const oscillator = ctx.createOscillator(), gain = ctx.createGain()
    oscillator.frequency.value = hz
    gain.gain.value = .07
    gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .25)
    oscillator.connect(gain).connect(ctx.destination)
    oscillator.start()
    oscillator.stop(ctx.currentTime + .26)
  }

  setMuted(muted: boolean) {
    this.muted = muted
  }

  private resize(scale: number) {
    const width = Math.max(1, Math.round(this.canvas.clientWidth * scale))
    const height = Math.max(1, Math.round(this.canvas.clientHeight * scale))
    if (width !== this.canvas.width || height !== this.canvas.height)
      this.renderer.setSize(width, height, false)
    this.camera.aspect = width/height
    this.lines.scale.x = width/height
  }

  update(dt: number, input: Input, elapsedFraction: number) {
    const spike = dt > .25
    dt = Math.max(0, Math.min(.1, dt))
    if (!spike) this.pacer.step(dt)
    const { scale, inferenceHz } = this.pacer
    this.resize(scale)
    const run = this.run
    let stage = this.pack.stages[0]
    for (const chapter of this.pack.stages) if (chapter.start <= elapsedFraction) stage = chapter
    const asset = (name?: string) => name ? assets[`../../themes/local/${this.pack.id}/${name}`] : undefined
    const changed = stage !== this.stage
    const blend = this.stage ? 1 - Math.exp(-3*dt) : 1
    this.sky.lerp(new T.Color(stage.sky), blend)
    this.fog.color.lerp(new T.Color(stage.fog), blend)
    this.light.intensity += (stage.light - this.light.intensity) * blend
    if (changed) {
      this.stage = stage
      release(this.road)
      release(this.ahead)
      this.road = boulevard(stage, asset(stage.props.glb))
      this.ahead = boulevard(stage, asset(stage.props.glb))
      this.scene.add(this.road, this.ahead)
    }
    const gate = run.gate
    run.tick(dt, input, stage)
    this.success = Math.max(0, this.success - dt)
    if (gate !== run.gate && !run.stumble) this.success = .55
    if (changed || gate !== run.gate) {
      release(this.barrier)
      this.barrier = obstacle(stage, run.cue, asset(stage.obstacles[run.cue].recipe.glb))
      this.scene.add(this.barrier)
      if (gate !== run.gate) {
        this.tone(run.stumble ? 95 : 880)
        this.cueDelay = .3
      } else {
        this.cueDelay = 0
        this.tone(stage.obstacles[run.cue].cue)
      }
    } else if (this.cueDelay > 0) {
      this.cueDelay -= dt
      if (this.cueDelay <= 0) this.tone(stage.obstacles[run.cue].cue)
    }
    this.road.position.z = run.distance % loopLength
    this.ahead.position.z = this.road.position.z - loopLength
    this.barrier.position.z = run.distance - run.gate

    const camera = this.camera
    const motion = this.reduced ? 0 : 1
    const rise = input.jet ? 2 : input.big_jump ? 1.65 : input.jump ? .96 : input.duck ? -.93 : 0
    const bob = Math.sin(run.distance * 2) * run.speed * .004 * motion
    const target = 1.65 + rise + bob
    // Exact critically damped spring step, stable at low frame rates.
    const offset = camera.position.y - target
    const decay = Math.exp(-25 * dt)
    const impulse = (this.velocity + 25 * offset) * dt
    camera.position.y = target + (offset + impulse) * decay
    this.velocity = (this.velocity - 25 * impulse) * decay
    const smooth = 1 - Math.exp(-12 * dt)
    camera.position.x += (input.lane * 2 - camera.position.x) * smooth
    camera.rotation.z += ((input.jet ? Math.sin(run.distance * .3) * .045 * motion : 0) - camera.rotation.z) * smooth
    const kick = (input.big_jump ? 7 : input.jump ? 4 : 0) + (input.sprint ? 6 : 0)
    camera.fov += (72 + kick * motion - camera.fov) * smooth
    this.lines.visible = !this.reduced && input.sprint && input.run
    camera.updateProjectionMatrix()
    this.renderer.render(this.scene, camera)
    return {
      scale, inferenceHz, bestCombo: run.bestCombo,
      distance: run.distance, cleared: run.cleared, combo: run.combo, y: camera.position.y,
      fov: camera.fov, stage: stage.title, cue: run.cue, hit: run.stumble > 0, success: this.success > 0,
    }
  }

  dispose() {
    release(this.road)
    release(this.ahead)
    release(this.barrier)
    this.lines.geometry.dispose()
    this.lines.material.dispose()
    this.renderer.dispose()
  }
}
