import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { RunAudio } from '../src/engine/audio'
import { hazards, parsePack } from '../src/themes/schema'

const stages = (id:string) => parsePack(readFileSync('themes/public/'+id+'/pack.json','utf8')).stages
const city = stages('cyber-three-pigs'), forest = stages('grimm-snow-white-montage')
const settings = { muted:false, volume:.5, music:true, sfx:true, voice:true }

function setup() {
  const notes:{ hz:number; stopped:boolean; start:number }[] = []
  const events:string[] = []
  const local = { localService:true, lang:'en-GB' }
  const voices = [{localService:false,lang:'en-US'},{localService:true,lang:'fr'},local]
  const gains:{value:number}[] = []
  const doc = Object.assign(new EventTarget(),{ hidden:false })
  const win = Object.assign(new EventTarget(),{
    speechSynthesis:{
      getVoices:()=>voices,
      cancel:()=>events.push('cancel'),
      speak:(u:SpeechSynthesisUtterance)=>events.push([u.text,u.rate,u.volume,u.voice === local].join(' ')),
    },
    setTimeout,clearTimeout,
  })
  class Context {
    state = 'running'
    currentTime = 1
    async resume() {}
    async close() { events.push('close') }
    createGain() {
      const gain = { value:0, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){} }
      gains.push(gain)
      return { gain, connect(){} }
    }
    createOscillator() {
      const note = { hz:0, stopped:false, start:0 }
      return {
        frequency:{value:0},
        connect:(g:GainNode)=>g,
        disconnect(){},
        start(start:number) { note.hz = this.frequency.value; note.start = start; notes.push(note) },
        stop(time?:number) { if (time === undefined) note.stopped = true },
      }
    }
  }
  Object.assign(globalThis,{document:doc,window:win,AudioContext:Context,
    SpeechSynthesisUtterance:class { constructor(public text:string){} }})
  const audio = new RunAudio()
  audio.configure(settings)
  events.length = 0
  return { audio, notes, events, voices, doc, gains, win }
}

test('local English voice cancels before each new gate, including repeated actions',()=>{
  const {audio,events,voices} = setup()
  const cues = ['Jump','Big jump','Glide','Duck','Lean left','Lean right','One-two','Sprint','Sprint']
  for (const hazard of [...hazards,'sprint'] as const) {
    audio.update(city[0],0,undefined,false,1)
    audio.update(city[0],0,hazard,false,1)
    audio.update(city[0],0,hazard,false,1)
  }
  assert.deepEqual(events,cues.flatMap(word=>['cancel',word+' 1.2 0.5 true']))
  voices.pop()
  events.length = 0
  audio.update(city[0],0,undefined,false,2)
  audio.update(city[0],0,'jet',false,2)
  assert.deepEqual(events,[])
  audio.finish(false)
})

test('master, mute and channel controls gate active and upcoming sounds independently',()=>{
  const {audio,events,notes,gains} = setup()
  assert.equal(gains[0].value,.5)
  audio.configure({...settings,sfx:false,voice:false})
  audio.update(city[0],0,'jump',true,1)
  assert.ok(notes.length && events.every(e=>e==='cancel'))
  audio.configure({...settings,music:false})
  assert.ok(notes.every(n=>n.stopped))
  notes.length = 0
  audio.update(city[0],0,'duck',false,1)
  assert.deepEqual(notes.map(n=>n.hz),[city[0].obstacles.duck.cue])
  assert.equal(events.at(-1),'Duck 1.2 0.5 true')
  for (const change of [{muted:true},{volume:0}]) {
    audio.configure({...settings,...change})
    assert.ok(notes.every(n=>n.stopped))
    notes.length = events.length = 0
    audio.update(city[0],0,'jump',true,2)
    assert.equal(notes.length+events.length,0)
  }
  audio.finish(false)
})

test('chapters change music and stop the previous groove',()=>{
  const {audio,notes} = setup()
  audio.configure({...settings,sfx:false})
  const grooves = new Set<string>()
  for (const pack of [city,forest]) for (const [i,stage] of pack.entries()) {
    audio.update(stage,i,'jump',false,0)
    const current = notes.filter(n=>!n.stopped)
    assert.equal(current.length,2)
    grooves.add(current.map(n=>n.hz).join())
  }
  assert.equal(grooves.size,7)
  audio.finish(false)
})

test('countdown ticks once per second, milestones and stumbles are distinct',()=>{
  const {audio,notes} = setup()
  audio.configure({...settings,music:false})
  for (const seconds of [2,2,1,1]) audio.calibrate('Sit still · '+seconds+'s')
  assert.deepEqual(notes.map(n=>n.hz),[392,494,494,659])
  for (const combo of [5,10,15,0]) {
    notes.length = 0
    audio.update(city[0],0,'left',true,combo)
    assert.deepEqual(notes.map(n=>n.hz),combo ? [523,659,784,1047,1319] : [155,95])
  }
  audio.finish(false)
})

test('pause and visibility stop all scheduled sound, finish leaves only a bounded fanfare',()=>{
  const {audio,notes,events,doc} = setup()
  audio.update(city[0],0,'jump',false,0)
  for (const hide of [false,true]) {
    if (hide) {
      doc.hidden = true
      doc.dispatchEvent(new Event('visibilitychange'))
      doc.hidden = false
    } else audio.pause(true)
    assert.ok(notes.length && notes.every(n=>n.stopped))
    assert.equal(events.at(-1),'cancel')
    notes.length = 0
    audio.update(city[0],0,'jump',true,1)
    assert.equal(notes.length,0)
    audio.pause(false)
    audio.update(city[0],0,'jump',false,0)
  }
  audio.finish(true)
  assert.equal(events.at(-1),'cancel')
  assert.deepEqual(notes.filter(n=>!n.stopped).map(n=>n.hz),[392,523,659,784,1047])
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.ok(notes.every(n=>n.stopped))
  assert.equal(events.at(-1),'close')
})

test('blocked audio and missing speech leave play usable',()=>{
  const {win} = setup()
  Object.assign(globalThis,{AudioContext:class {constructor(){throw Error('blocked')}}})
  Reflect.deleteProperty(win,'speechSynthesis')
  const audio = new RunAudio()
  audio.update(city[0],0,'duck',true,0)
  audio.pause(true)
  audio.finish(true)
})

test('a clear cuts off lingering speech and plays only the reward until the next prompt',()=>{
  const {audio,events,notes} = setup()
  audio.configure({...settings,music:false})
  audio.update(city[0],0,undefined,false,0)
  assert.equal(notes.length+events.length,0)
  audio.update(city[0],0,'jump',false,0)
  notes.length = events.length = 0
  audio.update(city[0],0,undefined,true,1)
  audio.update(city[0],0,undefined,false,1)
  assert.deepEqual(events,['cancel'])
  assert.deepEqual(notes.map(n=>n.hz),[880,1320,1760])
  audio.update(city[0],0,'jump',false,1)
  assert.equal(events.at(-1),'Jump 1.2 0.5 true')
  audio.finish(false)
})
