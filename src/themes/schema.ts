export const hazards = ['jump','big_jump','jet','duck','left','right','one_two','sprint'] as const
export type Hazard = typeof hazards[number]
export type Part = {
  shape: 'box' | 'cone' | 'cylinder' | 'strip' | 'sphere' | 'torus'
  rotation?: number[]
  emissive?: number
  animation?: {kind:'spin'|'bob'|'sway'; speed:number}
  size: number[]
  position: number[]
  color: string
}
export type Recipe = { glb?: string; parts: Part[] }
export type Atmosphere = {
  top:string; horizon:string; near:number; far:number; direction:number[]; color:string
  particles:{kind:'snow'|'embers'|'bubbles'|'fireflies'|'confetti'; density:number; speed:number}
  bloom?:number; vignette?:number
}
type Scenery = {parts:Part[]}
export type Stage = {
  atmosphere?: Atmosphere
  seed?: number
  landmarks?: (Scenery & {distance:number})[]
  gates?: Scenery & {interval:number}
  propSets?: (Scenery & {
    side:'left'|'right'|'both'; weight:number; spacingJitter:number; scaleJitter:number; rotation:number
  })[]
  music?: { bpm?: number; scale?: 'major' | 'minor' }
  backdrop?: 'city' | 'forest'
  title: string
  start: number
  sky: string
  fog: string
  track: string
  accent: string
  light: number
  props: Recipe
  obstacles: Record<Hazard, { recipe: Recipe; weight: number; cue: number }>
}
export type ThemePack = { version?: 2; id: string; title: string; stages: Stage[] }

// Bounding envelopes in world units: width, minimum Y, maximum Y, depth.
const envelopes: Record<Hazard | 'props', number[]> = {
  jump: [6,0,.75,1], big_jump: [6,0,1.35,1], jet: [6,0,.1,5], duck: [6,1.2,3,1],
  left: [2,0,3,2], right: [2,0,3,2], one_two: [6,0,3,1], sprint: [6,0,3,1],
  props: [4,0,10,4]
}

function requireField(ok: unknown, path: string): asserts ok {
  if (!ok) throw Error(`Invalid ${path}`)
}
function fields(value: unknown, keys: readonly string[], path: string): asserts value is Record<string,unknown> {
  requireField(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(key => keys.includes(key)), path)
}
function range(value: unknown, min: number, max: number, path: string): asserts value is number {
  requireField(typeof value === 'number' && value >= min && value <= max, path + ' (expected number from ' + min + ' to ' + max + ')')
}
function title(value: unknown, path: string) {
  requireField(typeof value === 'string' && value.trim() && value.length <= 80 && !/[<>\x00-\x1f]/.test(value), path)
}
function color(value: unknown, path: string) {
  requireField(typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value), path + ' (expected #RRGGBB)')
}
function vector(value:unknown, limit:number, path:string) {
  requireField(Array.isArray(value) && value.length === 3, path)
  for (const n of value) range(n,-limit,limit,path)
}

function decoration(parts:unknown, props:boolean, path:string) {
  requireField(Array.isArray(parts) && parts.length && parts.length <= (props ? 32 : 128),path)
  for (const [i,p] of parts.entries()) {
    const key = path + '.parts[' + i + ']'
    fields(p,['shape','size','position','color','rotation','animation','emissive'],key)
    requireField(['box','strip','cone','cylinder','sphere','torus'].includes(p.shape as string),key+'.shape')
    color(p.color,key+'.color')
    vector(p.position,40,key+'.position')
    vector(p.size,40,key+'.size')
    for (const n of p.size as number[]) range(n,.01,40,key+'.size')
    if ('rotation' in p) vector(p.rotation,2*Math.PI,key+'.rotation')
    if ('emissive' in p) range(p.emissive,0,4,key+'.emissive')
    if ('animation' in p) {
      fields(p.animation,['kind','speed'],key+'.animation')
      requireField(['spin','bob','sway'].includes(p.animation.kind as string),key+'.animation.kind')
      range(p.animation.speed,0,4,key+'.animation.speed')
    }
    // Enclose all orientations throughout motion, including the largest jittered scale.
    const part = p as Part
    const [x,y,z] = part.position, [w,h,d] = part.size
    const bob = part.animation?.kind === 'bob' ? .25 : 0
    const rotates = part.rotation?.some(Boolean) || (part.animation && !bob)
    const radius = rotates ? Math.hypot(w,h,d)/2 : 0
    if (props) {
      requireField(Math.hypot(x,z) + (radius || Math.hypot(w,d)/2) <= 2.3 &&
        Math.abs(y) + h/2 <= 10,key+'.propBounds')
    } else {
      requireField(Math.abs(x)-(radius || w/2) >= 3.5 || y-(radius || h/2)-bob >= 5,key+'.trackClearance')
    }
  }
}

function scenery(stage:Record<string,unknown>, key:string) {
  if ('seed' in stage) {
    range(stage.seed,1,99999,key+'.seed')
    requireField(Number.isInteger(stage.seed),key+'.seed')
  }
  if ('atmosphere' in stage) {
    const a = stage.atmosphere, path = key+'.atmosphere'
    fields(a,['top','horizon','near','far','direction','color','particles','bloom','vignette'],path)
    for (const name of ['top','horizon','color']) color(a[name],path+'.'+name)
    range(a.near,0,30,path+'.near')
    range(a.far,Math.max(40,a.near+10),100,path+'.far')
    vector(a.direction,100,path+'.direction')
    requireField((a.direction as number[]).some(Boolean),path+'.direction')
    for (const name of ['bloom','vignette']) if (name in a) range(a[name],0,1,path+'.'+name)
    const p = a.particles
    fields(p,['kind','speed','density'],path+'.particles')
    requireField(['snow','embers','bubbles','fireflies','confetti'].includes(p.kind as string),path+'.particles.kind')
    range(p.speed,0,3,path+'.particles.speed')
    range(p.density,0,300,path+'.particles.density')
    requireField(Number.isInteger(p.density),path+'.particles.density')
  }
  if ('gates' in stage) {
    fields(stage.gates,['interval','parts'],key+'.gates')
    range(stage.gates.interval,32,240,key+'.gates.interval')
    decoration(stage.gates.parts,false,key+'.gates')
  }
  for (const name of ['landmarks','propSets']) {
    if (!(name in stage)) continue
    const items = stage[name], props = name === 'propSets'
    requireField(Array.isArray(items) && items.length && items.length <= (props ? 8 : 3), key+'.'+name)
    for (const [i,item] of items.entries()) {
      const path = key+'.'+name+'['+i+']'
      if (props) {
        fields(item,['parts','weight','side','spacingJitter','scaleJitter','rotation'],path)
        requireField(['both','left','right'].includes(item.side as string),path+'.side')
        range(item.weight,1,10,path+'.weight')
        range(item.spacingJitter,0,2,path+'.spacingJitter')
        range(item.scaleJitter,0,.25,path+'.scaleJitter')
        range(item.rotation,0,Math.PI,path+'.rotation')
      } else {
        fields(item,['distance','parts'],path)
        range(item.distance,5,10000,path+'.distance')
      }
      decoration(item.parts,props,path)
    }
  }
}

function geometry(value: unknown, kind: keyof typeof envelopes, path: string) {
  fields(value, ['glb','parts'], path)
  if ('glb' in value) requireField(typeof value.glb === 'string' && /^[a-z0-9-]{1,64}\.glb$/.test(value.glb), path + '.glb')
  requireField(Array.isArray(value.parts) && value.parts.length >= 1 && value.parts.length <= 32, path + '.parts')
  const [width, low, high, depth] = envelopes[kind]
  const limits = [[-width/2,width/2],[low,high],[-depth/2,depth/2]]
  for (const [i, part] of value.parts.entries()) {
    const key = `${path}.parts[${i}]`
    fields(part, ['shape','size','position','color'], key)
    requireField(typeof part.shape === 'string' && ['box','cone','cylinder','strip'].includes(part.shape), key + '.shape')
    color(part.color, key + '.color')
    requireField(Array.isArray(part.size) && Array.isArray(part.position) &&
      part.size.length === 3 && part.position.length === 3, key)
    for (const [axis,[min,max]] of limits.entries()) {
      const size = part.size[axis]
      range(size, .01, max-min, key + '.size[' + axis + ']')
      range(part.position[axis], min + size/2 - 1e-8, max - size/2 + 1e-8, key + '.position[' + axis + ']')
    }
  }
}

export function parsePack(raw: string, folder?: string): ThemePack {
  const pack: unknown = JSON.parse(raw)
  fields(pack, ['id','title','stages','version'], 'pack')
  if ('version' in pack) requireField(pack.version === 2,'version')
  requireField(typeof pack.id === 'string' && pack.id.length <= 64 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(pack.id)
    && (folder === undefined || folder === pack.id), 'id (expected lowercase slug matching folder)')
  title(pack.title, 'title')
  requireField(Array.isArray(pack.stages) && pack.stages.length >= 1 && pack.stages.length <= 24, 'stages')
  let previous = -1
  for (const [index, stage] of pack.stages.entries()) {
    const key = `stages[${index}]`
    const extensions = pack.version === 2 ? ['atmosphere','seed','propSets','landmarks','gates'] : []
    fields(stage, [...extensions,'music','backdrop','title','start','sky','fog','track','accent','light','props','obstacles'], key)
    scenery(stage,key)
    if ('music' in stage) {
      const music = stage.music
      fields(music, ['bpm','scale'], key + '.music')
      if ('bpm' in music) range(music.bpm, 60, 200, key + '.music.bpm')
      if ('scale' in music) requireField(music.scale === 'major' || music.scale === 'minor', key + '.music.scale')
    }
    if ('backdrop' in stage) requireField(stage.backdrop === 'city' || stage.backdrop === 'forest',
      key + '.backdrop (expected city or forest)')
    title(stage.title, key + '.title')
    range(stage.start, 0, 1, key + '.start')
    requireField(index === 0 ? stage.start === 0 : stage.start > previous && stage.start < 1, key + '.start (begin at 0, then increase strictly below 1)')
    previous = stage.start
    range(stage.light, .2, 3, key + '.light')
    for (const field of ['sky','fog','track','accent']) color(stage[field], key + '.' + field)
    geometry(stage.props, 'props', key + '.props')
    fields(stage.obstacles, hazards, key + '.obstacles')
    for (const hazard of hazards) {
      const item = stage.obstacles[hazard]
      const path = key + '.obstacles.' + hazard
      fields(item, ['recipe','weight','cue'], path)
      geometry(item.recipe, hazard, path + '.recipe')
      range(item.weight, 1, 10, path + '.weight')
      range(item.cue, 80, 1600, path + '.cue')
    }
  }
  return pack as ThemePack
}
