import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Run } from '../src/engine/simulation'
import { idle } from '../src/pose/processor'
import { hazards, parsePack, type ThemePack } from '../src/themes/schema.ts'

const raw = readFileSync('themes/public/cyber-three-pigs/pack.json','utf8')
test('public showcase has three ordered chapters', () => {
  assert.deepEqual(parsePack(raw,'cyber-three-pigs').stages.map(s=>s.start), [0,.33,.66])
})
const grimm = readFileSync('themes/public/grimm-snow-white-montage/pack.json','utf8')
test('Grimm montage has four distinct chapters at quarter intervals', () => {
  const { stages } = parsePack(grimm,'grimm-snow-white-montage')
  assert.deepEqual(stages.map(s=>s.start), [0,.25,.5,.75])
  for (const field of ['title','sky','fog','track','accent','light'] as const) {
    assert.equal(new Set(stages.map(stage=>stage[field])).size,4,field)
  }
})

test('switching to Grimm preserves run state when hazard weights match', () => {
  const city = parsePack(raw).stages[0]
  const control = new Run(), switched = new Run()
  const input = {...idle(),run:true,jump:true}
  for (const stage of [city,...parsePack(grimm).stages]) {
    for (const key of hazards) stage.obstacles[key].weight = city.obstacles[key].weight
    const gate = control.gate
    for (let frame=0;frame<600;frame++) {
      control.tick(1/60,input,city)
      switched.tick(1/60,input,stage)
    }
    assert.ok(control.gate>gate)
    assert.deepEqual(switched,control)
  }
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

test('city fallback remains optional and unknown backdrops fail at the stage',()=>{
  const pack = parsePack(raw)
  delete pack.stages[0].backdrop
  assert.equal(parsePack(JSON.stringify(pack)).stages[0].backdrop,undefined)
  Object.assign(pack.stages[0],{backdrop:'remote'})
  assert.throws(()=>parsePack(JSON.stringify(pack)),/stages\[0\]\.backdrop/)
  assert.ok(parsePack(grimm).stages.every(stage=>stage.backdrop === 'forest'))
})

test('existing packs need no music and each stage may override either default',()=>{
  const pack = parsePack(raw)
  assert.equal(pack.stages[0].music,undefined)
  pack.stages[0].music = {bpm:108,scale:'minor'}
  pack.stages[1].music = {scale:'major'}
  pack.stages[2].music = {bpm:200}
  assert.deepEqual(parsePack(JSON.stringify(pack)),pack)
  for (const music of [null,[],{bpm:59},{bpm:201},{bpm:'120'},{scale:'other'},{url:'remote'}]) {
    Object.assign(pack.stages[0],{music})
    assert.throws(()=>parsePack(JSON.stringify(pack)),/stages\[0\].music/)
  }
})
