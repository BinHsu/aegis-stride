// Run against npm run dev. Drive the real processor using synthetic wrist landmarks.
import { chromium, webkit } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const origin = 'http://127.0.0.1:5173'
const engine = process.env.WEBKIT ? webkit : chromium
const browser = await engine.launch(engine === chromium ? {channel:'chrome'} : {})
try {
  const page = await browser.newPage({ viewport:{width:1120,height:720} })
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{ if (new URL(r.url()).origin !== origin) errors.push('External request') })
  page.setDefaultTimeout(15000)
  await page.goto(origin)
  await page.waitForSelector('#theme option',{state:'attached'})
  await page.evaluate(async () => {
    const {Processor} = await import('/src/pose/processor.ts')
    const sample = Processor.prototype.sample
    Processor.prototype.sample = function(points,now) {
      if (!window.pump) return sample.call(this,[],now)
      const joints = []
      for (const i of [0,1]) {
        const x = .4+i*.2
        joints[11+i] = {x,y:.3}
        joints[15+i] = {x,y:Math.floor(now/270)%2 === i ? .4 : .6}
      }
      return sample.call(this,joints,now)
    }
    MediaDevices.prototype.getUserMedia = async () => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      const timer = setInterval(()=>ctx.fillRect(0,0,16,16),33)
      const stream = canvas.captureStream(30)
      stream.addEventListener('inactive',()=>clearInterval(timer))
      return stream
    }
    // Advance game time by 100 ms per displayed frame. Leave pose time real.
    const frame = requestAnimationFrame
    let clock = performance.now()
    window.requestAnimationFrame = callback => frame(now=>{
      clock = Math.max(now,clock+100)
      callback(clock)
    })
    document.querySelector('#minutes option').value = '1'
  })
  for (const id of ['cyber-three-pigs','grimm-snow-white-montage']) {
    const {stages} = JSON.parse(readFileSync('themes/public/'+id+'/pack.json'))
    for (const mode of ['practice','camera']) {
      const shot = async name => {
        const prefix = process.env.SMOKE_DIR || 'node_modules/visual'
        await page.screenshot({path:prefix+'/'+id+'-'+mode+'-'+name+'.png'})
      }
      await page.selectOption('#theme',id)
      await page.setChecked('#seated',mode==='camera')
      await shot('home')
      await page.evaluate(()=>{window.pump=false})
      await page.click('#'+mode)
      if (mode==='camera') {
        await page.getByText('Frame shoulders and wrists',{exact:true}).waitFor()
        await shot('framing')
        await page.evaluate(()=>{window.pump=true})
        await page.locator('#cue').filter({hasText:/Sit still/}).waitFor()
        await shot('calibration')
      }
      for (const [i,stage] of stages.entries()) {
        await page.locator('#toast').filter({hasText:stage.title}).waitFor({timeout:40000})
        await page.waitForTimeout(170)
        await shot('stage'+i)
        console.log(id,mode,stage.title,await page.innerText('#stats'))
        if (!i) {
          await page.click('#mute')
          await page.click('#pause')
          await shot('paused-muted')
          await page.click('#pause')
          await page.click('#mute')
        }
      }
      await page.locator('dialog').waitFor({timeout:40000})
      await shot('summary')
      await page.click('#again')
    }
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
