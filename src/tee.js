import * as THREE from 'three'
import { load } from './logo.js'
export async function teeGeometry() {
  const [m, b] = await load('tee'), f = new Float32Array(b, 0, m.verts * m.stride), ib = new THREE.InterleavedBuffer(f, m.stride), g = new THREE.BufferGeometry()
  const at = (n, s, o) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, s, o))
  // layout: position, normal, panel(u, v, side), edge(neck, neckArc, hem, armhole), ao(out, in)
  at('position', 3, 0); at('normal', 3, 3); at('aPanel', 3, 6); at('aEdge', 4, 9); at('aAo', 2, 13)
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, m.verts * m.stride * 4, m.index), 1)); g.computeBoundingSphere(); return g
}
const loader = new THREE.TextureLoader(), cache = {}
export const art = name => cache[name] ??= new Promise(res => loader.load(`${import.meta.env.BASE_URL}prints/${name}.webp`, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const ok = () => res(t); t.image.decode ? t.image.decode().then(ok, ok) : ok() }, undefined, () => res(new THREE.Texture())))

export async function teeMaterial(p, tile, mist) {
  const [front, back, label] = await Promise.all([art(p.front.art), art(p.back.art), art('wordmark')])
  const rect = (o, t) => new THREE.Vector4(o.x, o.y, o.w, o.w * (t.image?.height || 1) / (t.image?.width || 1))
  const u = { tNoise: { value: tile }, tFront: { value: front }, tBack: { value: back }, tLabel: { value: label }, uFr: { value: rect(p.front, front) }, uBr: { value: rect(p.back, back) }, uBase: { value: new THREE.Color(p.cloth.base) }, uFade: { value: new THREE.Color(p.cloth.fade) }, uWash: { value: p.cloth.wash }, uFog: { value: 0 }, uMistC: { value: mist } }
  const m = new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide, sheen: .35, sheenRoughness: .6, sheenColor: new THREE.Color(p.cloth.fade), envMapIntensity: .62 })
  m.userData.u = u; m.customProgramCacheKey = () => 'tee'
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPanel; attribute vec4 aEdge; attribute vec2 aAo; varying vec3 vP; varying vec4 vE; varying vec2 vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=aPanel; vE=aEdge; vAo=aAo;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying vec3 vP; varying vec4 vE; varying vec2 vAo; uniform sampler2D tNoise,tFront,tBack,tLabel; uniform vec4 uFr,uBr; uniform vec3 uBase,uFade,uMistC; uniform float uWash,uFog;
      float ink=0.; float inkL=0.;
      vec4 decal(sampler2D t,vec4 r,vec2 p){ vec2 q=(p-r.xy)/r.zw+.5; vec4 c=texture2D(t,q); vec2 e=step(0.,q)*step(q,vec2(1.)); c.a*=e.x*e.y; return c; }
      float band(float d,float c,float w){ return smoothstep(w,0.,abs(d-c)); }
      float weave(){ // height in cm: collar rib, stitches, seams, slub
        float px=length(fwidth(vP.xy)); float n=texture2D(tNoise,vP.xy*.045+vP.z*.31).r; float n2=texture2D(tNoise,vP.xy*.013+vP.z*.17+.2).r;
        float h=(n-.5)*.10+(n2-.5)*.34*smoothstep(1.,7.,vE.z);
        float rib=1.-smoothstep(2.05,2.25,vE.x); h+=rib*(sin(vE.y*19.)*.045*smoothstep(.16,.05,px)+.07); h-=band(vE.x,2.25,.16)*.12;
        float hem=1.-smoothstep(2.15,2.4,vE.z); h+=hem*.045-band(vE.z,2.35,.16)*.08;
        float arc=vP.x*.75+vP.y*.66; float dash=smoothstep(-.2,.3,sin(arc*15.)); float fine=smoothstep(.10,.03,px);
        h+=fine*dash*.05*(band(vE.z,2.0,.07)+band(vE.z,1.45,.07)+band(vE.x,2.55,.07)+band(vE.w,.35,.07)); 
        h-=band(vE.w,0.,.22)*.13; h+=smoothstep(.0,.35,vE.w)*.03;
        h+=sin(vP.x*32.)*.006*smoothstep(.07,.02,px); return h; }`)
      .replace('#include <map_fragment>', /* glsl */`
        mat2 R2=mat2(.8,.6,-.6,.8),R3=mat2(.28,.96,-.96,.28); float nA=texture2D(tNoise,vP.xy*.0193+vP.z*.37).r, nB=texture2D(tNoise,R2*vP.xy*.0367+vP.z*.21).r, nC=texture2D(tNoise,R3*vP.xy*.0791+vP.z*.13).r;
        float acid=smoothstep(.30,.80,nA*.22+nB*.33+nC*.45); float wear=max(band(vE.z,2.2,.5),band(vE.w,.1,.5)*.6)*.38+(1.-smoothstep(0.,.45,min(vE.z,vE.x)))*.55+band(vE.x,2.2,.4)*.4;
        vec3 cloth=mix(uBase,uFade,clamp(acid*uWash*.62+wear*(nB*.9+.1)*min(1.,uWash*1.1),0.,1.)); cloth*=.93+.14*nC; cloth*=1.-.42*band(vE.x,2.25,.22)-.30*band(vE.w,0.,.2)-.22*band(vE.z,2.35,.18); cloth*=1.-.10*(1.-smoothstep(2.05,2.25,vE.x));
        if(gl_FrontFacing){ vec4 d=vP.z<.5?decal(tFront,uFr,vP.xy):decal(tBack,uBr,vec2(-vP.x,vP.y)); ink=d.a*step(vP.z,1.5); float crack=smoothstep(.16,.24,nC*.6+nB*.4); ink*=mix(.72,1.,crack); inkL=dot(d.rgb,vec3(.3,.5,.2)); cloth=mix(cloth,d.rgb,ink); }
        else { cloth*=.82; vec2 q=vP.xy; vec4 l=decal(tLabel,vec4(0.,-7.4,4.6,1.5),q); float tag=step(abs(q.x),3.1)*step(abs(q.y+7.4),1.35)*step(.5,vP.z)*step(vP.z,1.5); cloth=mix(cloth,mix(vec3(.86,.89,.93),vec3(.03,.05,.1),l.a),tag); }
        diffuseColor.rgb=cloth;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.94,.30,ink*smoothstep(.02,.4,inkL));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=ink*.42*smoothstep(.02,.5,inkL);')
      .replace('#include <normal_fragment_maps>', /* glsl */`{ float h=weave()+ink*.02; vec3 P=-vViewPosition*10.; vec3 sx=dFdx(P),sy=dFdy(P); vec2 dh=vec2(dFdx(h),dFdy(h)); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1)*faceDirection; vec3 gr=sign(det)*(dh.x*r1+dh.y*r2); normal=normalize(abs(det)*normal-gr*.85); }`)
      .replace('#include <aomap_fragment>', 'float ao=gl_FrontFacing?vAo.x:vAo.y; ao=mix(ao,ao*ao,.35); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao; reflectedLight.directDiffuse*=mix(ao,1.,.35); reflectedLight.directSpecular*=mix(ao,1.,.3); sheenSpecularIndirect*=ao; sheenSpecularDirect*=ao;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(uMistC,1.)).rgb,uFog);')
  }
  return m
}
