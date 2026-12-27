import type { Victory } from './schema'

const trophy: Victory = {
  viewBox:[0,0,640,320],
  paths:[
    {fill:'#382663',d:'M0 0L640 0L640 320L0 320Z'},
    {fill:'#46fce0',d:'M30 140L80 130L95 80L110 130L160 140L110 155L95 205L80 155Z'},
    {fill:'#46fce0',d:'M480 140L530 130L545 80L560 130L610 140L560 155L545 205L530 155Z'},
    {fill:'#ffcf44',d:'M320 28L357 102L449 122L382 184L400 271L320 228L240 271L258 184L191 122L283 102Z'},
    {fill:'#fff5bc',d:'M320 55L320 160L225 132L294 118Z'}
  ]
}

export function victoryScene(scene?:Victory) {
  return scene ?? trophy
}

export function drawVictory(canvas:SVGSVGElement, scene?:Victory) {
  const {viewBox,paths} = victoryScene(scene)
  canvas.setAttribute('viewBox',viewBox.join(' '))
  canvas.replaceChildren(...paths.map(({fill,d})=>{
    const path = document.createElementNS('http://www.w3.org/2000/svg','path')
    path.setAttribute('d',d)
    path.setAttribute('fill',fill)
    return path
  }))
}
