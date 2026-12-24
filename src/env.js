import * as THREE from 'three'
import { sky } from './hours.js'
// A stylised reflection world: sky above, a bright cloud band, a hard dark horizon. That contrast is what reads as chrome.
export class Env {
  constructor(renderer, tile) {
    this.pm = new THREE.PMREMGenerator(renderer); this.hour = -99; this.rt = null
    const u = this.u = { z: { value: sky.zenith }, m: { value: sky.mid }, h: { value: sky.horizon }, l: { value: sky.light }, a: { value: sky.ambient }, s: { value: sky.dir }, p: { value: 1 }, n: { value: tile } }
    this.scene = new THREE.Scene()
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */`varying vec3 d; uniform vec3 z,m,h,l,a,s; uniform float p; uniform sampler2D n;
        void main(){ vec3 v=normalize(d); float y=v.y; float az=atan(v.x,v.z)/6.2832; float w=texture2D(n,vec2(az*2.,y*.6+.2)).r; float yy=y+(w-.5)*.16;
          vec3 c=mix(h*1.15,m,smoothstep(.05,.42,yy)); c=mix(c,z*.8,smoothstep(.35,.95,yy));
          vec3 cloud=mix(a,l*p,.62)*1.35; c=mix(c,cloud,smoothstep(.0,.05,yy)*(1.-smoothstep(.12,.34,yy))*.95);
          vec3 g=mix(a*.12+m*.04,a*.95+h*.18,smoothstep(-.06,-.75,y)); g=mix(g,cloud*.8,smoothstep(-.30,-.36,yy)*smoothstep(-.52,-.44,yy)*.75);
          c=mix(g,c,smoothstep(-.035,.015,yy));
          float k=max(dot(v,s),0.); c+=l*p*(pow(k,90.)*9.+pow(k,9.)*.5);
          c+=vec3(1.)*smoothstep(.80,.86,y)*1.5*(.35+.65*clamp(p,0.,1.)); // soft box overhead
          float L=dot(c,vec3(.25,.6,.15)); c=mix(vec3(L),c,.42); gl_FragColor=vec4(c,1.); }` })))
  }
  update(force) {
    if (!force && Math.abs(sky.hour - this.hour) < .12) return false
    this.hour = sky.hour; this.u.p.value = sky.power
    const old = this.rt; this.rt = this.pm.fromScene(this.scene, 0, .1, 50); this.texture = this.rt.texture; old?.dispose(); return true
  }
}
