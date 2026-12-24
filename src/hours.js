import { Color, Vector3, MathUtils as M } from 'three'
// One day of sky. Colours are authored as they should look on screen.
//  hour  zenith    mid       horizon   light     power ambient   mist      light direction      stars
const K = [
  [0,    '#040819','#0a1538','#1b2b5e','#a9bdf0', .50,'#1a2650','#1b2654',[ .42, .40,-.80],1],
  [4.4,  '#050a20','#0d1a44','#2a3a72','#a9bdf0', .44,'#1c2954','#1f2b5c',[ .42, .34,-.84],1],
  [5.5,  '#152560','#4d5196','#e79088','#ff9c7c', .55,'#424a80','#8d86ad',[ .30, .05,-.93],.35],
  [6.4,  '#2f62b0','#92a8d8','#ffcba0','#ffbd8a',1.15,'#7f90c2','#fbe5d6',[ .30, .14,-.92],0],
  [8,    '#1d68c0','#5ea4e0','#cfe7f6','#fff0dc',1.62,'#8fb4de','#e9f2f9',[ .62, .55,-.30],0],
  [12,   '#0f52aa','#3a88d0','#a9d6f2','#fffaf0',1.72,'#8cb4e0','#e6f1f9',[ .40, .85, .38],0],
  [16,   '#1356ae','#418dd2','#b7dbf3','#fff4e0',1.72,'#8eb4de','#e8f1f8',[-.35, .70, .35],0],
  [17.6, '#2a5fae','#7f9fd0','#ffdcaa','#ffd596',1.50,'#9db2e2','#f8eee3',[-.34, .30,-.80],0],
  [18.7, '#33508f','#b07fa4','#ffa863','#ffa050',1.95,'#8577c2','#ffdfc4',[-.27, .125,-.93],0],
  [19.5, '#1f2b6a','#6f4c8f','#f2716c','#ff7358', .95,'#4e4785','#e2b3b4',[-.27, .03,-.93],.1],
  [20.4, '#0c1546','#272b6e','#7a5594','#8f92dc', .36,'#272e66','#2b2c5e',[-.10, .30,-.90],.55],
  [21.6, '#050a22','#0b163c','#20306a','#a9bdf0', .50,'#1b2753','#1d2959',[ .42, .40,-.80],1],
  [24],
]
K[12] = [24, ...K[0].slice(1)]
const keys = K.map(k => ({ h: k[0], z: new Color(k[1]), m: new Color(k[2]), o: new Color(k[3]), l: new Color(k[4]), p: k[5], a: new Color(k[6]), i: new Color(k[7]), d: new Vector3(...k[8]).normalize(), s: k[9] }))

export const sky = { hour: 16.4, zenith: new Color(), mid: new Color(), horizon: new Color(), light: new Color(), power: 1, ambient: new Color(), mist: new Color(), dir: new Vector3(), sun: new Vector3(), stars: 0, night: 0 }
export const wrap = h => ((h % 24) + 24) % 24
export function setHour(hour) {
  const h = wrap(hour); let i = 0
  while (keys[i + 1].h <= h && i < keys.length - 2) i++
  const a = keys[i], b = keys[i + 1], t = M.smoothstep((h - a.h) / (b.h - a.h), 0, 1)
  sky.hour = h
  sky.zenith.lerpColors(a.z, b.z, t); sky.mid.lerpColors(a.m, b.m, t); sky.horizon.lerpColors(a.o, b.o, t)
  sky.light.lerpColors(a.l, b.l, t); sky.ambient.lerpColors(a.a, b.a, t); sky.mist.lerpColors(a.i, b.i, t)
  sky.power = M.lerp(a.p, b.p, t); sky.stars = M.lerp(a.s, b.s, t); sky.dir.lerpVectors(a.d, b.d, t).normalize()
  // the sun itself keeps setting below the horizon after the light has handed over to the moon
  if (h > 5 && h < 19.6) sky.sun.copy(sky.dir)
  else sky.sun.set(h > 12 ? -.27 : .30, h > 12 ? .03 - (h - 19.6) * .25 : .02 - (5 - h) * .25, -.89).normalize()
  sky.night = h > 12 ? M.smoothstep(h, 19.55, 20.4) : 1 - M.smoothstep(h, 5.1, 5.9)
}
export const phase = h => { h = wrap(h)
  return h < 4.6 ? 'Night' : h < 5.9 ? 'First light' : h < 7.4 ? 'Sunrise' : h < 11 ? 'Morning' : h < 16.8 ? 'Clear day' : h < 19.2 ? 'Golden hour' : h < 20.1 ? 'Sunset' : h < 21.2 ? 'Blue hour' : 'Night' }
