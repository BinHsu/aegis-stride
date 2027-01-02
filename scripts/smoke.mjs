import { readFileSync } from 'node:fs'
import { chromium, webkit } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const server = await preview({preview:{host:'127.0.0.1',port:0}})
const origin = 'http://127.0.0.1:'+server.httpServer.address().port
const base = server.config.base
const errors = [], requests = []
let browser
try {
  browser = process.env.WEBKIT ? await webkit.launch() : await chromium.launch({channel:'chrome',args:[
    '--use-fake-device-for-media-stream','--enable-unsafe-swiftshader'
  ]})
  const page = await browser.newPage(process.env.WEBKIT ? {} : {permissions:['camera']})
  await page.addInitScript(()=>{
    window.tones = []
    const create = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function() {
      const oscillator = create.call(this)
      const start = oscillator.start.bind(oscillator)
      oscillator.start = (...args)=>{
        window.tones.push({frequency:oscillator.frequency.value, state:this.state})
        return start(...args)
      }
      return oscillator
    }
  })
  let phase = 'load'
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if (m.type() !== 'error') return
    // MediaPipe writes even informational messages to stderr.
    if (m.text() === 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.') console.log(m.text())
    else errors.push(m.text())
  })
  page.on('response',r=>{ if (!r.ok() && r.status() !== 304) errors.push(r.status()+' '+r.url()) })
  page.on('request',r=>{
    const {origin:host,pathname} = new URL(r.url())
    requests.push([phase,pathname])
    if (!pathname.startsWith(base) || host !== origin || r.method() !== 'GET' || !['load','model'].includes(phase)
      || !/^\/(?:assets\/[^/]+\.(?:css|js)|wasm\/[^/]+\.(?:js|wasm)|pose_landmarker_lite\.task)?$/.test(pathname.slice(base.length-1)))
      errors.push('Unexpected '+r.method()+' '+r.url())
  })
  const shot = async name => {
    if (process.env.SMOKE_DIR) await page.screenshot({path:process.env.SMOKE_DIR+'/'+name+'.png'})
  }
  await page.goto(origin+base, {waitUntil:'networkidle'})
  assert(await page.getByText(/100% Local/).isVisible())
  assert(await page.isVisible('#theme'))
  if (process.env.SMOKE_LOCAL) {
    await page.selectOption('#theme',process.env.SMOKE_LOCAL)
    await page.click('#practice')
    await page.waitForFunction(()=>document.querySelector('#toast').textContent==='Scratch chapter')
    await page.click('#stop')
    await page.click('#again')
    console.log('Local chapter discovered and played')
  }
  const checkCanvas = async () => {
    const colors = await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
      const c=document.createElement('canvas')
      const ctx=c.getContext('2d')
      ctx.drawImage(document.querySelector('#road'),0,0,100,100)
      resolve(new Set(new Uint32Array(ctx.getImageData(0,0,100,100).data.buffer)).size)
    })))
    console.log('Canvas colors',colors,await page.innerText('#stats'))
    assert(colors>20)
  }
  const options = await page.locator('#theme option').evaluateAll(items=>items.map(item=>item.value))
  for (const id of ['cyber-three-pigs','grimm-snow-white-montage','clockwork-fairground']) assert.ok(options.includes(id),id)
  phase = 'practice'
  const upload = buffer => page.setInputFiles('#file',{name:'pack.json',mimeType:'application/json',buffer})
  await upload(Buffer.from('{}'))
  assert.match(await page.innerText('#error'),/Invalid id/)
  const custom = JSON.parse(readFileSync('themes/public/cyber-three-pigs/pack.json'))
  custom.id = 'in-memory-test'
  await upload(Buffer.from(JSON.stringify(custom)))
  assert.equal(await page.inputValue('#theme'),custom.id)
  assert(await page.isVisible('#pig'))
  assert(await page.isHidden('#landscape'))
  await page.click('#practice')
  await page.waitForFunction(()=>document.querySelector('#stats').textContent.includes('0 cleared'))
  await page.click('#stop')
  await page.click('#again')
  await page.selectOption('#theme','grimm-snow-white-montage')
  await page.click('#practice')
  await page.locator('#toast').filter({hasText:/^Huntsman's Deep Forest$/}).waitFor()
  await checkCanvas()
  await page.click('#stop')
  await page.click('#again')
  await page.selectOption('#theme','cyber-three-pigs')
  await shot('home')
  const wait = async expression => page.waitForFunction(expression,null,{timeout:15000})
  await page.click('#practice')
  await wait(()=>+document.querySelector('#road').dataset.distance>1)
  await page.setViewportSize({width:1080,height:700})
  await wait(()=>{
    const c=document.querySelector('#road')
    return Math.abs(c.width-c.clientWidth*c.dataset.scale)<=1 && Math.abs(c.height-c.clientHeight*c.dataset.scale)<=1
  })
  await page.keyboard.down('a')
  await page.keyboard.down('s')
  await wait(()=>{const d=document.querySelector('#road').dataset;return d.lane==='-1' && +d.y<1.2})
  console.log('Duck / lean',await page.locator('#road').evaluate(c=>({...c.dataset})))
  await page.keyboard.up('a')
  await page.keyboard.up('s')
  await wait(()=>document.querySelector('#cue').textContent==='JUMP')
  await wait(()=>+document.querySelector('#road').dataset.distance>=15)
  await page.keyboard.press('Space')
  await wait(()=>{const d=document.querySelector('#road').dataset;return +d.y>2 && +d.fov>73})
  console.log('Jump',await page.locator('#road').evaluate(c=>({...c.dataset})))
  await wait(()=>document.querySelector('#road').dataset.combo==='1')
  assert.match(await page.innerText('#stats'),/1 cleared · 1 combo/)
  assert.equal(await page.innerText('#praise'),'CLEAR!')
  assert(await page.isVisible('#reward.motion'))
  assert.equal(await page.textContent('#cue'),'')
  await checkCanvas()
  await shot('game')
  await wait(()=>window.tones.some(t=>t.frequency===880 && t.state==='running'))
  await page.click('#mute')
  assert.equal(await page.innerText('#mute'),'Unmute')
  const toneCount = await page.evaluate(()=>window.tones.length)
  await wait(()=>+document.querySelector('#road').dataset.distance>54)
  assert.equal(await page.evaluate(()=>window.tones.length),toneCount)
  await page.click('#mute')
  await page.waitForFunction(n=>window.tones.slice(n).some(t=>t.frequency===95),toneCount)
  await page.waitForFunction(n=>window.tones.length>=n+2,toneCount)
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true})
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  assert.equal(await page.innerText('#pause'),'Resume')
  assert(await page.isVisible('#paused'))
  const frozen = await page.evaluate(async ()=>{
    const road = document.querySelector('#road')
    const stats = document.querySelector('#stats')
    const snapshots = [[road.dataset.distance,stats.textContent]]
    for (let i=0;i<10;i++) {
      await new Promise(requestAnimationFrame)
      snapshots.push([road.dataset.distance,stats.textContent])
    }
    return snapshots
  })
  for (const snapshot of frozen) assert.deepEqual(snapshot,frozen[0])
  await page.click('#pause')
  await page.waitForFunction(d=>+document.querySelector('#road').dataset.distance>+d,frozen[0][0])
  await page.click('#stop')
  assert(await page.isVisible('dialog'))
  assert.match(await page.innerText('#summary'),/Best combo 1/)
  await shot('results')
  await page.click('#again')
  await page.check('#reduced')
  await page.click('#practice')
  await wait(()=>document.querySelector('#stats').textContent.includes('0 cleared'))
  await page.keyboard.down('Shift')
  await page.keyboard.press('Space')
  await wait(()=>+document.querySelector('#road').dataset.y>2)
  const road = page.locator('#road')
  assert.equal(await road.getAttribute('data-fov'),'72')
  await page.keyboard.up('Shift')
  await wait(()=>+document.querySelector('#road').dataset.distance>=15)
  await page.keyboard.press('Space')
  await wait(()=>document.querySelector('#road').dataset.combo==='1')
  assert(await page.isVisible('#reward'))
  assert.equal(await page.locator('#reward').evaluate(r=>r.getAnimations({subtree:true}).length),0)
  const scale = Number(await road.getAttribute('data-scale'))
  assert(scale>=.65 && scale<=1.5)
  await page.click('#pause')
  assert.equal(await page.innerText('#pause'),'Resume')
  const distance = await road.getAttribute('data-distance')
  const stats = await page.innerText('#stats')
  for (const pressed of ['true','false']) {
    await page.click('#mute')
    assert.equal(await page.getAttribute('#mute','aria-pressed'),pressed)
  }
  await page.waitForTimeout(1100)
  assert.equal(await road.getAttribute('data-distance'),distance)
  assert.equal(await page.innerText('#stats'),stats)
  await page.keyboard.press('p')
  assert.equal(await page.innerText('#pause'),'Pause')
  await page.waitForFunction(d=>+document.querySelector('#road').dataset.distance>+d,distance)
  await page.waitForFunction(time=>document.querySelector('#stats').textContent.split(' ')[0]!==time,stats.split(' ')[0])
  await page.keyboard.press('Escape')
  assert.equal(await page.innerText('#pause'),'Resume')
  await page.click('#stop')
  await page.click('#again')

  // Drive the full two minutes with bounded steps after a single large stall.
  const timer = await page.evaluate(async ()=>{
    const road = document.querySelector('#road')
    const original = window.requestAnimationFrame
    let next
    window.requestAnimationFrame = callback => { next = callback; return 0 }
    road.style.width = road.style.height = '16px'
    try {
      document.querySelector('#practice').click()
      await new Promise(resolve=>setTimeout(resolve,0))
      let now = performance.now()+121000
      next(now)
      const afterSpike = document.querySelector('#stats').textContent
      let frames = 0
      while (!document.querySelector('dialog').open && frames < 1202) {
        next(now += 100)
        frames++
      }
      return {afterSpike,frames}
    } finally {
      window.requestAnimationFrame = original
      road.style.width = road.style.height = ''
    }
  })
  assert.match(timer.afterSpike,/^2:00/)
  assert(timer.frames >= 1199 && timer.frames <= 1200)
  assert(await page.isVisible('dialog'))
  assert.match(await page.innerText('#summary'),/^0:00/)
  await page.click('#again')
  console.log('Reduced motion, pause, mute, render scale and timer passed')
  phase = 'model'
  await page.evaluate(synthetic=>{
    const devices=navigator.mediaDevices
    const get=devices.getUserMedia.bind(devices)
    MediaDevices.prototype.getUserMedia=async opts=>{
      if (synthetic) {
        const canvas=document.createElement('canvas')
        const ctx=canvas.getContext('2d')
        window.testStream=canvas.captureStream(30)
        const timer=setInterval(()=>ctx.fillRect(0,0,10,10),33)
        window.testStream.addEventListener('inactive',()=>clearInterval(timer))
      } else window.testStream=await get(opts)
      return window.testStream
    }
  },!!process.env.WEBKIT)
  await page.click('#camera')
  await wait(()=>document.querySelector('#stats').textContent.includes('Calibration') || document.querySelector('#error').textContent)
  assert.equal(await page.innerText('#error'),'')
  phase = 'synthetic'
  await page.waitForTimeout(1500)
  assert(await page.evaluate(()=>window.testStream.active))
  await page.click('#recalibrate')
  await page.click('#stop')
  assert(await page.evaluate(()=>!window.testStream.active))
  await page.evaluate(()=>{
    MediaDevices.prototype.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}
  })
  phase = 'model'
  await page.click('#camera')
  await wait(()=>document.querySelector('#error').textContent.includes('denied'))
  console.log('Repeat, fake camera calibration screen, release and denial passed')
  assert.deepEqual(errors,[])
} finally {
  console.log({requests,errors})
  await browser?.close()
  await server.close()
}
