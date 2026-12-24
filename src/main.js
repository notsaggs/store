import Lenis from 'lenis'
import { Stage, calm, touch, frame } from './stage.js'
import { $, buildPage, buildDrop, buildCatalog, tickDrop, detailHtml, wire, thumbs } from './ui.js'
import { products } from './data.js'
import { phase, sky, wrap } from './hours.js'
import { scrollbar } from './scrollbar.js'
import { art } from './tee.js'

const root = document.documentElement
history.scrollRestoration = 'manual'
const line = buildPage(); let lim = buildDrop(); buildCatalog(); tickDrop()

// Lenis only smooths the mouse wheel. Fingers get the phone's own scrolling: its listeners would make every swipe wait for the 3D
const lenis = calm || touch ? null : new Lenis({ lerp: .1, wheelMultiplier: .95 })
const scrollTo = to => { const y = typeof to === 'number' ? to : to === '#top' ? 0 : $(to).getBoundingClientRect().top + scrollY + (to === '#drop' ? innerHeight * .12 : 0); lenis ? lenis.scrollTo(y, { duration: 1.6, force: true }) : window.scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' }) }
const rail = scrollbar({ marks: ['shop', 'drop', 'catalog', 'archive'], get: () => scrollY, to: (y, dragging) => lenis ? lenis.scrollTo(y, dragging ? { lerp: .28 } : { duration: 1.1 }) : window.scrollTo(0, y) })
if (!lenis) addEventListener('scroll', rail.draw, { passive: true }); lenis?.on('scroll', rail.draw); rail.draw()
let stage = null, room = null
const openDetail = async p => {
  const d = $('#detail'), body = $('#detail-body'); body.innerHTML = detailHtml(p); root.classList.add('in-room'); d.showModal(); lenis?.stop(); d.scrollTop = 0; $('.view', body).focus({ preventScroll: true })
  if (!stage) return
  if (room) stage.drop(room); stage.roomOpen = true; const v = room = await stage.addView($('.view', body), p, 'room'); v.yaw = calm ? 0 : -1.6; v.goal = 0
  body.onclick = e => { const s = e.target.closest('[data-side]'), z = e.target.closest('[data-zoom]'); if (s) { const turn = Math.round(v.yaw / (2 * Math.PI)) * 2 * Math.PI; v.goal = turn + s.dataset.side * Math.PI; v.vy = 0 } if (z) { v.zoomTo = v.zoomTo > 1 ? 1 : 1.9; z.textContent = v.zoomTo > 1 ? 'Zoom out' : 'Zoom in' } }
}
$('#detail').addEventListener('click', e => { if (e.target.closest('[data-close]')) $('#detail').close() })
$('#detail').addEventListener('close', () => { root.classList.remove('in-room'); if (stage) { stage.roomOpen = false; if (room) { stage.drop(room); room = null } } })
wire({ openDetail, scrollTo, hold: on => on ? lenis?.stop() : lenis?.start() })

// tees load while the visitor looks at the sky: the carousel first, then the drop and the catalog
async function tees(sheets, idx) {
  // downloads start now, but the heavy setup waits for the opening to finish (or for the first scroll) so the letters land smoothly
  stage.loadTees().catch(() => {}); for (const p of products) { art(p.front.art); art(p.back.art) }
  while (stage.intro < 1 && scrollY < 4 && !stage.roomOpen) await frame()
  const orbitEl = $('#orbit-pin .view'), views = []; for (const p of line) { const v = await stage.addView(null, p, 'orbit'); v.onpick = () => openDetail(p); views.push(v) }
  stage.orbit = { el: orbitEl, views, active: 0, change(i) { sheets.forEach((s, k) => { s.inert = k !== i; s.style.setProperty('--d', k < i ? -1 : 1) }); idx.forEach((b, k) => b.setAttribute('aria-current', k === i)); orbitEl.setAttribute('aria-label', `${line[i].name}. Drag or use the left and right arrow keys to turn it.`) } }
  stage.grab(orbitEl, () => views[stage.orbit.active]); orbitEl.addEventListener('pointermove', () => orbitEl.classList.contains('used') && $('#orbit-pin').classList.add('used'))
  for (const [sel, kind] of [['#drop-pair [data-tee]', 'pair'], ['#grid [data-tee], #archive .grid:not(.ghosts) [data-tee]', 'grid'], ['#archive .ghosts [data-tee]', 'ghost']])
    for (const a of document.querySelectorAll(sel)) { const p = products.find(p => p.id === a.dataset.tee), v = await stage.addView($('.view', a), p, kind); if (kind !== 'ghost') v.onpick = () => openDetail(p) }
  stage.settled = stage.time + 1
  // cart and search pictures are the files in public/posters; a product without one gets its picture from the 3D tee
  for (const v of stage.views) if (v.kind !== 'ghost' && v.kind !== 'room') { const i = new Image(); i.src = thumbs[v.p.id]; await i.decode().catch(async () => { await frame(); thumbs[v.p.id] = stage.still(v) }) }
}

async function start() {
  // the bar on the loading logo moves with the real work; the pause lets the browser paint it
  const step = async p => { root.style.setProperty('--load', p); await frame() }
  await step(.12); await frame(); stage = new Stage($('#gl')); await stage.load(step)
  const sheets = [...document.querySelectorAll('.sheet')], idx = [...document.querySelectorAll('.index button')]
  const jump = i => scrollTo(stage.at.shop + (stage.shopH - stage.vh) * i / (line.length - 1)); idx.forEach((b, i) => b.addEventListener('click', () => jump(i)))

  // sky clock
  const hour = $('#hour'), sun = $('#sun'), out = $('#time'), play = $('#play'), wave = h => 30 - Math.sin((h - 6) / 24 * 2 * Math.PI) * 22
  $('.wave').setAttribute('d', 'M' + Array.from({ length: 49 }, (_, i) => `${i * 5} ${wave(i / 2).toFixed(1)}`).join('L'))
  const setRun = on => { stage.running = on; play.classList.toggle('off', !on); play.setAttribute('aria-label', on ? 'Pause the sky' : 'Play the sky') }; setRun(!calm)
  play.addEventListener('click', () => setRun(!stage.running)); hour.addEventListener('input', () => { stage.base = wrap(+hour.value); setRun(false) })
  $('#now').addEventListener('click', () => { const d = new Date(), to = d.getHours() + d.getMinutes() / 60, from = stage.base; let k = to - from; if (k < 0) k += 24; setRun(false); const t0 = performance.now(), go = t => { const u = Math.min(1, (t - t0) / 1800), e = u * u * (3 - 2 * u); stage.base = wrap(from + k * e); u < 1 && requestAnimationFrame(go) }; calm ? stage.base = to : requestAnimationFrame(go) })
  let shown = ''
  const clock = () => { const h = wrap(stage.base), m = Math.floor(h * 60 / 5) * 5, s = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; sun.style.left = h / 24 * 100 + '%'; sun.style.top = wave(h) / 56 * 100 + '%'; sun.style.setProperty('--sun', '#' + sky.light.getHexString()); if (document.activeElement !== hour) hour.value = h; if (s !== shown) { shown = s; out.innerHTML = `<b>${s}</b>${phase(h)}`; hour.setAttribute('aria-valuetext', `${s}, ${phase(h)}`) } }

  $('#quality').addEventListener('change', e => stage.setTier(e.target.value))
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => stage.resize(), 60) }); new ResizeObserver(() => stage.measure()).observe(document.body)
  let last = performance.now()
  const loop = now => { const dt = (now - last) / 1000; last = now; lenis?.raf(now); if (room?.zoomTo) room.zoom += (room.zoomTo - room.zoom) * Math.min(1, dt * 5); stage.frame(dt); if (scrollY < innerHeight) clock(); requestAnimationFrame(loop) }
  await document.fonts?.ready; stage.measure(); 
  // the first frames are the slow ones (the graphics card is still setting up): draw them behind the loading logo and open once two in a row are quick.
  // intro is moved ahead because at 0 the mist hides, and so skips, the clouds and the letters
  const intro = stage.intro; stage.intro = .6
  for (let n = 0, ok = 0; n < 12 && ok < 2; n++) { const t = performance.now(); stage.frame(.001); await frame(); await frame(); ok = performance.now() - t < 50 ? ok + 1 : 0 }
  stage.intro = intro; stage.clouds.fresh = true; last = performance.now(); loop(last); root.classList.remove('boot')
  tees(sheets, idx).catch(fail)
  if (location.hash.length > 1 && $(location.hash)) scrollTo(location.hash)
  if (import.meta.env.DEV) { window.stage = stage; window.goTo = y => { lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y) } }
}
const fail = e => { console.error(e); stage = null; root.classList.remove('boot', 'in-room'); root.classList.add('no-gl'); root.dataset.tone = 'dark' }
start().catch(fail)

let open = tickDrop(); setInterval(() => { const o = tickDrop(); if (open && !o) location.reload(); open = o }, 1000)
