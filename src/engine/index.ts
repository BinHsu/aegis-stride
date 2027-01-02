import * as T from 'three'
import type { Input } from '../pose/processor'
import type { Stage, ThemePack } from '../themes/schema'
import { boulevard, loopLength, obstacle, release } from './meshBuilder'
import { FramePacer } from './framePacer'
import { scenery } from './scenery'
import { atmosphere } from './atmosphere'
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
  private decor?: ReturnType<typeof scenery>
  private weather?: ReturnType<typeof atmosphere>
  private chapterStart = 0
  private time = 0
  private vignette = document.createElement('div')
  private stage?: Stage
  private run = new Run()
  private success = 0
  private velocity = 0
  private pacer = new FramePacer(devicePixelRatio)
  private lines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({
    color: 0xffffff, transparent: true, opacity: .35,
  }))

  constructor(private canvas: HTMLCanvasElement, private pack: ThemePack, private reduced: boolean) {
    this.renderer = new T.WebGLRenderer({canvas, powerPreference:'high-performance'})
    this.vignette.style.cssText = 'position:fixed;inset:0;pointer-events:none'
    canvas.after(this.vignette)
    this.renderer.outputColorSpace = T.SRGBColorSpace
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
      if (this.decor) release(this.decor.group)
      this.chapterStart = run.distance
      this.time = 0
      this.decor = scenery(stage)
      this.weather = stage.atmosphere ? atmosphere(stage,this.decor) : undefined
      this.scene.add(this.decor.group)
      this.renderer.toneMapping = stage.atmosphere ? T.ACESFilmicToneMapping : T.NoToneMapping
      this.fog.near = stage.atmosphere?.near ?? 9
      this.fog.far = stage.atmosphere?.far ?? 78
      this.vignette.style.background = stage.atmosphere?.vignette
        ? `radial-gradient(ellipse,transparent 45%,rgba(0,0,0,${stage.atmosphere.vignette}) 100%)` : ''
      this.road = stage.propSets ? new T.Group() : boulevard(stage, asset(stage.props.glb))
      this.ahead = stage.propSets ? new T.Group() : boulevard(stage, asset(stage.props.glb))
      this.scene.add(this.road, this.ahead)
    }
    const gate = run.gate
    run.tick(dt, input, stage)
    this.success = Math.max(0, this.success - dt)
    if (gate !== run.gate && !run.stumble) this.success = .8
    if (changed || gate !== run.gate) {
      release(this.barrier)
      this.barrier = obstacle(stage, run.cue, asset(stage.obstacles[run.cue].recipe.glb))
      this.scene.add(this.barrier)
    }
    const distance = run.distance-this.chapterStart
    if (!this.reduced) this.time += dt
    this.decor?.update(distance,this.time)
    this.weather?.(distance,this.time,this.reduced)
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
      chapter: stage, chapterIndex: this.pack.stages.indexOf(stage), crossed: gate !== run.gate, scale, inferenceHz, bestCombo: run.bestCombo,
      distance: run.distance, cleared: run.cleared, combo: run.combo, y: camera.position.y,
      fov: camera.fov, stage: stage.title, prompt: run.prompt, hit: run.stumble > 0, success: this.success > 0,
    }
  }

  dispose() {
    if (this.decor) release(this.decor.group)
    this.vignette.remove()
    release(this.road)
    release(this.ahead)
    release(this.barrier)
    this.lines.geometry.dispose()
    this.lines.material.dispose()
    // The next run reuses this canvas. Clear additive blending and the depth mask.
    this.renderer.resetState()
    this.renderer.dispose()
  }
}
