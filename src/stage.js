import * as THREE from 'three'
import { Clouds, noiseTile } from './clouds.js'
import { Env } from './env.js'
import { makeLogo } from './logo.js'
import { teeGeometry, teeMaterial } from './tee.js'
import { setHour, sky, wrap } from './hours.js'
import { products } from './data.js'

const { clamp, lerp, smoothstep: ss } = THREE.MathUtils
const sat = x => clamp(x, 0, 1)
const root = document.documentElement
export const frame = () => new Promise(r => document.hidden ? setTimeout(r, 16) : requestAnimationFrame(r))
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const touch = matchMedia('(pointer: coarse)').matches
const small = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches

export class Stage {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, alpha: touch, antialias: true, powerPreference: 'high-performance' })
    this.r.autoClear = false; this.r.toneMapping = THREE.NeutralToneMapping; this.r.setClearColor('#f0f6fb', 1)
    this.views = new Set(); this.base = 14.6; this.running = !calm; this.time = 0; this.mouse = new THREE.Vector2(); this.eye = new THREE.Vector2()
    this.room = 0; this.intro = calm ? 1 : 0; this.region = 'hero'; this.f = 0; this.slow = 0; this.fast = 0
    this.tier = 'auto'; this.level = small ? 1 : 0; this.turn = 0; this.moving = 0
    if (touch) addEventListener('scroll', () => { this.moving = performance.now() }, { passive: true })
    addEventListener('pointermove', e => e.pointerType === 'mouse' && this.mouse.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), { passive: true })
  }
  // only what the first screen needs: sky, clouds and logo. The tees follow in loadTees()
  async load(step = () => {}) {
    const { r } = this, logo = makeLogo(); logo.catch(() => {})
    this.tile = noiseTile(small ? 256 : 512); await step(.3)
    this.clouds = new Clouds(r, this.tile); this.cam = new THREE.PerspectiveCamera(35, 1, .1, 300); this.sceneL = new THREE.Scene(); setHour(this.base); this.applyTier(); this.resize()
    const sky3d = this.clouds.warm(); await step(.45)
    this.env = new Env(r, this.tile); this.env.update()
    const s = this.sceneT = new THREE.Scene(); this.camT = new THREE.PerspectiveCamera(24, 1, .5, 120); this.sceneL.environment = s.environment = this.env.texture; await step(.6)
    this.key = new THREE.DirectionalLight('#fff', 2.6); this.key.position.set(-7, 6.5, 4.5); this.fill = new THREE.DirectionalLight('#fff', .5); this.fill.position.set(6, 1, 7); this.rim = new THREE.DirectionalLight('#fff', 1.6); this.rim.position.set(5, 5, -8); s.add(this.key, this.fill, this.rim)
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: .3 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float a; void main(){float d=length(u);gl_FragColor=vec4(.05,.10,.2,a*pow(max(0.,1.-d),1.7));}' })); s.add(this.blob)
    this.logo = await logo; this.sceneL.add(this.logo.group); await step(.85)
    await Promise.all([sky3d, r.compileAsync(this.sceneL, this.cam)]); await step(1)
  }
  loadTees() { return this.geo ??= teeGeometry() }
  async addView(el, product, kind) {
    const [geo, mat] = await Promise.all([this.loadTees(), teeMaterial(product, this.tile, sky.mist)]), mesh = new THREE.Mesh(geo, mat); mesh.visible = false; mesh.frustumCulled = false; this.sceneT.add(mesh)
    const v = { el, p: product, kind, mesh, mat, yaw: 0, pitch: 0, vy: 0, zoom: 1, ph: products.indexOf(product) * 1.3, drag: false, born: 0 }
    // textures and shaders go up one per frame, so the sky never stutters while tees arrive
    for (const k of ['tFront', 'tBack', 'tLabel']) { const t = mat.userData.u[k].value; if (!t.userData.up) { t.userData.up = true; if (t.image) this.r.initTexture(t); await frame() } }
    await this.r.compileAsync(this.sceneT, this.camT);
    if (el) this.grab(el, () => v)
    this.views.add(v); return v
  }
  drop(v) { this.sceneT.remove(v.mesh); v.mat.dispose(); this.views.delete(v) }
  // drag, flick and arrow keys turn a tee; a plain click calls view.onpick
  grab(el, get) {
    let id = null, x, y, moved, last, gliding
    el.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; x = e.clientX; y = e.clientY; moved = 0; gliding = performance.now() - this.moving < 160; last = e.timeStamp; const v = get(); v.drag = true; v.vy = 0; v.goal = null })
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const v = get(), dx = e.clientX - x, dy = e.clientY - y; moved += Math.abs(dx) + (e.pointerType === 'mouse' ? Math.abs(dy) : 0); if (moved > 5 && !el.hasPointerCapture(id)) { el.setPointerCapture(id); el.classList.add('used') }
      const k = 5.2 / Math.min(el.clientWidth, 700), dt = Math.max(1, e.timeStamp - last) / 1000; v.yaw += dx * k; v.vy = lerp(v.vy, dx * k / dt, .4); if (e.pointerType === 'mouse') v.pitch = clamp(v.pitch + dy * k * .5, -.55, .55); x = e.clientX; y = e.clientY; last = e.timeStamp })
    const end = e => { if (e.pointerId !== id) return; id = null; const v = get(); v.drag = false; if (e.timeStamp - last > 90) v.vy = 0 }
    // opening on click, not on finger up: otherwise the same tap also presses whatever the detail view puts under it
    el.addEventListener('click', () => { if (moved <= 5 && !gliding) get().onpick?.() })
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end)
    el.addEventListener('keydown', e => { const v = get(), d = { ArrowLeft: -.45, ArrowRight: .45 }[e.key]; if (d) { e.preventDefault(); v.goal = (v.goal ?? v.yaw) + d; el.classList.add('used') } else if (e.key === 'Enter' && v.onpick) { e.preventDefault(); v.onpick() } })
  }
  applyTier() {
    const l = this.tier === 'high' ? 0 : this.tier === 'low' ? 2 : this.level
    this.clouds.scale = [.5, .36, .26, .2][l]; this.clouds.march.u.uSteps.value = [80, 60, 46, 36][l]; this.dpr = Math.min(devicePixelRatio, [1.75, 1.5, 1.15, 1][l])
  }
  setTier(t) { this.tier = t; this.applyTier(); this.resize() }
  resize() {
    // on phones the address bar slides in and out while scrolling: that is not a new layout, so nothing is rebuilt
    if (touch && this.wide === innerWidth && this.dpr === this.was) return this.measure()
    this.wide = innerWidth; this.was = this.dpr
    const w = this.w = innerWidth, h = this.h = this.r.domElement.clientHeight || innerHeight
    this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.clouds.resize(w * Math.min(this.dpr, 1.25), h * Math.min(this.dpr, 1.25)); this.measure()
  }
  measure() {
    this.vh = touch ? document.querySelector('.hero-foot').offsetHeight : innerHeight
    const top = id => { const e = document.getElementById(id); return e ? e.getBoundingClientRect().top + scrollY : 1e9 }
    this.at = { shop: top('shop'), drop: top('drop'), cat: top('catalog'), end: top('end') }; this.shopH = document.getElementById('shop').offsetHeight
  }
  direct(dt) {
    const y = scrollY, vh = this.vh, a = this.at, c = this.cam, asp = this.w / this.h
    const hero = this.hero = sat(y / (a.shop - vh * .55)), shop = sat((y - a.shop) / (this.shopH - vh))
    const wd = ss((y + vh - a.drop) / vh, .0, .95), wc = ss((y + vh - a.cat) / vh, .05, .75), we = ss((y - a.end) / vh, -.28, .8)
    if (this.running && y < vh * .6 && !this.room) { const g = this.base; this.base = wrap(g + dt * (g > 17.2 && g < 19.8 || g > 5 && g < 7 ? .075 : g > 21.5 || g < 4 ? .42 : .22)) }
    if (this.intro < 1) this.intro = Math.min(1, this.intro + dt / 2.1)
    const inn = 1 - (1 - this.intro) ** 3
    let h = this.base; if (h > 8 && h < 18.4) h += Math.min(18.4 - h, 3) * ss(shop, .1, 1)
    let d = 22.4 - h; if (d > 12) d -= 24; if (d < -12) d += 24
    h += d * wd; h += 9.7 * wc; h -= 1.55 * we; setHour(h)
    const region = we > 0 ? 'end' : wd > 0 && wc < 1 ? 'drop' : 'hero'
    if (region !== this.region) { this.region = region; this.clouds.fresh = true }
    this.eye.lerp(this.mouse, 1 - Math.exp(-dt * 3)); const ex = calm ? 0 : this.eye.x, ey = calm ? 0 : this.eye.y
    const fit = 17.6 / (.70 * 2 * Math.tan(c.fov * Math.PI / 360) * Math.max(asp, .1)), dist = clamp(fit, 21, 27), k = Math.min(1, dist / fit * (asp < 1 ? 1.22 : 1))
    let mist, open = 0, lg = true
    if (region === 'hero') {
      const e = calm ? 0 : hero; mist = Math.max(ss(hero, .50, .92), 1 - inn); open = calm ? 0 : Math.max(ss(e, .12, .95), .62 * (1 - inn))
      c.position.set(ex * .9, 1.2 - ey * .4 - e * e * e * 5.6, lerp(dist, -4, e * e * .55 + e * .45) + 13 * (1 - inn)); c.rotation.set(e * -.10 + ey * -.006, -ex * .016, 0); lg = hero < .95
    } else if (region === 'drop') {
      const p = calm ? 0 : sat((y + vh - a.drop) / (a.cat - a.drop)); mist = Math.max(1 - wd, wc); c.position.set(ex * 1.2, 6.2 - p * 2.6, -4 - p * 26); c.rotation.set(.035, -ex * .02, 0); lg = false
    } else { mist = 1 - ss(we, .0, .6); open = calm ? 0 : (1 - ss(we, .1, 1)) * .8; c.position.set(ex * .9, 1.2 - ey * .4, dist); c.rotation.set(0, -ex * .016, 0) }
    this.clouds.mist = Math.max(mist, this.room); c.aspect = asp; c.updateProjectionMatrix()
    const g = this.logo.group; g.scale.setScalar(k); g.position.set(0, 1.2 + 1.5 * k + (asp < 1 ? 1.1 : 0), 0); g.rotation.set(ey * .10, ex * .16, 0); this.open = open; this.showLogo = lg && this.room < 1 && this.clouds.mist < 1
    this.shop = shop; this.wd = wd
    // text colour follows the light behind it
    const tone = sky.night > .5 || (this.clouds.mist < .5 && region !== 'end') ? 'light' : 'dark'
    if (root.dataset.tone !== tone) root.dataset.tone = tone
    root.classList.toggle('past', hero > .55); root.classList.toggle('sky', this.clouds.mist < .8 && region !== 'drop'); root.style.setProperty('--hero', sat(1 - hero * 5).toFixed(3))
  }
  frame(dt) {
    dt = Math.min(dt, .05); this.time += dt; const { r, clouds, time: t } = this
    this.room = this.roomOpen ? Math.min(1, this.room + dt * 3.5) : Math.max(0, this.room - dt * 3.5)
    this.direct(dt)
    if (this.env.update()) this.sceneL.environment = this.sceneT.environment = this.env.texture
    clouds.update(this.cam, calm ? 20 : 20 + t, dt, this.level === 0 || this.region !== 'drop' && this.level < 2)
    this.lights(); if (touch && !this.room) this.stampTees(dt, t)
    r.setViewport(0, 0, this.w, this.h); r.setScissorTest(false); r.clear()
    clouds.drawBack()
    if (this.showLogo) { r.clearDepth(); this.logo.mat.envMapIntensity = lerp(1.12, 1.9, sky.night); this.logo.update(t, this.open, 1); r.render(this.sceneL, this.cam) }
    clouds.drawFront()
    this.drawTees(dt, t)
    this.governor(dt)
  }
  lights() {
    const n = sky.night
    this.key.color.setRGB(1, 1, 1).lerp(sky.light, lerp(.45, .22, n)); this.key.intensity = lerp(2.7, 2.7, n); this.rim.color.copy(sky.light).lerp(sky.horizon, .4); this.rim.intensity = lerp(1.3, 4.4, n); this.fill.intensity = lerp(.55, .9, n)
  }
  pose(v, b, t) {
    const e = calm ? 0 : (b.top + b.height / 2 - this.h / 2) / this.h
    v.mesh.position.set(0, calm ? 0 : Math.sin(t * .8 + v.ph) * .07, 0); v.mesh.rotation.set(v.pitch + e * .22, v.yaw + Math.sin(t * .35 + v.ph) * (calm ? 0 : .06) + e * (v.kind === 'room' ? 0 : 1.5), 0)
    v.mat.userData.u.uFog.value = Math.max(1 - v.born, v.kind === 'room' ? 1 - this.room : v.kind === 'ghost' ? .72 : 0)
  }
  rest(v) { if (!v.drag) { v.yaw = 0; v.pitch = 0; v.vy = 0; v.goal = null } }
  // Phones scroll the page on their own thread, so a tee drawn on the fixed canvas would trail behind its text.
  // Here each tee is copied to a small canvas inside its own box: it scrolls glued to the page. One copy per frame.
  stampTees(dt, t) {
    const { r } = this, seen = []
    for (const v of this.views) { if (v.kind === 'orbit' || v.kind === 'room') continue
      const b = v.el.getBoundingClientRect(), pad = b.height * .3; if (b.bottom < -pad || b.top > this.h + pad || !b.width) { this.rest(v); if (v.pic?.width) v.pic.width = 0; continue }
      this.move(v, dt); seen.push([v, b]) }
    if (!seen.length) return
    const empty = seen.find(([v]) => !v.pic?.width), [v, b] = empty || seen[this.turn++ % seen.length], { camT: c, dpr } = this
    const W = Math.min(this.w, Math.round(b.width * 1.24)), H = Math.min(this.h, Math.round(b.height * 1.24)), px = (W - b.width) / 2, py = (H - b.height) / 2, pw = Math.round(W * dpr), ph = Math.round(H * dpr)
    if (!v.pic) { v.pic = document.createElement('canvas'); v.pic.className = 'pic'; v.pen = v.pic.getContext('2d'); v.el.append(v.pic) }
    if (v.pic.width !== pw || v.pic.height !== ph) { v.pic.width = pw; v.pic.height = ph; v.pic.style.cssText = `left:${-px}px;top:${-py}px;width:${W}px;height:${H}px` }
    this.pose(v, b, t); r.setScissorTest(true); r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setClearColor('#000', 0); r.clear()
    this.shoot(b, [v.mesh], v.zoom * (v.kind === 'grid' ? 1.04 : 1), v, 0, [W, H, px, py])
    v.pen.clearRect(0, 0, pw, ph); v.pen.drawImage(r.domElement, 0, r.domElement.height - ph, pw, ph, 0, 0, pw, ph)
    r.setClearColor('#f0f6fb', 1); r.setScissorTest(false)
  }
  drawTees(dt, t) {
    const { r } = this
    r.setScissorTest(true)
    for (const v of this.views) {
      if (v.kind === 'orbit' || touch && v.kind !== 'room') continue
      if ((v.kind === 'room') !== (this.room > 0)) { if (v.kind !== 'room') continue }
      this.move(v, dt); const b = v.el.getBoundingClientRect(); const pad = b.height * .15; if (b.bottom < -pad || b.top > this.h + pad || !b.width) { this.rest(v); continue }
      this.pose(v, b, t)
      this.shoot(b, [v.mesh], v.zoom * (v.kind === 'grid' ? 1.04 : 1.0), v)
    }
    const o = this.orbit; if (o && !this.room) {
      const b = o.el.getBoundingClientRect(); if (b.bottom > 0 && b.top < this.h) {
        const N = o.views.length, x = this.shop * (N - 1), i = Math.min(N - 2, Math.floor(x)), f = this.f = touch ? i + ss(x - i, .24, .76) : this.glide(x, dt), near = Math.round(f)
        const enter = calm ? 0 : sat(b.top / this.h), leave = calm ? 0 : sat(-(b.bottom - this.h) / this.h), list = []
        o.views.forEach((v, j) => { this.move(v, dt); const q = j - f + enter * .6 - leave * .5, th = q * 1.02; v.mesh.visible = false; if (Math.abs(q) > 1.25) { if (j !== near) { v.yaw = v.pitch = v.vy = 0; v.goal = null } return }
          v.mesh.position.set(q * .9, -Math.sin(th) * 9.2 + (calm ? 0 : Math.sin(t * .8 + v.ph) * .08), Math.cos(th) * 9.2 - 9.2); v.mesh.rotation.set(v.pitch + q * .5, v.yaw + q * 3.1 + (calm ? 0 : Math.sin(t * .35) * .07) + .16, q * -.12); v.mat.userData.u.uFog.value = Math.max(1 - v.born, sat((Math.abs(q) - .1) * (small ? 1.7 : 1)) * (small ? .93 : .82)); list.push(v.mesh) })
        this.shoot(b, list, small ? .98 : .84, { kind: 'orbit' }, Math.abs(f - near) * 2 + enter + leave); const rest = near === 0 && Math.abs(f) + enter + leave < .12; if (rest !== o.rest) { o.rest = rest; o.el.parentElement.classList.toggle('rest', rest) } if (near !== o.active) { o.active = near; o.change(near) } } }
    r.setScissorTest(false)
  }
  // mouse wheel: tees never stop dead. The turn eases off around each one and flows into the next
  glide(x, dt) {
    const i = Math.floor(x), u = x - i, to = i + u - Math.sin(u * 2 * Math.PI) / (2 * Math.PI) * .68
    this.g ??= to; return this.g = calm || Math.abs(to - this.g) > 1.2 ? to : lerp(this.g, to, 1 - Math.exp(-dt * 11))
  }
  move(v, dt) {
    v.born = Math.min(1, v.born + dt * 2)
    if (v.goal != null) { v.yaw = lerp(v.yaw, v.goal, 1 - Math.exp(-dt * 7)); if (Math.abs(v.goal - v.yaw) < .002) v.goal = null }
    if (!v.drag) { v.yaw += v.vy * dt; v.vy *= Math.exp(-dt * 2.6); v.pitch *= Math.exp(-dt * 2.2) }
  }
  shoot(b, meshes, zoom, v, away = 0, pic) {
    const { r, camT: c } = this, asp = b.width / b.height, th = Math.tan(c.fov * Math.PI / 360); c.aspect = asp
    c.position.set(0, v?.kind === 'orbit' && !small ? .42 : -.12, Math.max(8.7 / 2 / th, 8.0 / 2 / th / asp) / zoom + 1.2)
    // every tee is framed by its box but drawn over the whole screen, so no edge can ever cut it
    if (pic) { const [W, H, px, py] = pic; c.setViewOffset(b.width, b.height, -px, -py, W, H); b = { left: 0, bottom: this.h, width: W, height: H } } else if (v) { c.setViewOffset(b.width, b.height, -b.left, -b.top, this.w, this.h); b = { left: 0, bottom: this.h, width: this.w, height: this.h } } else c.clearViewOffset()
    const y = this.h - b.bottom; r.setViewport(b.left, y, b.width, b.height); r.setScissor(b.left, y, b.width, b.height); r.clearDepth()
    for (const m of meshes) m.visible = true
    this.blob.position.set(0, -4.15, 0); this.blob.scale.set(6.2, .62, 1); this.blob.material.uniforms.a.value = (v?.kind === 'ghost' ? .12 : v?.kind === 'room' ? .35 : .42) * (1 - sky.night * .5) * sat(1 - away * 2) 
    r.render(this.sceneT, c); for (const m of meshes) m.visible = false
  }
  // product still for the cart and search, taken from the same 3D scene
  still(v, size = 200, bg = '#f0f6fb') {
    const { r } = this, keep = sky.hour; setHour(12); this.env.update(true); this.sceneT.environment = this.env.texture; this.key.color.set('#fff'); this.key.intensity = 2.7; this.rim.intensity = 1.2
    r.setScissorTest(false); r.setClearColor(bg, 1); r.setViewport(0, 0, this.w, this.h); r.clear(); const s = Math.min(size / this.dpr, this.w, this.h)
    v.mesh.position.set(0, 0, 0); v.mesh.rotation.set(0, .22, 0); v.mat.userData.u.uFog.value = 0; r.setScissorTest(true); this.shoot({ left: 0, bottom: this.h, width: s, height: s }, [v.mesh], 1.04, null, 1)
    const c = document.createElement('canvas'); c.width = c.height = size; const px = s * this.dpr; c.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - px, px, px, 0, 0, size, size)
    r.setClearColor('#f0f6fb', 1); r.setScissorTest(false); setHour(keep); this.env.hour = -99; return c.toDataURL('image/webp', .9)
  }
  governor(dt) {
    if (this.tier !== 'auto' || document.hidden || !this.settled || this.time < this.settled) return
    this.slow = dt > .024 ? this.slow + 1 : Math.max(0, this.slow - .6)
    if (this.slow > (touch ? 24 : 45) && this.level < (touch ? 3 : 2)) { this.level++; this.slow = 0; this.applyTier(); this.resize() }
  }
}
