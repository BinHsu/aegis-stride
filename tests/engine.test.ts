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
