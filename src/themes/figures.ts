import type { Part } from './schema'

// Original CC0 miniatures. Coordinates face +Z, with the feet at Y=0.
function sculpt(draw: (part: (color:string, x:number, y:number, z:number,
  w:number, h:number, d:number, shape?:Part['shape']) => void) => void) {
  const parts: Part[] = []
  draw((color,x,y,z,w,h,d,shape='box')=>parts.push({color,shape,position:[x,y,z],size:[w,h,d]}))
  return parts
}

const ink = '#201536', snow = '#fff6d9', steel = '#8ca6d4', gold = '#ffb832'
function pig(trim:string) {
  return sculpt(p=>{
    const pink = '#ff83a9'
    p(trim,0,.73,0,1.1,1,.86)
    p(pink,0,1.63,0,1.48,1.22,1.1)
    p(ink,0,1.74,.57,1.5,.36,.1)
    p('#ff5478',0,1.38,.7,.8,.42,.34)
    p(trim,0,.75,.46,.75,.13,.12,'strip')
    for (const side of [-1,1]) {
      p(ink,side*.34,.2,0,.31,.4,.48)
      p(pink,side*.66,.92,0,.28,.55,.38)
      p(pink,side*.52,2.36,0,.46,.6,.5,'cone')
      p('#baffff',side*.37,1.76,.64,.17,.16,.07,'strip')
      p(ink,side*.18,1.38,.88,.13,.19,.08)
    }
  })
}

const wolf = sculpt(p=>{
  p('#563d83',0,1.16,0,.55,1.28,.53)
  p('#ff2152',0,1.42,0,.9,.17,.66,'strip')
  p('#7668ba',0,1.95,0,1.3,.89,.93)
  p(snow,0,1.74,.55,.78,.42,.75)
  p(ink,0,1.89,.93,.36,.25,.18)
  for (const side of [-1,1]) {
    p(ink,side*.19,.34,0,.21,.68,.3)
    p(steel,side*.42,1.03,0,.19,.63,.29)
    p('#7668ba',side*.48,2.57,0,.43,.77,.63,'cone')
    p('#ff2152',side*.48,2.53,.12,.25,.49,.4,'cone')
    p(ink,side*.35,2.09,.47,.48,.29,.12)
    p('#ff3939',side*.35,2.08,.54,.32,.11,.06,'strip')
    p(snow,side*.26,1.48,.79,.12,.23,.13)
  }
})

function guard(kind:'scout'|'soldier'|'hunter') {
  return sculpt(p=>{
    const coat = kind === 'soldier' ? steel : kind === 'hunter' ? '#15945e' : '#a949dd'
    p(coat,0,1,0,1,1.3,.6)
    p(ink,0,.84,.31,1.05,.18,.1)
    p(gold,0,.84,.4,.24,.2,.09)
    p('#ffaf77',0,1.94,0,.94,.83,.79)
    p(ink,0,1.98,.41,1,.3,.08)
    p(coat,0,2.31,0,1.47,.18,1.08)
    p(coat,0,2.62,0,1.17,.76,.94,kind==='soldier'?'cylinder':'cone')
    if (kind==='hunter') p('#fa3541',.39,2.67,0,.2,.57,.1)
    if (kind==='soldier') {
      p(gold,0,2.74,0,.18,.52,1.03)
      p('#932346',0,1,.51,1.28,1.39,.27)
      p(gold,0,1,.66,.18,1.28,.08)
      p(gold,0,1.2,.66,1.18,.18,.08)
    }
    for (const side of [-1,1]) {
      p(ink,side*.28,.25,0,.35,.5,.53)
      p(coat,side*.58,1.17,0,.24,.8,.36)
      p(snow,side*.23,1.98,.48,.13,.11,.08,'strip')
    }
    p('#b66239',.79,1.39,.12,.09,2.54,.09)
    p(kind==='scout'?'#62ffcc':gold,.79,2.69,.12,.38,.56,.38,'cone')
  })
}

const apple = sculpt(p=>{
  p('#572f28',0,2.23,0,.15,.78,.15)
  p('#78eb35',.37,2.46,0,.65,.25,.37)
  for (const side of [-1,1]) {
    const skin = side<0 ? '#fff2a4' : '#ff183c'
    p(skin,side*.54,1.08,0,1.08,1.75,1.72)
    p(skin,side*.46,.22,0,.86,.44,1.27)
    p(skin,side*.55,2,0,.82,.3,1.39)
    p(snow,side*.7,1.66,.88,.29,.2,.07,'strip')
  }
  // Skull stamp on the poisoned half.
  p(snow,.52,1.06,.9,.67,.53,.08,'strip')
  p(snow,.52,.77,.9,.4,.28,.08,'strip')
  for (const x of [.38,.66]) p(ink,x,1.08,.96,.15,.2,.08)
})

function line(parts:Part[]) {
  return [-1.86,0,1.86].flatMap(offset=>parts.map(part=>({
    ...part, position:[part.position[0]+offset,part.position[1],part.position[2]]
  })))
}
const soldier = guard('soldier')
export const figures = {
  rose:pig('#fb315a'), mint:pig('#03b59e'), sun:pig(gold),
  apple, wolf, soldier, hunter:guard('hunter'), scout:guard('scout'),
  wolves:line(wolf), shields:line(soldier)
}
