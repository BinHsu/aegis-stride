import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FramePacer } from '../src/engine/framePacer'

function play(pacer: FramePacer, fps: number, seconds: number) {
  for (let i=0; i<fps*seconds; i++) pacer.step(1/fps)
}

test('steady 60 fps respects quantized device and absolute ceilings', () => {
  for (const [ratio, expected] of [[1.25,1.2],[2,1.5],[.7,.7]]) {
    const pacer = new FramePacer(ratio)
    play(pacer,60,20)
    assert.equal(pacer.scale,expected)
    assert.equal(pacer.inferenceHz,24)
  }
})

test('slow frames exhaust resolution before stepping down inference, then recover', () => {
  const pacer = new FramePacer(2)
  const rates = [24]
  for (let i=0; i<400; i++) {
    pacer.step(.05)
    if (pacer.inferenceHz !== rates.at(-1)) {
      assert.equal(pacer.scale,.65)
      rates.push(pacer.inferenceHz)
    }
  }
  assert.deepEqual(rates,[24,18,12])
  play(pacer,60,20)
  assert.equal(pacer.inferenceHz,24)
  assert.equal(pacer.scale,1.5)
})

test('a five second tab stall cannot perturb the moving average or cooldown', () => {
  const pacer = new FramePacer(1)
  pacer.step(.1)
  const before = {...pacer}
  pacer.step(5)
  assert.deepEqual({...pacer},before)
})

test('resize steps stay at least a second apart and hold in the dead band', () => {
  const pacer = new FramePacer(1.5)
  let previous = -100, changes = 0
  for (let i=0; i<150; i++) {
    const scale = pacer.scale
    pacer.step(.04)
    if (scale !== pacer.scale) {
      assert.ok(i-previous >= 25)
      assert.ok(Math.abs(scale-pacer.scale-.1) < 1e-9)
      previous = i
      changes++
    }
  }
  assert.ok(changes >= 5)
  play(pacer,52,5)
  const scale = pacer.scale
  play(pacer,52,5)
  assert.equal(pacer.scale,scale)
  assert.equal(pacer.inferenceHz,24)
})
