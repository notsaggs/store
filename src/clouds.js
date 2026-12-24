import * as THREE from 'three'
import { sky } from './hours.js'

const VS = /* glsl */`out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`
const tri = new THREE.BufferGeometry()
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
const cam = new THREE.Camera()
const pass = (fragmentShader, uniforms, extra = {}) => {
  const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra }))
  m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { scene: s, u: uniforms, mat: m.material }
}

// ---- tileable Perlin-Worley volume, baked on the GPU once -------------------------------------
const NOISE = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform float uZ;
vec3 h3(vec3 p,float f){ p=mod(p,f); uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u); q=(q.x^q.y^q.z)*uvec3(1597334673u,3812015801u,2798796415u); return vec3(q)/float(0xffffffffu); }
float perlin(vec3 x,float f){ x*=f; vec3 p=floor(x),w=fract(x),u=w*w*w*(w*(w*6.-15.)+10.); float r=0.;
  for(int i=0;i<8;i++){ vec3 c=vec3(i&1,(i>>1)&1,(i>>2)&1); vec3 g=h3(p+c,f)*2.-1.; vec3 k=mix(1.-u,u,c); r+=dot(g,w-c)*k.x*k.y*k.z; } return r; }
float worley(vec3 x,float f){ x*=f; vec3 p=floor(x),w=fract(x); float d=9.;
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ vec3 g=vec3(a,b,c); vec3 r=g+h3(p+g,f)-w; d=min(d,dot(r,r)); } return 1.-sqrt(d); }
void main(){ vec3 p=vec3(vUv,uZ);
  float pf=0.,a=1.,f=4.; for(int i=0;i<5;i++){ pf+=perlin(p,f)*a; a*=.55; f*=2.; } pf=clamp(pf*.62+.5,0.,1.);
  float w1=worley(p,4.)*.625+worley(p,8.)*.25+worley(p,16.)*.125;
  float w2=worley(p,8.)*.625+worley(p,16.)*.25+worley(p,32.)*.125;
  float w3=worley(p,16.)*.6+worley(p,32.)*.4;
  float lo=clamp(perlin(p,3.)*.9+perlin(p,6.)*.45+.5,0.,1.);
  o=vec4(clamp(mix(w1,1.,pf*.55)*pf*.45+w1*.62,0.,1.),w2,w3,lo); }`

const MARCH = /* glsl */`
precision highp float; precision highp sampler3D;
in vec2 vUv; layout(location=0) out vec4 oFront; layout(location=1) out vec4 oBack;
uniform sampler3D uN; uniform vec3 uCam,uRight,uUp,uFwd; uniform vec2 uTan; uniform float uTime,uFrame,uSplit,uPower,uNight,uOpen; uniform int uSteps;
uniform vec3 uLight,uAmb,uHor,uMid,uDir;
float topo(vec2 q){ vec2 w=q+vec2(uTime*.55,0.);
  float big=texture(uN,vec3(w*.0105,.31)).a; float mid=texture(uN,vec3(w*.026,.73)).a;
  float side=smoothstep(2.,21.,abs(q.x+1.)); float far=smoothstep(-14.,-60.,q.y);
  float near=smoothstep(12.,-6.,q.y);
  return -5.6+side*uOpen*(2.6+8.4*big)*mix(.55,1.,near)+(big-.5)*8.+(mid-.5)*4.6+far*1.6; }
float dens(vec3 p,float top,bool fine){
  float a=(top-p.y)*.20; if(a<-.62) return 0.;
  vec3 q=p+vec3(uTime*.55,-uTime*.10,uTime*.06);
  vec4 n=texture(uN,q*.036); a+=(n.r-.50)*2.5+(n.g-.5)*.8;
  if(fine&&a>0.&&a<1.){ vec4 m=texture(uN,q*.115+.37); vec4 m2=texture(uN,q*.31+.11); a-=((1.-m.g)*.52+(1.-m2.g)*.20+(1.-m2.b)*.10)*(1.-a*.75); }
  a*=smoothstep(-30.,-17.,p.y);
  return clamp(a*3.2,0.,1.); }
float hg(float c,float g){ float k=1.+g*g-2.*g*c; return (1.-g*g)/(12.566*k*sqrt(k)); }
void main(){
  vec2 s=vUv*2.-1.; vec3 rd=normalize(uFwd+uRight*s.x*uTan.x+uUp*s.y*uTan.y);
  float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.61803399);
  float tMax=120.; float t0=0.;
  float ceilY=13.; if(uCam.y>ceilY&&rd.y<0.) t0=(ceilY-uCam.y)/rd.y; if(rd.y>0.) tMax=min(tMax,max(0.,(ceilY-uCam.y)/rd.y));
  float split=rd.z<-.001?(uSplit-uCam.z)/rd.z:-1.;
  float mu=dot(rd,uDir); float ph=mix(hg(mu,.72)*.55+hg(mu,-.18)*.75,.16,.35)*7.2;
  vec3 acc=vec3(0.); float T=1.; oFront=vec4(0.); bool passed=split<=0.;
  float ks=80./float(uSteps); float t=t0+.15; t+=ign*.25;
  for(int i=0;i<uSteps;i++){
    float dt=ks*(.20+t*.040); if(i==0) t+=dt*ign;
    if(!passed&&t>split){ oFront=vec4(acc,1.-T); acc=vec3(0.); T=1.; passed=true; }
    if(t>tMax||T<.012) { if(passed||t>tMax) break; }
    vec3 p=uCam+rd*t; float top=topo(p.xz); float d=T<.012?0.:dens(p,top,true);
    if(d>.002){
      float sh=0.,l=.55; vec3 q=p; for(int j=0;j<5;j++){ q+=uDir*l; sh+=dens(q,topo(q.xz),false)*l; l*=1.75; }
      float beer=max(exp(-sh*.75),exp(-sh*.16)*.40); float powder=1.-exp(-d*4.5);
      float hgt=clamp((p.y-top)*.11+.88,0.,1.);
      vec3 c=uLight*uPower*(beer*ph*mix(.55,1.,powder)*1.12+pow(max(mu,0.),5.)*exp(-sh*1.5)*.9*smoothstep(.45,.1,uDir.y))+uAmb*mix(.30,1.02,hgt*hgt)*.72;
      float air=1.-exp(-t*.0125); c=mix(c,mix(uHor,uMid,.42),air*.74);
      float a=1.-exp(-d*dt*2.1); acc+=T*a*c; T*=1.-a;
      dt*=mix(.6,.38,d);
    } else { float gap=p.y-top-3.; dt*=1.+clamp(gap*.2,0.,1.6); }
    t+=dt; }
  if(!passed){ oFront=vec4(acc,1.-T); oBack=vec4(0.); } else oBack=vec4(acc,1.-T);
}`
const BLEND = /* glsl */`
precision highp float; in vec2 vUv; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
uniform sampler2D uCurF,uCurB,uOldF,uOldB; uniform float uMix; uniform vec2 uPx; uniform vec4 uShift;
vec4 go(sampler2D c,sampler2D o){ vec4 m=texture(c,vUv),lo=m,hi=m,av=m;
  for(int i=0;i<4;i++){ vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.)*uPx*1.5; vec4 s=texture(c,vUv+d); lo=min(lo,s); hi=max(hi,s); av+=s; } av/=5.;
  vec2 q=(vUv-.5)*uShift.z+.5+uShift.xy; vec4 h=texture(o,q); vec4 e=(hi-lo)*.35+.02; h=clamp(h,lo-e,hi+e); return mix(h,mix(m,av,.6),uMix); }
void main(){ a=go(uCurF,uOldF); b=go(uCurB,uOldB); }`

const OUT = /* glsl */`
vec3 toScreen(vec3 c){ c=max(c,0.); c=mix(c,1.-exp(-(c-.72)/.42)*.28,step(.72,c)); return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
float dth(vec2 p){ return (fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5)/255.; }`
const SKY = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uB,uN2; uniform vec3 uCam,uRight,uUp,uFwd,uZen,uMid,uHor,uLight,uSun,uMoon,uMistC; uniform vec2 uTan; uniform float uStars,uTime,uMist,uPower,uNight;
${OUT}
float h1(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float stars(vec3 d,float s,float th){ vec3 p=d*s,i=floor(p),f=fract(p)-.5; float h=h1(i); if(h<th) return 0.; vec3 j=vec3(h1(i+3.1),h1(i+7.7),h1(i+1.9))-.5; float r=length(f-j*.6); float tw=.7+.3*sin(uTime*(1.+h1(i+4.)*3.)+h*90.); return smoothstep(.13,.0,r)*tw*(h-th)/(1.-th); }
void main(){ vec2 s=vUv*2.-1.; vec3 rd=normalize(uFwd+uRight*s.x*uTan.x+uUp*s.y*uTan.y);
  float y=rd.y; vec3 c=mix(uHor,uMid,smoothstep(-.02,.20,y)); c=mix(c,uZen,smoothstep(.10,.46,y));
  float m=max(dot(rd,uSun),0.); float low=1.-smoothstep(.1,.5,uSun.y); float up=smoothstep(-.12,.02,uSun.y);
  c+=uLight*up*(pow(m,7.)*.30*low+pow(m,60.)*.42+pow(m,900.)*2.2)*(1.-uNight*.9);
  if(uStars>.01){ float st=stars(rd,140.,.955)*1.5+stars(rd,70.,.982)*2.4; vec3 ax=normalize(vec3(.5,.62,.3)); float band=exp(-pow(dot(rd,ax)-.18,2.)*26.); float du=texture(uN2,rd.xy*1.1+rd.z).r; c+=st*uStars*vec3(.85,.92,1.)*(1.+band); c+=band*du*du*vec3(.16,.19,.36)*.55*uStars;
    float mm=dot(rd,uMoon); vec3 r=normalize(cross(uMoon,vec3(0.,1.,0.))),u=cross(r,uMoon); vec2 q=vec2(dot(rd,r),dot(rd,u))/.046; float R=length(q);
    float disc=smoothstep(1.,.96,R)*step(0.,mm); float cr=texture(uN2,q*.11+.4).r*.7+texture(uN2,q*.31).r*.3; vec3 mo=vec3(.93,.95,1.)*(.55+.62*smoothstep(.25,.7,cr))*(1.-.3*R*R);
    float t=smoothstep(.45,1.,uStars); c=mix(c,mo,disc*t); c+=t*(pow(max(mm,0.),500.)*.34+pow(max(mm,0.),40.)*.10)*vec3(.62,.72,1.)*(1.-disc); }
  vec4 b=texture(uB,vUv); c=c*(1.-b.a)+b.rgb;
  o=vec4(toScreen(c)+dth(gl_FragCoord.xy),1.); }`
const FRONT = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uF,uN2; uniform vec3 uMistC,uMid; uniform float uMist,uTime,uAsp; ${OUT}
void main(){ vec4 f=texture(uF,vUv); vec3 c=f.a>.001?toScreen(f.rgb/f.a):vec3(0.);
  float w=texture(uN2,vUv*vec2(uAsp,1.)*.33+vec2(uTime*.004,-uTime*.002)).r; 
  float ma=clamp(uMist,0.,1.); vec3 mc=toScreen(mix(uMistC,uMid,.07+.16*vUv.y)); mc=mix(mc,mix(mc,vec3(1.),.42),smoothstep(.42,.95,w)*(1.-.75*step(dot(uMistC,vec3(1.)),.6)));
  float a=1.-(1.-f.a)*(1.-ma); vec3 rgb=c*f.a*(1.-ma)+mc*ma; o=vec4(rgb+dth(gl_FragCoord.xy)*a,a); }`

export class Clouds {
  constructor(r, tile) {
    this.r = r; this.tile = tile; this.scale = .5; this.frame = 0; this.mist = 1; this.open = 1
    this.vol = this.bake(96)
    const v3 = () => ({ value: new THREE.Vector3() })
    const cu = { uCam: v3(), uRight: v3(), uUp: v3(), uFwd: v3(), uTan: { value: new THREE.Vector2() }, uTime: { value: 0 } }
    const su = { uZen: { value: sky.zenith }, uMid: { value: sky.mid }, uHor: { value: sky.horizon }, uLight: { value: sky.light }, uAmb: { value: sky.ambient }, uMistC: { value: sky.mist }, uDir: { value: sky.dir }, uSun: { value: sky.sun }, uMoon: { value: new THREE.Vector3(.33, .215, -.9).normalize() }, uPower: { value: 1 }, uNight: { value: 0 }, uStars: { value: 0 }, uMist: { value: 1 }, uN2: { value: tile } }
    this.cu = cu; this.su = su
    this.march = pass(MARCH, { ...cu, ...su, uN: { value: this.vol.texture }, uFrame: { value: 0 }, uSplit: { value: 0 }, uSteps: { value: 80 }, uOpen: { value: 1 } })
    this.blend = pass(BLEND, { uCurF: { value: null }, uCurB: { value: null }, uOldF: { value: null }, uOldB: { value: null }, uMix: { value: 1 }, uPx: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector4(0, 0, 1, 0) } })
    this.back = pass(SKY, { ...cu, ...su, uB: { value: null } })
    this.front = pass(FRONT, { ...su, uTime: cu.uTime, uAsp: { value: 1 }, uF: { value: null } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
    this.last = new THREE.Vector3(); this.lastHour = 0
  }
  bake(n) {
    const rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false })
    Object.assign(rt.texture, { format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping })
    const p = pass(NOISE, { uZ: { value: 0 } })
    for (let i = 0; i < n; i++) { p.u.uZ.value = (i + .5) / n; this.r.setRenderTarget(rt, i); this.r.render(p.scene, cam) }
    this.r.setRenderTarget(null); return rt
  }
  // hand the shaders to the driver early, so it compiles them while the rest is prepared
  warm() {
    const { r } = this; r.setRenderTarget(this.cur); const a = [this.march, this.blend].map(p => r.compileAsync(p.scene, cam))
    r.setRenderTarget(null); return Promise.all([...a, ...[this.back, this.front].map(p => r.compileAsync(p.scene, cam))])
  }
  resize(w, h) {
    this.w = w; this.h = h; const W = Math.max(64, Math.round(w * this.scale)), H = Math.max(64, Math.round(h * this.scale))
    if (this.cur && this.cur.width === W && this.cur.height === H) return
    for (const k of ['cur', 'a', 'b']) this[k]?.dispose()
    const mk = () => new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.HalfFloatType, depthBuffer: false })
    this.cur = mk(); this.a = mk(); this.b = mk(); this.fresh = true
    this.blend.u.uPx.value.set(1 / W, 1 / H); this.front.u.uAsp.value = w / h
  }
  update(camera, time, dt, heavy = true) {
    const { r, cu, su } = this
    camera.updateMatrixWorld(); const e = camera.matrixWorld
    cu.uCam.value.setFromMatrixPosition(e); e.extractBasis(cu.uRight.value, cu.uUp.value, cu.uFwd.value); cu.uFwd.value.negate()
    const th = Math.tan(camera.fov * Math.PI / 360); cu.uTan.value.set(th * camera.aspect, th); cu.uTime.value = time
    su.uPower.value = sky.power; su.uNight.value = sky.night; su.uStars.value = sky.stars; su.uMist.value = this.mist
    if (this.mist > .985 && !this.fresh) return
    if (!heavy && this.frame % 2) { this.frame++; return }
    this.frame++
    const dz = this.last.z - cu.uCam.value.z, move = this.last.distanceTo(cu.uCam.value), dh = Math.abs(sky.hour - this.lastHour); this.last.copy(cu.uCam.value); this.lastHour = sky.hour
    this.march.u.uFrame.value = this.frame % 1024; this.march.u.uOpen.value = this.open
    r.setRenderTarget(this.cur); r.render(this.march.scene, cam)
    const u = this.blend.u; u.uCurF.value = this.cur.textures[0]; u.uCurB.value = this.cur.textures[1]; u.uOldF.value = this.a.textures[0]; u.uOldB.value = this.a.textures[1]
    u.uShift.value.z = 1 - Math.max(-.05, Math.min(.05, dz / 26))
    u.uMix.value = this.fresh ? 1 : Math.min(.55, .10 + move * .9 + dh * .6); this.fresh = false
    r.setRenderTarget(this.b); r.render(this.blend.scene, cam); r.setRenderTarget(null);[this.a, this.b] = [this.b, this.a]
  }
  drawBack() { this.back.u.uB.value = this.a.textures[1]; this.r.render(this.back.scene, cam) }
  drawFront() { this.front.u.uF.value = this.a.textures[0]; this.r.render(this.front.scene, cam) }
}

// tileable isotropic noise (blurred white noise octaves): moon craters, mist, fabric wash
export function noiseTile(n = 512) {
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - .5, out = new Float32Array(n * n), tmp = new Float32Array(n)
  const blur = (a, r) => { for (let pass = 0; pass < 3; pass++) for (let ax = 0; ax < 2; ax++) { const st = ax ? n : 1, row = ax ? 1 : n
    for (let j = 0; j < n; j++) { let sum = 0; const o = j * row; for (let i = -r; i <= r; i++) sum += a[o + ((i + n) % n) * st]
      for (let i = 0; i < n; i++) { tmp[i] = sum; sum += a[o + ((i + r + 1) % n) * st] - a[o + ((i - r + n) % n) * st] }
      for (let i = 0; i < n; i++) a[o + i * st] = tmp[i] / (2 * r + 1) } } }
  let amp = 1; for (const r of [36, 18, 9, 5, 2, 1]) { const a = Float32Array.from({ length: n * n }, rnd); blur(a, r); let v = 0; for (const x of a) v += x * x; v = Math.sqrt(v / a.length); for (let i = 0; i < a.length; i++) out[i] += a[i] / v * amp; amp *= .66 }
  let sd = 0; for (const x of out) sd += x * x; sd = Math.sqrt(sd / out.length)
  const px = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const v = Math.max(0, Math.min(1, .5 + out[i] / sd * .19)) * 255; px.set([v, v, v, 255], i * 4) }
  const t = new THREE.DataTexture(px, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t
}
