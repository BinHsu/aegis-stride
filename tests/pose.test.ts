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
  assert.deepEqual(p.sample(pose(0,0,0.08),2100),{...idle(),strike:-1})
  for (let i=2200;i<=3200;i+=100)
    assert.deepEqual(p.sample(pose(0,0,0.08),i),idle())
})
test('flickering knee visibility cannot turn opposite fixed lifts into steps',()=>{
  const p = calibrated()
  const points = pose(0,0,0.08)
  points[16].y = 0.4
  for (const [i,visibility] of [1,0,1,0,1,0,1,1,1].entries()) {
    Object.assign(points[25],{visibility})
    const {strike,...motion} = p.sample(points,2100+i*225)
    assert.deepEqual(motion,idle())
  }
})

test('arm pumps sustain cadence through isolated knee sightings until knees recover',()=>{
  const p = calibrated()
  for (let i=0;i<6;i++) {
    const points = pose()
    Object.assign(points[25],{visibility:i%2})
    points[15+i%2].y = 0.4
    const input = p.sample(points,2100+i*225)
    assert.equal(input.run,i>=1)
    assert.equal(input.sprint,i>=3)
  }
  assert.deepEqual(p.sample(pose(0,0,0.08),3450),{...idle(),strike:-1})
  assert.ok(p.sample(pose(0,0,-0.08),3675).run)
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

test('calibration averages a noisy first frame and restarts on large drift',()=>{
  const p = new Processor()
  p.sample(pose(-0.03,0.08),0)
  for (let i=100;i<=2000;i+=100) p.sample(pose(),i)
  assert.equal(p.status,'Ready')
  // A first-frame baseline would register both a jump and a lane change.
  assert.deepEqual(p.sample(pose(0.03),2100),idle())

  const moving = new Processor()
  for (let i=0;i<1000;i+=100) moving.sample(pose(),i)
  for (let i=1000;i<3000;i+=100) {
    moving.sample(pose(0.08),i)
    assert.notEqual(moving.status,'Ready')
  }
  assert.deepEqual(moving.sample(pose(0.08),3000),idle())
  assert.equal(moving.status,'Ready')
})

test('calibration distinguishes frame edges, excessive scale and tiny silhouettes',()=>{
  const p = new Processor()
  const points = pose()
  points[11].y = 0.01
  p.sample(points,0)
  assert.equal(p.status,'Step back — too close')
  points[11] = {x:0.1,y:0.25}
  points[12].x = 0.9
  p.sample(points,100)
  assert.equal(p.status,'Step back — too close')
  points[12].x = 0.11
  p.sample(points,200)
  assert.equal(p.status,'Step closer and face camera')
})

test('cropped knees give a temporary hint without blocking standing controls',()=>{
  const p = calibrated()
  const points = pose(0,0.08)
  points[25].y = 1.05
  assert.equal(p.sample(points,2100).lane,1)
  assert.equal(p.status,'Ready')
  assert.match(p.hint,/pump arms/)
  points[15].y = .3
  assert.equal(p.sample(points,2150).run,false)
  points[15].y = .6
  points[16].y = .3
  assert.ok(p.sample(points,2350).run)
  p.sample(pose(),2450)
  assert.equal(p.hint,'')
})

function upperBody(left = 0.6,right = 0.6) {
  const points = pose().slice(0,17)
  points[15].y = left
  points[16].y = right
  return points
}
function seated() {
  const p = new Processor('seated')
  for (let i=0;i<=2000;i+=100) assert.deepEqual(p.sample(upperBody(),i),idle())
  assert.equal(p.status,'Ready')
  assert.equal(p.hint,'')
  return p
}

test('seated cadence requires alternating arm pumps and rewards speed',()=>{
  const p = seated()
  const left = upperBody(0.35)
  const right = upperBody(0.6,0.35)
  assert.equal(p.sample(left,2100).strike,-1)
  assert.deepEqual(p.sample(left,2250),idle())
  const pair = p.sample(right,2350)
  assert.equal(pair.strike,1)
  assert.ok(pair.run && pair.one_two && !pair.sprint && !pair.jump)
  p.sample(left,2600)
  assert.ok(p.sample(right,2850).sprint)
})

test('seated shoulder motion steers and ducks without hip landmarks',()=>{
  const p = seated()
  const points = upperBody()
  for (const i of [11,12]) points[i].x -= 0.08
  assert.equal(p.sample(points,2100).lane,1)
  for (const i of [11,12]) points[i].y += 0.08
  assert.ok(p.sample(points,2200).duck)
  assert.deepEqual(p.sample(upperBody(),2300),idle())
})

test('seated quick raises and high reaches are distinct from sustained wings',()=>{
  const p = seated()
  const jump = p.sample(upperBody(0.18,0.18),2100)
  assert.ok(jump.jump && !jump.big_jump)
  assert.ok(p.sample(upperBody(0.08,0.08),2250).big_jump)
  assert.equal(p.sample(upperBody(0.08,0.08),2550).jet,false)

  const glide = seated()
  const wings = upperBody(0.25,0.25)
  wings[15].x = 0.15
  wings[16].x = 0.85
  assert.deepEqual(glide.sample(wings,2100),idle())
  assert.deepEqual(glide.sample(wings,2400),{...idle(),jet:true})
})
