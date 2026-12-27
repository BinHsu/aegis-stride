import { thresholds as t } from '../config/thresholds'
import { Processor, idle, visible, type Input, type Joint, type Mode } from './processor'
export type { Input }

function keyboard() {
  const keys = new Set<string>()
  let run = true
  let jump = -Infinity, big = -Infinity, pair = -Infinity, tap = -Infinity
  let side = ''
  const strikes: (-1|1)[] = []
  function down(e:KeyboardEvent) {
    if (e.target instanceof HTMLInputElement && (e.code === 'Space' || e.code.startsWith('Arrow'))) return
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    const now = performance.now()
    if (['Space','ArrowLeft','ArrowRight','ArrowDown'].includes(e.code)) e.preventDefault()
    keys.add(e.code)
    if (e.code === 'KeyR') run = !run
    if (e.code === 'KeyW' || e.code === 'Space') jump = now+t.jumpHold
    if (e.code === 'KeyX') big = now+t.bigHold
    const next = ['KeyQ','Digit1'].includes(e.code) ? 'L'
      : ['KeyE','Digit2'].includes(e.code) ? 'R' : ''
    if (next) {
      // Preserve both taps even when a render frame spans the entire pair.
      if (strikes.length < 2) strikes.push(next === 'L' ? -1 : 1)
      if (side !== next && now-tap <= t.pairInterval) pair = now+t.pairHold
      side = next
      tap = now
    }
  }
  const up = (e:KeyboardEvent) => keys.delete(e.code)
  const reset = () => { keys.clear(); strikes.length = 0 }
  window.addEventListener('keydown',down)
  window.addEventListener('keyup',up)
  window.addEventListener('blur',reset)
  return {
    read():Input {
      const now = performance.now()
      const left = keys.has('KeyA') || keys.has('ArrowLeft')
      const right = keys.has('KeyD') || keys.has('ArrowRight')
      return {
        run, sprint:run && (keys.has('ShiftLeft') || keys.has('ShiftRight')),
        strike:strikes.shift(), one_two:now<pair, jump:now<jump, big_jump:now<big,
        jet:keys.has('KeyF'), duck:keys.has('KeyS') || keys.has('ArrowDown'),
        lane:left ? -1 : right ? 1 : 0
      }
    },
    status:() => 'Practice',
    hint:() => '',
    recalibrate:reset,
    stop() {
      window.removeEventListener('keydown',down)
      window.removeEventListener('keyup',up)
      window.removeEventListener('blur',reset)
    }
  }
}

function draw(canvas:HTMLCanvasElement,p:Joint[]) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const {width,height} = canvas
  ctx.clearRect(0,0,width,height)
  ctx.strokeStyle = '#6fffe0'
  ctx.lineWidth = 3
  ctx.beginPath()
  for (const [i,j] of [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],
    [12,24],[23,24],[23,25],[24,26],[25,27],[26,28]]) {
    if (!visible(p[i]) || !visible(p[j])) continue
    ctx.moveTo((1-p[i].x)*width,p[i].y*height)
    ctx.lineTo((1-p[j].x)*width,p[j].y*height)
  }
  ctx.stroke()
}

export async function controls(practice:boolean,preview:HTMLCanvasElement,mode:Mode = 'standing') {
  if (practice) return keyboard()
  const {FilesetResolver,PoseLandmarker} = await import('@mediapipe/tasks-vision')
  const model = await PoseLandmarker.createFromOptions(
    await FilesetResolver.forVisionTasks(import.meta.env.BASE_URL+'wasm'),
    {baseOptions:{modelAssetPath:import.meta.env.BASE_URL+'pose_landmarker_lite.task'},runningMode:'VIDEO'}
  )
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  let stream:MediaStream|undefined
  function stop() {
    stream?.getTracks().forEach(track => track.stop())
    video.srcObject = null
    model.close()
    draw(preview,[])
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio:false, video:{width:640,height:480,facingMode:'user'}
    })
    video.srcObject = stream
    await video.play()
  } catch(error) {
    stop()
    throw error
  }
  let processor = new Processor(mode)
  let result = idle()
  let last = -Infinity, frame = -1
  return {
    read(inferenceHz:number = t.inferenceHz):Input {
      const now = performance.now()
      if (video.readyState >= 2 && frame !== video.currentTime && now-last >= 1000/inferenceHz) {
        last = now
        frame = video.currentTime
        const joints = model.detectForVideo(video,now).landmarks[0] ?? []
        draw(preview,joints)
        result = processor.sample(joints,now)
      } else if (now-last > t.frameGap) {
        result = processor.sample([],now)
      }
      return result
    },
    stop,
    status:() => processor.status,
    hint:() => processor.hint,
    recalibrate() {
      processor = new Processor(mode)
      result = idle()
    }
  }
}
