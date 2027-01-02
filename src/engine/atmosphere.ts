import * as T from 'three'
import type { Stage } from '../themes/schema'
import { depth, randomSource, type scenery } from './scenery'

// Bake a gradient and two ridgelines into one unlit cylindrical panorama.
function panorama(stage:Stage) {
  const a = stage.atmosphere!
  const rand = randomSource(stage.seed ?? 1)
  const top = new T.Color(a.top), horizon = new T.Color(a.horizon)
  const ground = new T.Color(stage.track).lerp(new T.Color(stage.fog),.22)
  const positions:number[] = [], colors:number[] = [], indices:number[] = []
  for (const layer of [0,1,2]) {
    const radius = 60-9*layer
    const tint = horizon.clone().lerp(ground,layer*.36)
    const first = positions.length/3
    for (let i=0;i<=128;i++) {
      const angle = i*Math.PI/64
      const x = radius*Math.sin(angle), z = radius*Math.cos(angle)
      const ridge = (3-layer)*(2+4*rand()+1.5*Math.sin(angle*9))
      positions.push(x,-60,z, x,0,z, x,layer ? ridge : 26,z, x,65,z)
      colors.push(...ground.toArray(),...tint.toArray(),...(layer?tint:top).toArray(),...top.toArray())
      if (!i) continue
      for (let j=0;j<(layer?2:3);j++) {
        const k = first+(i-1)*4+j
        indices.push(k,k+4,k+1,k+1,k+4,k+5)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false,depthWrite:false
  }))
  mesh.renderOrder = -1
  return mesh
}

export function atmosphere(stage:Stage, scene:ReturnType<typeof scenery>) {
  const a = stage.atmosphere!
  const sky = panorama(stage)
  const light = new T.DirectionalLight(a.color,1.8)
  light.position.fromArray(a.direction).normalize()
  const {kind,density,speed} = a.particles
  const random = randomSource(stage.seed ?? 1)
  const motes = Array.from({length:density},()=>[random()*26-13,random()*13,random()*36])
  const halos = a.bloom ? scene.pieces.filter(p=>(p.emissive || p.shape==='strip') && Math.max(...p.size)<4) : []
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array((density+halos.length)*3),3)
  const colors:number[] = []
  const palette = {snow:['#ffffff'],embers:['#ff843d'],fireflies:['#fff57a'],
    bubbles:['#9efaff'],confetti:[stage.accent,'#ff5696','#41edd4','#ffffff']}
  for (let i=0;i<density;i++) {
    const choices = palette[kind]
    colors.push(...new T.Color(choices[i%choices.length]).toArray(),kind==='bubbles' ? 2 : 1)
  }
  for (const p of halos) colors.push(...new T.Color(p.color).toArray(),0)
  geometry.setAttribute('position',positions)
  geometry.setAttribute('tint',new T.Float32BufferAttribute(colors,4))
  const material = new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{bloom:{value:a.bloom ?? 0}},
    vertexShader:`
      attribute vec4 tint;
      varying vec4 vTint;
      void main(){
        vTint=tint;
        vec4 p=modelViewMatrix*vec4(position,1.);
        if(tint.a==0.) p.z+=.16;
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp((tint.a==0.?425.:36.)/max(1.,-p.z),2.,90.);
      }`,
    fragmentShader:`
      uniform float bloom;
      varying vec4 vTint;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float alpha=vTint.a==0.?bloom*pow(max(0.,1.-d),2.):
          (vTint.a==2.?1.-smoothstep(.0,.26,abs(d-.7)):1.-smoothstep(.25,1.,d));
        gl_FragColor=vec4(vTint.rgb,alpha);
        #include <colorspace_fragment>
      }`
  })
  const points = new T.Points(geometry,material)
  points.frustumCulled = false
  scene.group.add(sky,light,points)
  return (distance:number,time:number,reduced:boolean)=>{
    sky.rotation.y = reduced ? 0 : distance*.002
    const t = time*speed
    const fall = kind==='snow'||kind==='confetti'
    for (let i=0;i<density;i++) {
      const [x,y,z] = motes[i]
      const height = kind==='fireflies' ? y+.5*Math.sin(t+i) : T.MathUtils.euclideanModulo(y+(fall?-t:t),13)
      positions.setXYZ(i,x+.6*Math.sin(t*1.7+i),height,-2-T.MathUtils.euclideanModulo(z-(reduced?0:distance),36))
    }
    halos.forEach((p,i)=>{
      const dy = p.animation?.kind==='bob' ? .25*Math.sin(time*p.animation.speed) : 0
      positions.setXYZ(density+i,p.position[0],p.position[1]+dy,depth(p,distance))
    })
    positions.needsUpdate = true
  }
}
