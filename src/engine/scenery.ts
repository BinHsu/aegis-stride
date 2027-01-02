import * as T from 'three'
import type { Part, Stage } from '../themes/schema'

type Piece = Part & { period?:number; yaw?:number }
const period = 144

export function randomSource(seed:number) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// One repeating section long enough to recycle behind the player, beyond the far plane.
export function layout(stage:Stage) {
  const pieces:Piece[] = []
  const random = randomSource(stage.seed ?? 1)
  const jitter = (amount:number) => (2*random()-1)*amount
  const verge = new T.Color(stage.track).lerp(new T.Color(stage.fog),.23)
  const paving = '#'+verge.getHexString()
  const shade = '#'+verge.multiplyScalar(.38).getHexString()
  for (let z=0;z>-period;z-=8) {
    if (!stage.propSets) break
    pieces.push({shape:'box',size:[6,.4,8],position:[0,-.2,z],color:stage.track,period})
    for (const sign of [-1,1]) {
      pieces.push({shape:'box',position:[sign*16,-.14,z],size:[26,.24,8],color:paving,period},
        {shape:'box',position:[sign*3.42,-.04,z],size:[.78,.08,7.95],color:stage.track,period},
        {shape:'strip',position:[sign*3.72,.01,z],size:[.08,.02,1],color:stage.accent,period})
      pieces.push({shape:'strip',position:[sign,.01,z],size:[.05,.02,4],color:stage.accent,period},
        {shape:'strip',position:[3*sign,.08,z],size:[.14,.16,8],color:stage.accent,period})
      const side = sign < 0 ? 'left' : 'right'
      const choices = stage.propSets.filter(p=>p.side==='both' || p.side===side)
      let ticket = random()*choices.reduce((sum,p)=>sum+p.weight,0)
      const set = choices.find(p=>(ticket-=p.weight)<0)
      if (!set) continue
      const yaw = jitter(set.rotation), scale = 1+jitter(set.scaleJitter), offset = z+jitter(set.spacingJitter)
      const c = Math.cos(yaw), s = Math.sin(yaw)
      pieces.push({shape:'cylinder',position:[6*sign,-.018,offset],size:[3.6*scale,.02,2.8*scale],color:shade,period})
      for (const part of set.parts) {
        const [x,y,d] = part.position
        pieces.push({...part,period,yaw,size:part.size.map(n=>n*scale),
          position:[6*sign+(x*c+d*s)*scale,y*scale,offset+(d*c-x*s)*scale]})
      }
    }
  }
  function place(parts:Part[],distance:number,period?:number) {
    for (const part of parts) {
      const [x,y,z] = part.position
      pieces.push({...part,position:[x,y,z-distance],period})
    }
  }
  for (const item of stage.landmarks ?? []) place(item.parts,item.distance)
  if (stage.gates) {
    const {interval,parts} = stage.gates
    const repeat = Math.ceil(period/interval)*interval
    for (let at=8;at<repeat;at+=interval) place(parts,at,repeat)
  }
  return pieces
}

function geometry(shape:Part['shape']) {
  switch (shape) {
    case 'cone': return new T.ConeGeometry(.5,1,8)
    case 'cylinder': return new T.CylinderGeometry(.5,.5,1,10)
    case 'sphere': return new T.SphereGeometry(.5,8,5)
    case 'torus': return new T.TorusGeometry(.43,.07,5,24).scale(1,1,1/.14)
    default: return new T.BoxGeometry()
  }
}

function transform(p:Piece) {
  const object = new T.Object3D()
  object.scale.fromArray(p.size)
  object.position.fromArray(p.position)
  const [x,y,z] = p.rotation ?? [0,0,0]
  object.rotation.set(x,y,z)
  object.rotateOnWorldAxis(new T.Vector3(0,1,0),p.yaw ?? 0)
  object.updateMatrix()
  return object
}

export function depth(p:Piece, distance:number) {
  const z = p.position[2]+distance
  return p.period ? z-p.period*Math.floor((z+p.period-24)/p.period) : z
}

export function scenery(stage:Stage) {
  const group = new T.Group()
  const pieces = layout(stage)
  const batches = new Map<string,Piece[]>()
  for (const p of pieces) {
    const key = (p.shape==='strip'?'box':p.shape)+(p.shape==='strip'||p.emissive?'lit':'')
    if (!batches.has(key)) batches.set(key,[])
    batches.get(key)!.push(p)
  }
  const updates:((distance:number,time:number)=>void)[] = []
  for (const [key,parts] of batches) {
    const material = key.endsWith('lit') ? new T.MeshBasicMaterial({toneMapped:false}) : new T.MeshLambertMaterial()
    const mesh = new T.InstancedMesh(geometry(parts[0].shape),material,parts.length)
    mesh.frustumCulled = false // instance positions recycle independently
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const items = parts.map(p=>{
      const object = transform(p)
      const color = new T.Color(p.color).multiplyScalar(1+(p.emissive ?? 0)*.25)
      return {p,object,color,base:object.quaternion.clone(),radius:Math.hypot(...p.size)/2}
    })
    updates.push((distance,time)=>{
      // Compact visible instances so passed landmarks stop consuming vertex work.
      let count = 0
      for (const {p,object,base,color,radius} of items) {
        const z = depth(p,distance)
        if (z > radius+3 || z < -100-radius) continue
        if (p.animation) {
          const phase = time*p.animation.speed
          if (p.animation.kind==='bob') object.position.y = p.position[1]+.25*Math.sin(phase)
          else {
            object.quaternion.copy(base)
            object.rotateZ(p.animation.kind==='spin'?phase:.13*Math.sin(phase))
          }
          object.updateMatrix()
        }
        object.matrix.elements[14] = z
        mesh.setMatrixAt(count,object.matrix)
        mesh.setColorAt(count++,color)
      }
      mesh.count = count
      mesh.visible = count > 0
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    })
    group.add(mesh)
  }
  return {group,pieces,update(distance:number,time:number) {
    for (const update of updates) update(distance,time)
  }}
}
