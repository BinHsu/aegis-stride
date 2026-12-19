import * as T from 'three'
import type { Recipe } from '../themes/schema'

// Read only packed triangle data. No scene graph, material, URI or extension
// resolution is delegated to a loader. Invalid input keeps the procedural art.
export function model(url: string, recipe: Recipe, offsets: number[][]) {
  try {
    if (!url.startsWith('data:') || url.length > 1400000) return
    const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0))
    const header = new DataView(bytes.buffer)
    const word = (at: number) => header.getUint32(at,true)
    if (word(0)!==0x46546c67 || word(4)!==2 || word(8)!==bytes.length || word(16)!==0x4e4f534a) return
    const end = 20 + word(12)
    if (word(end+4)!==0x004e4942 || end+8+word(end)!==bytes.length) return
    const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)))
    if (json.buffers.length!==1 || json.buffers[0].uri !== undefined ||
        json.images || json.textures || json.extensionsRequired || json.meshes.length!==1) return
    const [p] = json.meshes[0].primitives
    if (json.meshes[0].primitives.length!==1 || (p.mode ?? 4)!==4) return
    function read(id: number, positions: boolean) {
      const a = json.accessors[id], view = json.bufferViews[a.bufferView]
      const Type = positions ? Float32Array : a.componentType===5123 ? Uint16Array : Uint32Array
      const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0)
      const n = a.count * (positions ? 3 : 1)
      if (view.buffer!==0 || view.byteStride || a.sparse || !Number.isInteger(start) || start<0 ||
          !Number.isInteger(a.count) || a.count<3 || n>60000 ||
          (positions ? a.type!=='VEC3' || a.componentType!==5126 :
            a.type!=='SCALAR' || ![5123,5125].includes(a.componentType))) throw Error('Invalid accessor')
      return new Type(bytes.buffer, end+8+start,n)
    }
    const coords = read(p.attributes.POSITION,true)
    if (!coords.every(v=>Number.isFinite(v) && Math.abs(v)<1e6)) return
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(coords,3))
    if (p.indices !== undefined) {
      const ids = read(p.indices,false)
      if (ids.length%3 || ids.some(i=>i>=coords.length/3)) return
      geo.setIndex(new T.BufferAttribute(ids,1))
    } else if (coords.length%9) return
    geo.computeVertexNormals()
    geo.center()
    const extent = geo.boundingBox!.getSize(new T.Vector3())
    if (Math.min(...extent.toArray())<1e-6) return
    const box = new T.Box3()
    for (const part of recipe.parts) {
      box.union(new T.Box3().setFromCenterAndSize(new T.Vector3().fromArray(part.position),new T.Vector3().fromArray(part.size)))
    }
    const size = box.getSize(new T.Vector3()).divide(extent)
    const center = box.getCenter(new T.Vector3())
    const mesh = new T.InstancedMesh(geo,new T.MeshLambertMaterial({color:recipe.parts[0].color}),offsets.length)
    offsets.forEach((pos,i)=>mesh.setMatrixAt(i,new T.Matrix4().makeScale(size.x,size.y,size.z)
      .setPosition(new T.Vector3().fromArray(pos).add(center))))
    return mesh
  } catch {
    return undefined
  }
}
