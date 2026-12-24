// Our own scrollbar: a chrome capsule that rides the right edge of the frame.
// Wheel, touch and keyboard scrolling stay native; this only draws and drags the position.
export function scrollbar({ get, to, marks }) {
  const bar = document.createElement('div'); bar.className = 'rail'; bar.setAttribute('aria-hidden', 'true'); bar.innerHTML = '<i></i>'
  const thumb = bar.firstChild; document.body.append(bar)
  let span = 1, max = 1, len = 60, grab = null, last = -1, idle
  const measure = () => {
    span = bar.clientHeight; max = Math.max(1, document.documentElement.scrollHeight - innerHeight)
    len = Math.max(54, Math.min(120, span * innerHeight / (max + innerHeight))); thumb.style.height = len + 'px'; bar.hidden = max < 8; last = -1
    bar.querySelectorAll('b').forEach(b => b.remove())
    for (const id of marks) { const s = document.getElementById(id); if (!s) continue; const b = document.createElement('b'); b.style.top = Math.min(1, (s.getBoundingClientRect().top + scrollY) / max) * (span - len) + len / 2 + 'px'; bar.append(b) }
  }
  const draw = () => { const y = get(); if (Math.abs(y - last) < .2) return; last = y; thumb.style.transform = `translateY(${Math.min(1, Math.max(0, y / max)) * (span - len)}px)`; bar.classList.add('moving'); clearTimeout(idle); idle = setTimeout(() => bar.classList.remove('moving'), 900) }
  const at = e => (e.clientY - bar.getBoundingClientRect().top - grab) / (span - len) * max
  bar.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); const t = thumb.getBoundingClientRect(), on = e.clientY >= t.top && e.clientY <= t.bottom; grab = on ? e.clientY - t.top : len / 2; bar.setPointerCapture(e.pointerId); bar.classList.add('held'); if (!on) to(at(e), false) })
  bar.addEventListener('pointermove', e => { if (grab !== null) to(at(e), true) })
  const end = () => { grab = null; bar.classList.remove('held') }; bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end)
  new ResizeObserver(measure).observe(document.body); addEventListener('resize', measure); measure(); return { draw, measure }
}
