export const hazards = ['jump','big_jump','jet','duck','left','right','one_two','sprint'] as const
export type Hazard = typeof hazards[number]
export type Part = {
  shape: 'box' | 'cone' | 'cylinder' | 'strip'
  size: number[]
  position: number[]
  color: string
}
export type Recipe = { glb?: string; parts: Part[] }
export type Stage = {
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
export type ThemePack = { id: string; title: string; stages: Stage[] }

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
  fields(pack, ['id','title','stages'], 'pack')
  requireField(typeof pack.id === 'string' && pack.id.length <= 64 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(pack.id)
    && (folder === undefined || folder === pack.id), 'id (expected lowercase slug matching folder)')
  title(pack.title, 'title')
  requireField(Array.isArray(pack.stages) && pack.stages.length >= 1 && pack.stages.length <= 24, 'stages')
  let previous = -1
  for (const [index, stage] of pack.stages.entries()) {
    const key = `stages[${index}]`
    fields(stage, ['music','backdrop','title','start','sky','fog','track','accent','light','props','obstacles'], key)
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
