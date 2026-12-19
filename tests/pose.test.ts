import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Processor, idle} from '../src/pose/processor'

// Normalized coordinates, intentionally cropped below knees.
function pose(rise = 0, lean = 0, step = 0, raised = false) {
  const points = Array.from({length:27},()=>({x:0.5,y:0.5}))
  for (const s of [0,1]) {
    const x = 0.4+0.2*s
    points[11+s] = {x:x-lean,y:0.25-rise}
    points[23+s] = {x,y:0.55-rise}
    points[25+s] = {x,y:0.85-rise+s*step}
    points[15+s] = {x,y:(raised ? 0.1 : 0.6)-rise}
  }
  return points
}
function calibrated() {
  const p = new Processor()
  for (let i=0;i<2000;i+=100) {
    assert.deepEqual(p.sample(pose(),i),idle())
    assert.notEqual(p.status,'Ready')
  }
  p.sample(pose(),2000)
  assert.equal(p.status,'Ready')
  return p
}
test('standing still and same-side lifts cannot start a run',()=>{
  const p = calibrated()
  for (let i=2100;i<=3000;i+=100)
    assert.deepEqual(p.sample(pose(0,0,0.08),i),idle())
})
test('cadence separates steady, paired and sprint steps and expires at rest',()=>{
  const p = calibrated()
  const step = (i:number,s:number)=>p.sample(pose(0,0,s*0.08),i)
  step(2100,1)
  step(2400,0)
  const jog = step(2700,-1)
  assert.ok(jog.run && !jog.one_two && !jog.sprint)
  assert.ok(step(2950,1).one_two)
  assert.equal(step(3200,-1).sprint,false)
  assert.ok(step(3450,1).sprint)
  for(let i=3550;i<=4250;i+=100) step(i,0)
  assert.deepEqual(step(4350,0),idle())
})
test('cropped jumps trigger immediately with grace and two big jump routes',()=>{
  const p = calibrated()
  const low = p.sample(pose(0.06),2050)
  assert.ok(low.jump && !low.big_jump)
  assert.ok(p.sample(pose(),2250).jump)
  p.sample(pose(),2500)
  assert.equal(p.sample(pose(),2700).jump,false)
  assert.ok(p.sample(pose(0.11),2800).big_jump)
  assert.ok(calibrated().sample(pose(0.06,0,0,true),2100).big_jump)
})
test('sustained wrists engage hover, missing frames release it',()=>{
  const p = calibrated()
  const arms = pose(0,0,0,true)
  assert.equal(p.sample(arms,2100).jet,false)
  assert.ok(p.sample(arms,2400).jet)
  assert.ok(p.sample(arms,2700).jet)
  assert.deepEqual(p.sample([],3200),idle())
})
test('duck and mirrored lean use different entry and release thresholds',()=>{
  const p = calibrated()
  assert.ok(p.sample(pose(-0.1),2100).duck)
  assert.ok(p.sample(pose(-0.05),2200).duck)
  assert.equal(p.sample(pose(),2300).duck,false)
  for (const s of [-1,1]) {
    const lane = (x:number,i:number)=>p.sample(pose(0,x*s),2600+s*200+i).lane
    assert.equal(lane(0.04,0),0)
    assert.equal(lane(0.07,40),s)
    assert.equal(lane(0.04,80),s)
    assert.equal(lane(0.01,120),0)
  }
})
