// Run from the checkout. Use identical viewport and synthetic video on both revisions.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const server = await createServer({envDir:false,base:'/',server:{host:'127.0.0.1',port:0}})
let browser
try {
  await server.listen()
  browser = await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--enable-gpu']})
  const page = await browser.newPage({viewport:{width:960,height:540},permissions:['camera']})
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  page.on('console', m=>{if (m.type()==='error' && !m.text().startsWith('INFO:')) errors.push(m.text())})
  await page.route('**/review.html',route=>route.fulfill({contentType:'text/html',
    body:'<link rel="icon" href="data:,"><body style="margin:0"><canvas style="width:100%;height:100%"></canvas>'}))
  await page.goto(server.resolvedUrls.local[0]+'review.html')
  await page.evaluate(async()=>{
    const {controls} = await import('/src/pose/index.ts')
    const {idle} = await import('/src/pose/processor.ts')
    window.input = idle()
    window.pose = await controls(false,document.createElement('canvas'))
  })
  console.log('Renderer',await page.evaluate(()=>{
    const gl = document.querySelector('canvas').getContext('webgl2')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
  }))
  const ids = process.argv.slice(2)
  for (const id of ids.length ? ids : ['grimm-snow-white-montage','clockwork-fairground']) {
    assert.match(id,/^[a-z0-9-]+$/)
    const raw = readFileSync('themes/public/'+id+'/pack.json','utf8')
    const count = await page.evaluate(async raw=>{
      const {World} = await import('/src/engine/index.ts')
      const {parsePack} = await import('/src/themes/schema.ts')
      window.pack = parsePack(raw)
      window.World = World
      return pack.stages.length
    },raw)
    for(let i=0;i<count;i++) {
      await page.evaluate(i=>{
        window.world = new World(document.querySelector('canvas'),pack,false)
        world.update(0,input,pack.stages[i].start)
      },i)
      await page.screenshot({path:(process.env.SMOKE_DIR || '.scene-review')+'/'+id+'-'+i+'.png'})
      const stats = await page.evaluate(async i=>{
        let last, state, draws = 0
        const times = []
        for(let n=0;n<90;n++) {
          const now = await new Promise(requestAnimationFrame)
          const dt = last ? now-last : 16.67
          last = now
          pose.read(state?.inferenceHz)
          state = world.update(dt/1000,{...input,run:true},pack.stages[i].start)
          if(n>=30) {
            times.push(dt)
            draws += world.renderer.info.render.calls
          }
        }
        return {chapter:state.chapterIndex,draws:+(draws/times.length).toFixed(1),
          ms:+(times.reduce((a,b)=>a+b)/times.length).toFixed(2),scale:state.scale,hz:state.inferenceHz}
      },i)
      assert.equal(stats.chapter,i)
      console.log(id,stats)
      await page.evaluate(()=>world.dispose())
    }
  }
  await page.evaluate(()=>pose.stop())
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server.close()
}
