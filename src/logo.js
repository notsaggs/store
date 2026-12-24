import * as THREE from 'three'
const load = async n => { const [m, b] = await Promise.all([fetch(`${import.meta.env.BASE_URL}models/${n}.json`).then(r => r.json()), fetch(`${import.meta.env.BASE_URL}models/${n}.bin`).then(r => r.arrayBuffer())]); return [m, b] }
// where each letter is thrown when the camera flies through: x, y, z, spin axis
const FLY = { N: [-2.5, 3.2, -2, [.3, 1, .2]], O: [-3.2, -4.2, -9, [1, .4, 0]], T: [-1.2, 5.6, -13, [.8, -.3, .4]], S: [2.4, -4.6, -15, [-.9, .5, .1]], A: [3.2, 4.4, -8, [.4, -1, .2]], G: [2.6, -2.6, -3, [.1, -.9, -.4]] }
const GLINT = [[290, 160, 1], [644, 57, .8], [710, 120, .75], [1116, 91, .7], [1414, 153, .8], [1775, 114, 1.1], [52, 548, .6], [1398, 576, .6]]

export async function makeLogo() {
  const [meta, buf] = await load('logo'), group = new THREE.Group(), letters = []
  const mat = new THREE.MeshPhysicalMaterial({ color: '#eef3f9', metalness: 1, roughness: .055, envMapIntensity: 1.12, clearcoat: .6, clearcoatRoughness: .02 })
  for (const m of meta) {
    // stored as 16-bit steps between neighbours (see pack() in tools/build_logo.py)
    const g = new THREE.BufferGeometry(), n = m.verts, d = new Int16Array(buf, m.offset, n * 6), di = new Int32Array(buf, m.offset + n * 12, m.index), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new Uint32Array(m.index)
    for (let c = 0; c < 6; c++) for (let i = 0, v = 0, a = c < 3 ? pos : nor, k = c < 3 ? 4000 : 8000; i < n; i++) { v += d[c * n + i]; a[i * 3 + c % 3] = v / k }
    for (let i = 0, v = 0; i < m.index; i++) idx[i] = v += di[i]
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1))
    const mesh = new THREE.Mesh(g, mat); mesh.position.fromArray(m.center); mesh.scale.z = 1.35
    letters.push({ mesh, home: mesh.position.clone(), fly: FLY[m.name], axis: new THREE.Vector3(...FLY[m.name][3]).normalize(), ph: letters.length * 1.7 }); group.add(mesh)
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), im = c.createImageData(256, 256)
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const u = Math.abs(x - 127.5) / 127.5, v = Math.abs(y - 127.5) / 127.5, r = Math.hypot(u, v); const s = Math.max(0, 1 - Math.sqrt(u) - Math.sqrt(v)) * 2.4 + Math.exp(-r * r * 60) * .9 + Math.max(0, 1 - r) ** 3 * .16; im.data.set([255, 255, 255, Math.min(255, s * 255)], (y * 256 + x) * 4) }
  c.putImageData(im, 0, 0); const tex = new THREE.CanvasTexture(cv)
  const glints = GLINT.map(([x, y, s], i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false })); sp.position.set((x - 905) / 100, -(y - 320) / 100, .25); sp.userData = { s, ph: i * 2.37 }; group.add(sp); return sp })
  const q = new THREE.Quaternion()
  return { group, mat, letters,
    // open: 0 = assembled wordmark, 1 = letters scattered past the camera
    update(t, open, glint = 1) {
      const e = open * open * (3 - 2 * open)
      for (const l of letters) {
        l.mesh.position.set(l.home.x + l.fly[0] * e, l.home.y + l.fly[1] * e + Math.sin(t * .7 + l.ph) * .035, l.home.z + l.fly[2] * e)
        l.mesh.quaternion.setFromAxisAngle(l.axis, e * 3.4 + Math.sin(t * .5 + l.ph) * .012)
      }
      for (const g of glints) { const k = Math.max(0, Math.sin(t * .62 + g.userData.ph)) ** 14; const v = (.03 + k) * glint * Math.max(0, 1 - open * 6); g.material.opacity = Math.min(1, v); g.scale.setScalar(g.userData.s * (1.5 + k * 2.2)); g.material.rotation = .12 }
    } }
}
export { load }
