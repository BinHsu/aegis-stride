import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Run, clears, spacing, cruise, topSpeed } from '../src/engine/simulation'
import { idle } from '../src/pose/processor'
import { hazards, parsePack } from '../src/themes/schema'
import data from '../themes/public/cyber-three-pigs/pack.json'

const stage = parsePack(JSON.stringify(data)).stages[0]
const jogging = {...idle(),run:true}

test('idle stops; sprint accelerates; an idle coast settles', () => {
  const run = new Run()
  for (let i=0;i<60;i++) run.tick(1/60,idle(),stage)
  assert.equal(run.distance,0)
  for (let i=0;i<30;i++) run.tick(1/60,jogging,stage)
  assert.equal(run.speed,cruise)
  for (let i=0;i<20;i++) run.tick(1/60,{...jogging,sprint:true},stage)
  assert.equal(run.speed,topSpeed)
  const before = run.distance
  for (let i=0;i<60;i++) run.tick(1/60,idle(),stage)
  assert.ok(run.distance > before)
  assert.equal(run.speed,0)
})

test('all patterns allow a pose change even across acceleration', () => {
  for (const speed of [0,cruise,topSpeed]) assert.ok((spacing(speed)-5)/topSpeed >= 2)
  assert.ok(spacing(topSpeed)>spacing(cruise))
  for (const key of hazards) {
    assert.equal(clears(key,jogging),false,key)
    assert.equal(clears(key,{...jogging,[key]:true,lane:key==='left'?-1:key==='right'?1:0}),true,key)
  }
  assert.equal(clears('big_jump',{...jogging,jump:true}),false)
  assert.equal(clears('jet',{...jogging,big_jump:true}),false)
  assert.equal(clears('left',{...jogging,lane:1}),false)
})

test('a collision breaks a real streak and speed recovers', () => {
  const run = new Run()
  for (let i=0;i<160;i++) run.tick(1/60,{...jogging,jump:true},stage)
  assert.equal(run.combo,1)
  for (let i=0;i<400 && !run.stumble;i++) run.tick(1/60,jogging,stage)
  assert.equal(run.combo,0)
  assert.equal(run.bestCombo,1)
  assert.ok(run.speed < cruise)
  const before = run.distance
  for (let i=0;i<60;i++) run.tick(1/60,jogging,stage)
  assert.equal(run.speed,cruise)
  assert.ok(run.distance>before)
})

test('distinct pack visuals do not change simulation', () => {
  const alt = structuredClone(data)
  alt.id = 'another-city'
  alt.stages[0].sky = '#00ff00'
  const other = parsePack(JSON.stringify(alt)).stages[0]
  assert.notEqual(other.sky,stage.sky)
  const a = new Run(), b = new Run()
  for (let i=0;i<600;i++) {
    a.tick(1/60,jogging,stage)
    b.tick(1/60,jogging,other)
  }
  assert.ok(a.gate>50)
  assert.deepEqual(a,b)
})

import { model } from '../src/engine/model'
test('local GLB renders packed triangle data and rejects external buffers', () => {
  const fixture = (uri?: string) => {
    const json = JSON.stringify({asset:{version:'2.0'},buffers:[{byteLength:36,uri}],
      bufferViews:[{buffer:0,byteLength:36}],
      accessors:[{bufferView:0,type:'VEC3',count:3,componentType:5126}],
      meshes:[{primitives:[{attributes:{POSITION:0}}]}]})
    const size = Math.ceil(json.length/4)*4
    const binary = Buffer.alloc(size+64,32)
    const words = new Uint32Array(binary.buffer,binary.byteOffset)
    words.set([0x46546c67,2,binary.length,size,0x4e4f534a])
    binary.write(json,20)
    words.set([36,0x004e4942],5+size/4)
    new Float32Array(binary.buffer,binary.byteOffset+28+size).set([0,0,0,1,1,0,1,0,1])
    return 'data:model/gltf-binary;base64,'+binary.toString('base64')
  }
  assert.equal(model(fixture(),stage.props,[[0,0,0]])?.geometry.attributes.position.count,3)
  assert.equal(model(fixture('outside.bin'),stage.props,[[0,0,0]]),undefined)
  assert.equal(model('data:,bad',stage.props,[[0,0,0]]),undefined)
})

test('prompts start near each gate and stay latched through changes in pace',()=>{
  for (const sprint of [false,true]) {
    const run = new Run()
    const input = {...jogging,sprint,jump:true}
    for (let i=0;i<2;i++) {
      const gate = run.gate
      assert.equal(run.prompt,undefined)
      for (let frame=0;frame<400 && !run.prompt;frame++) run.tick(1/60,input,stage)
      const remaining = gate-run.distance
      assert.ok(remaining>=10 && remaining<=14)
      assert.ok(remaining/run.speed>=1.15 && remaining/run.speed<=1.5)
      assert.equal(run.prompt,run.cue)
      run.tick(.1,idle(),stage)
      assert.equal(run.prompt,run.cue)
      for (let frame=0;frame<200 && run.gate===gate;frame++) run.tick(1/60,input,stage)
      assert.ok(run.gate>gate)
      assert.equal(run.prompt,undefined)
    }
  }
})

test('jet defeats the visible target on a single frame with no hold',()=>{
  const run = new Run()
  run.cue = 'jet'
  run.gate = 10
  run.tick(.01,{...jogging,jet:true},stage)
  assert.equal(run.cleared,1)
  assert.equal(run.combo,1)
  assert.ok(run.gate>10)
  for (let i=0;i<15;i++) run.tick(.1,jogging,stage)
  assert.equal(run.cleared,1)
  assert.equal(run.stumble,0)
})

test('wall takes two alternating edges, ignoring held, stale and same-side inputs',()=>{
  const run = new Run()
  run.cue = 'one_two'
  const left = {...jogging,one_two:true,strike:-1 as const}
  run.tick(.1,left,stage)
  run.gate = 10
  run.tick(.1,left,stage)
  assert.equal(run.hp,100)
  run.tick(.1,jogging,stage)
  run.tick(.1,left,stage)
  assert.equal(run.hp,50)
  run.tick(.1,left,stage)
  run.tick(.1,jogging,stage)
  run.tick(.1,left,stage)
  assert.equal(run.hp,50)
  run.tick(.1,{...left,strike:1},stage)
  assert.equal(run.cleared,1)
  assert.equal(run.hp,100)
  assert.equal(run.prompt,undefined)
})

test('a held one_two flag cannot clear a wall and partial damage resets after a miss',()=>{
  const run = new Run()
  run.cue = 'one_two'
  run.gate = 1
  run.tick(.1,{...jogging,strike:1},stage)
  for (let i=0;i<5;i++) run.tick(.1,{...jogging,one_two:true},stage)
  assert.equal(run.cleared,0)
  assert.ok(run.stumble>0)
  assert.equal(run.hp,100)
})
