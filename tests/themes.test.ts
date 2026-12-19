import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parsePack, type ThemePack } from '../src/themes/schema.ts'

const raw = readFileSync('themes/public/cyber-three-pigs/pack.json','utf8')
test('public showcase has three ordered chapters', () => {
  assert.deepEqual(parsePack(raw,'cyber-three-pigs').stages.map(s=>s.start), [0,.33,.66])
})
test('invalid JSON cannot load',()=> assert.throws(()=>parsePack('{'), SyntaxError))
test('id matches folder',()=> assert.throws(()=>parsePack(raw,'other'), /id/))

const mutations: Record<string, (p:ThemePack)=>void> = {
  empty: p => p.stages = [],
  color: p => p.stages[0].sky = '#123',
  order: p => p.stages[1].start = 0,
  extension: p => Object.assign(p, {script:'bad'}),
  band: p => p.stages[1].obstacles.jump.recipe.parts[0].size[1] = 2,
  geometry: p => p.stages[0].props.parts = [],
  traversal: p => p.stages[2].props.glb = '../asset.glb'
}
for (const key of ['jump','duck','left','right']) {
  mutations[key] = p => Reflect.deleteProperty(p.stages[0].obstacles,key)
}
for (const [name, mutate] of Object.entries(mutations)) {
  test('reject '+name,()=>{
    const pack = parsePack(raw)
    mutate(pack)
    assert.throws(()=>parsePack(JSON.stringify(pack)), /Invalid/)
  })
}
