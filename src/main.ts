import { drawVictory } from './themes/victory'
import './style.css'
import { controls } from './pose'
import { RunAudio } from './engine/audio'
import { World } from './engine'
import { parsePack, type ThemePack } from './themes/schema'

const el = <T extends HTMLElement = HTMLElement>(id:string) => document.getElementById(id) as T
const picker = el<HTMLSelectElement>('theme')
const packs = new Map<string,ThemePack>()
const sources = import.meta.glob<string>('../themes/{public,local}/*/pack.json',
  { eager:true, query:'?raw', import:'default' })
for (const [path, raw] of Object.entries(sources)) {
  try {
    const pack = parsePack(raw,path.split('/').at(-2))
    if (packs.has(pack.id)) throw Error('Duplicate ID')
    packs.set(pack.id,pack)
    picker.add(new Option(pack.title,pack.id))
  } catch {
    el('error').textContent = 'Invalid or duplicate pack. Run npm run validate:themes.'
  }
}

function describe() {
  const pack = packs.get(picker.value)
  const city = pack?.stages[0].backdrop !== 'forest'
  el('tagline').textContent = pack?.id === 'cyber-three-pigs' ? 'Run in place. Dodge the wolf. Beat your streak.' :
    'Run through ' + (pack?.stages[0].title ?? 'your world') + '. Beat your streak.'
  el('pig').style.display = city ? '' : 'none'
  el('landscape').style.display = city ? 'none' : ''
}
picker.onchange = describe
describe()

const file = el<HTMLInputElement>('file')
el('open').onclick = () => file.click()
file.onchange = async () => {
  const selected = file.files?.[0]
  file.value = ''
  if (!selected) return
  try {
    if (selected.size > 2_000_000) throw Error('Choose a pack under 2 MB.')
    const pack = parsePack(await selected.text())
    if (packs.has(pack.id)) throw Error('Duplicate ID. Choose a unique pack slug.')
    packs.set(pack.id,pack)
    picker.add(new Option(pack.title,pack.id))
    picker.value = pack.id
    describe()
    el('error').textContent = ''
  } catch (error) {
    el('error').textContent = error instanceof SyntaxError ? 'Invalid JSON. Check quotes and commas.' :
      error instanceof Error ? error.message : 'Cannot read pack.'
  }
}

const preview = el<HTMLCanvasElement>('preview')
const road = el<HTMLCanvasElement>('road')
const dialog = document.querySelector('dialog')!
let session = 0
async function start(practice:boolean) {
  const pack = packs.get(picker.value)
  if (!pack) return
  const id = ++session
  const duration = parseInt(el<HTMLSelectElement>('minutes').value) * 60
  let controller:Awaited<ReturnType<typeof controls>> | undefined
  const audio = new RunAudio()
  let world:World | undefined
  let summary = ""
  let frame = 0, elapsed = 0, last = 0, distance = 0, stage = '', hideAt = 0
  road.style.visibility = 'hidden'
  el('home').hidden = true
  el('play').hidden = false
  el('error').textContent = ''
  el('stats').textContent = practice ? 'Practice' : 'Starting local pose engine…'
  const mode = el<HTMLInputElement>('seated').checked ? 'seated' : 'standing'
  const help = el('help')
  const instructions = practice ? el('keys').textContent : mode === 'seated' ?
    'Pump arms to run · Lean to steer · Dip to duck · Raise both hands to jump · Spread arms for jet' :
    'Run in place · High knees to sprint · Alternate quick steps for one-two · Arms up for jet'
  help.textContent = instructions
  el('cue').textContent = ''
  const reward = el('reward')
  const reduced = el<HTMLInputElement>('reduced').checked
  reward.hidden = true
  reward.classList.toggle('motion',!reduced)
  el('toast').hidden = true
  preview.hidden = el('recalibrate').hidden = practice

  let paused = document.hidden, muted = false, inferenceHz:number | undefined
  const pause = el('pause'), mute = el('mute')
  function setPaused(value:boolean) {
    paused = value || document.hidden
    audio.pause(paused)
    el('paused').hidden = !paused
    pause.textContent = paused ? 'Resume' : 'Pause'
    last = performance.now()
  }
  function shortcut(event:KeyboardEvent) {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.code === 'KeyP' || event.code === 'Escape') setPaused(!paused)
  }
  function visibility() {
    if (document.hidden) setPaused(true)
  }
  setPaused(paused)
  pause.onclick = () => setPaused(!paused)
  const setting = (id:string) => el<HTMLInputElement>(id)
  function mix() {
    audio.configure({ muted, volume:setting('volume').valueAsNumber / 100,
      music:setting('music').checked, voice:setting('voice').checked, sfx:setting('sfx').checked })
  }
  const sound = el<HTMLDetailsElement>('sound')
  sound.open = false
  sound.oninput = mix
  mix()
  mute.textContent = 'Mute'
  mute.setAttribute('aria-pressed','false')
  mute.onclick = () => {
    muted = !muted
    mute.setAttribute('aria-pressed',String(muted))
    mute.textContent = muted ? 'Unmute' : 'Mute'
    mix()
  }
  window.addEventListener('keydown',shortcut)
  document.addEventListener('visibilitychange',visibility)

  function finish(results:boolean) {
    if (id !== session) return
    session++
    window.removeEventListener('keydown',shortcut)
    document.removeEventListener('visibilitychange',visibility)
    cancelAnimationFrame(frame)
    controller?.stop()
    world?.dispose()
    audio.finish(results && !!stage)
    dialog.onclose = audio.dispose
    el('play').hidden = true
    el('home').hidden = false
    if (results && stage) {
      drawVictory(document.querySelector<SVGSVGElement>('#victory')!, pack?.victory)
      el('summary').textContent = summary
      dialog.showModal()
    }
  }
  function fail(error:unknown) {
    if (id !== session) return
    finish(false)
    el('error').textContent = error instanceof DOMException && error.name === 'NotAllowedError'
      ? 'Camera permission denied. Try Practice or allow camera access.'
      : 'Unable to start or continue. Check WebGL2 and local assets, or try Practice.'
  }
  el('stop').onclick = () => finish(true)
  el('recalibrate').onclick = () => controller?.recalibrate()
  window.onpagehide = () => finish(false)

  function tick(now:number) {
    if (!controller || !world || id !== session) return
    try {
      if (paused) {
        frame = requestAnimationFrame(tick)
        return
      }
      const dt = Math.max(0,(now-last)/1000)
      last = now
      const input = controller.read(inferenceHz)
      const status = controller.status()
      const guidance = controller.hint() || instructions
      if (help.textContent !== guidance) help.textContent = guidance
      if (!practice && status !== 'Ready') {
        road.style.visibility = 'hidden'
        reward.hidden = true
        audio.calibrate(status)
        el('cue').textContent = status
        el('stats').textContent = 'Calibration · timer paused'
      } else {
        road.style.visibility = 'visible'
        elapsed += Math.min(dt,.1)
        const state = world.update(dt,input,elapsed/duration)
        audio.update(state.chapter,state.chapterIndex,state.prompt,state.crossed,state.combo)
        inferenceHz = state.inferenceHz
        distance = state.distance
        if (stage !== state.stage) {
          stage = state.stage
          el('toast').textContent = stage
          hideAt = now+2500
        }
        el('toast').hidden = now > hideAt
        const remaining = Math.max(0,Math.ceil(duration-elapsed))
        const time = Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
        el('stats').textContent = `${time} · ${Math.floor(distance)} m · ${state.cleared} cleared · ${state.combo} combo`
        summary = el('stats').textContent + ' · Best combo ' + state.bestCombo
        if (state.crossed && state.success)
          el('praise').textContent = state.combo % 5 ? 'CLEAR!' : 'COMBO ×' + state.combo
        reward.hidden = !state.success
        el('cue').textContent = state.hit ? 'Stumble · Keep going!' :
          state.wallHP !== undefined ? 'ONE TWO · HP ' + state.wallHP + '%' :
          !input.run ? 'Run to move' :
          state.prompt?.replace('_',' ').toUpperCase() ?? ''
        Object.assign(road.dataset,{scale:state.scale,y:state.y,fov:state.fov,lane:input.lane,distance,combo:state.combo})
        if (!remaining) return finish(true)
      }
      frame = requestAnimationFrame(tick)
    } catch(error) { fail(error) }
  }
  try {
    controller = await controls(practice,preview,mode)
    if (id !== session) return controller.stop()
    world = new World(road,pack,reduced)
    last = performance.now()
    frame = requestAnimationFrame(tick)
  } catch(error) { fail(error) }
}
el('practice').onclick = () => start(true)
el('camera').onclick = () => start(false)
el('again').onclick = () => dialog.close()
