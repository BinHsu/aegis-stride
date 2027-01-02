import { model } from './model'
import * as T from 'three'
import type { Hazard, Recipe, Stage } from '../themes/schema'

// Bake repeated pieces into one instanced draw per shape and surface.
type Part = Recipe['parts'][number]
function batch(parts: Part[]) {
  const group = new T.Group()
  for (const shape of ['box', 'cone', 'cylinder', 'strip'] as const) {
    const pieces = parts.filter(p => p.shape === shape)
    if (!pieces.length) continue
    const geometry = shape === 'cone' ? new T.ConeGeometry(.5, 1, 6)
      : shape === 'cylinder' ? new T.CylinderGeometry(.5, .5, 1, 8) : new T.BoxGeometry()
    const material = shape === 'strip' ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial()
    const mesh = new T.InstancedMesh(geometry, material, pieces.length)
    pieces.forEach(({size, position, color}, i) => {
      mesh.setMatrixAt(i, new T.Matrix4().makeScale(size[0], size[1], size[2]).setPosition(new T.Vector3().fromArray(position)))
      mesh.setColorAt(i, new T.Color(color))
    })
    group.add(mesh)
  }
  return group
}

export function obstacle(stage: Stage, key: Hazard, url?: string) {
  const offsets = [[0,0,0]]
  if (key === 'left' || key === 'right') offsets.push([key === 'left' ? 2 : -2,0,0])
  const mesh = url && model(url,stage.obstacles[key].recipe,offsets)
  if (mesh) return new T.Group().add(mesh)
  const { parts } = stage.obstacles[key].recipe
  if (key !== 'left' && key !== 'right') return batch(parts)
  return batch([...parts, ...parts.map(p => ({ ...p, position: [
    p.position[0] + (key === 'left' ? 2 : -2), p.position[1], p.position[2],
  ] }))])
}

export const loopLength = 120
export function boulevard(stage: Stage, url?: string) {
  const offsets = Array.from({length:30},(_,i)=>[i%2 ? 5 : -5,0,16-8*Math.floor(i/2)])
  const mesh = url && model(url,stage.props,offsets)
  const parts: Part[] = []
  const box = (position: number[], size: number[], color: string, lit = false) =>
    parts.push({ shape: lit ? 'strip' : 'box', position, size, color })
  for (let i = 0; i < 15; i++) {
    const z = 16 - i * 8
    box([0,-.2,z], [6,.4,8], stage.track)
    for (const sign of [-1,1]) {
      box([sign,.01,z], [.05,.02,4], stage.accent, true)
      box([3*sign,.08,z], [.14,.16,8], stage.accent, true)
      if (!mesh) for (const p of stage.props.parts) {
        const [x,y,d] = p.position
        parts.push({...p, position: [sign*(5+x),y,z+d]})
      }
      const height = 4 + ((i*17 + sign*3 + 13) % 11)
      if (stage.backdrop === 'forest') {
        box([sign*10,height/4,z], [1,height/2,1], stage.track)
        for (const y of [.5,.75]) parts.push({
          shape:'cone', size:[7,height*.7,7], position:[10*sign,height*y,z],
          color:y === .5 ? stage.track : stage.fog
        })
        continue
      }
      box([10*sign,height/2-1,z], [5,height,7], stage.track)
      for (let y = 1; y < height-1; y += 2)
        box([7.48*sign,y,z], [.05,.12,5], stage.accent, true)
    }
  }
  const group = batch(parts)
  if (mesh) group.add(mesh)
  return group
}

export function release(group: T.Group) {
  group.removeFromParent()
  group.traverse(node => {
    if (node instanceof T.Mesh || node instanceof T.Points) {
      node.geometry.dispose()
      node.material.dispose()
      if (node instanceof T.InstancedMesh) node.dispose()
    }
  })
}
