import { products, drop, store, sizes, sizeChart, dropOpen, statusOf, money } from './data.js'
export const $ = (s, r = document) => r.querySelector(s)
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild }
const byId = id => products.find(p => p.id === id)
const say = t => { $('#live').textContent = ''; requestAnimationFrame(() => $('#live').textContent = t) }
export const thumbs = Object.fromEntries(products.map(p => [p.id, `${import.meta.env.BASE_URL}posters/${p.id}.webp`]))

// ---- cart ----------------------------------------------------------------------------------
let cart = []; try { cart = JSON.parse(localStorage.getItem('notsag-cart') || '[]').filter(i => byId(i.id) && sizes.includes(i.size) && i.qty > 0) } catch {}
const inCart = id => cart.reduce((n, i) => n + (i.id === id ? i.qty : 0), 0)
const room = p => (p.line === 'limited' ? p.left - inCart(p.id) : 99)
function save() { try { localStorage.setItem('notsag-cart', JSON.stringify(cart)) } catch {} $('#count').textContent = cart.reduce((n, i) => n + i.qty, 0); drawBag() }
function add(p, size) { if (room(p) < 1) return false; const i = cart.find(i => i.id === p.id && i.size === size); i ? i.qty++ : cart.push({ id: p.id, size, qty: 1 }); save(); say(`${p.short}, size ${size}, added to cart`); return true }
function drawBag() {
  const b = $('#bag-body'); cart = cart.filter(i => statusOf(byId(i.id)) !== 'archived')
  if (!cart.length) { b.innerHTML = '<div class="empty"><p>Nothing in here yet. Pick a tee and a size to start.</p><button type="button" class="cta" data-go="#catalog">See all tees</button></div>'; return }
  const total = cart.reduce((n, i) => n + i.qty * byId(i.id).price, 0)
  b.innerHTML = `<ul class="items">${cart.map((i, k) => { const p = byId(i.id); return `<li class="item"><img src="${thumbs[p.id]}" alt=""><div><p class="name">${p.short}</p><p class="note">Size ${i.size}</p><div class="qty"><button type="button" class="ico" data-q="${k},-1" aria-label="One less ${p.short}"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button><b>${i.qty}</b><button type="button" class="ico" data-q="${k},1" ${room(p) < 1 ? 'disabled' : ''} aria-label="One more ${p.short}"><svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg></button></div></div><p>${money(i.qty * p.price)}</p></li>` }).join('')}</ul><p class="total"><span>Total</span><span>${money(total)}</span></p><button type="button" class="cta" id="pay">Check out</button><p class="hint" id="pay-hint" role="status"></p>`
}
function pay() {
  if (store.checkoutUrl) return location.assign(store.checkoutUrl)
  if (store.whatsapp) { const t = cart.map(i => `${i.qty} x ${byId(i.id).name}, ${i.size}`).join('\n') + `\nTotal ${money(cart.reduce((n, i) => n + i.qty * byId(i.id).price, 0))}`; return window.open(`https://wa.me/${store.whatsapp}?text=${encodeURIComponent('Hi NOTSAG, I want to order:\n' + t)}`, '_blank', 'noopener') }
  $('#pay-hint').textContent = 'Checkout is not connected yet. Your cart is saved on this device.'
  console.info('[notsag] Set store.whatsapp or store.checkoutUrl in src/data.js to enable checkout.')
}

// ---- pieces --------------------------------------------------------------------------------
let uid = 0
function buy(p) {
  const n = 'size' + uid++; if (statusOf(p) === 'archived') return '<p class="note">Sold out</p>'
  return `<form class="buy" data-id="${p.id}" novalidate><fieldset class="sizes"><legend class="vh">Size</legend>${sizes.map(s => `<label><input type="radio" name="${n}" value="${s}">${s}</label>`).join('')}</fieldset><div class="row"><button class="cta">Add to cart</button>${p.more === false ? '' : `<button type="button" class="txt" data-detail="${p.id}">Details and sizing</button>`}</div><p class="hint" role="alert"></p></form>`
}
const stock = p => `<div class="left"><span><b>${p.left}</b> of ${p.edition} left</span><i style="--p:${p.left / p.edition * 100}" aria-hidden="true"></i></div>`
const view = p => `<div class="view" tabindex="0" role="group" aria-roledescription="3D view" aria-label="${p.name}. Drag or use the left and right arrow keys to turn it." style="--poster:url(${import.meta.env.BASE_URL}posters/${p.id}.webp)"></div>`

export function buildPage() {
  const pin = $('#orbit-pin'), line = products.filter(p => p.line === 'collection')
  pin.innerHTML = view(line[0]) + '<p class="turn">Drag to turn it around</p>' + line.map((p, i) => `<article class="sheet" ${i ? 'inert' : ''}><h2 class="name">${p.no} / ${p.name}</h2><p class="price">${money(p.price)}</p><p class="desc">${p.desc}</p>${buy(p)}</article>`).join('') + `<div class="index" role="group" aria-label="Choose a tee">${line.map((p, i) => `<button type="button" data-i="${i}" aria-label="${p.short}" aria-current="${!i}">${p.no}</button>`).join('')}</div>`
  $('#year').textContent = new Date().getFullYear(); if (store.instagram) $('#social').innerHTML = `<a href="https://instagram.com/${store.instagram}" rel="noopener" target="_blank">Instagram</a>`
  return line
}
export function buildDrop() {
  const lim = products.filter(p => p.line === 'limited'), open = dropOpen()
  $('#drop-title').textContent = drop.name; $('#hero-drop-name').textContent = `${drop.name}, limited`
  $('#drop-copy').textContent = open ? `Two tees, ${lim[0].edition} of each. When the clock runs out they move to the archive.` : 'This drop is closed. Both tees are in the archive.'
  $('#drop-pair').innerHTML = lim.map(p => `<article data-tee="${p.id}">${view(p)}<div><h3 class="name">${p.name}</h3><p class="price">${money(p.price)}</p><p class="desc">${p.desc}</p>${open ? stock(p) : ''}${buy(p)}</div></article>`).join('')
  return lim
}
const card = p => `<article data-tee="${p.id}" data-line="${p.line}">${view(p)}<div class="top-row"><h3 class="name">${p.name}</h3><p class="price">${money(p.price)}</p></div><p class="note">${statusOf(p) === 'limited' ? `Limited, ${p.left} of ${p.edition} left` : statusOf(p) === 'archived' ? `${drop.name}, closed` : 'Collection'}</p>${statusOf(p) === 'archived' ? '' : buy(p)}</article>`
export function buildCatalog() {
  const live = products.filter(p => statusOf(p) !== 'archived'), old = products.filter(p => statusOf(p) === 'archived')
  $('#grid').innerHTML = live.map(card).join('')
  const opts = [['all', 'All'], ['collection', 'Collection'], ['limited', 'Limited']].filter(([k]) => k === 'all' || live.some(p => p.line === k))
  $('#filters').innerHTML = opts.map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${k === 'all'}">${l}</button>`).join('')
  $('#archive-body').innerHTML = old.length ? `<div class="grid">${old.map(card).join('')}</div>` : `<p>Past drops, kept on show after they sell out. ${drop.name} closes on ${new Date(drop.closes).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} and these two will be the first ones here.</p><div class="grid ghosts">${products.filter(p => p.line === 'limited').map(p => `<article data-tee="${p.id}">${view(p)}</article>`).join('')}</div>`
}
export function tickDrop() {
  const ms = Math.max(0, Date.parse(drop.closes) - Date.now()), s = Math.floor(ms / 1000), v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60], pad = n => String(n).padStart(2, '0'), c = $('#countdown')
  $('#hero-drop-time').textContent = ms ? `Closes in ${v[0]}d ${pad(v[1])}h ${pad(v[2])}m` : 'Closed'
  if (!ms) { c.hidden = true; return false }
  if (!c.children.length) c.innerHTML = ['days', 'hours', 'minutes', 'seconds'].map(l => `<div><b></b><span>${l}</span></div>`).join('')
  c.querySelectorAll('b').forEach((b, i) => { const t = pad(v[i]); if (b.textContent !== t) b.textContent = t }); return true
}
export function detailHtml(p) {
  return `<div class="room-in"><div class="stand" style="position:relative">${view(p)}<div class="sides"><button type="button" class="txt" data-side="0">Front</button><button type="button" class="txt" data-side="1">Back</button><button type="button" class="txt" data-zoom>Zoom in</button></div></div><div class="info"><h2 class="name" id="d-name">${p.name}</h2><p class="price">${money(p.price)}</p><p class="desc">${p.desc}</p><ul class="facts">${p.details.map(d => `<li>${d}</li>`).join('')}</ul>${statusOf(p) === 'limited' ? stock(p) : ''}${buy({ ...p, more: false })}
  <table><caption>Measured flat, in cm</caption><thead><tr><th>Size</th><th>Chest</th><th>Length</th><th>Sleeve</th></tr></thead><tbody>${sizes.map(s => `<tr><th scope="row">${s}</th>${sizeChart[s].map(n => `<td>${n}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div><button type="button" class="ico close" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19"/></svg></button>`
}

export function wire({ openDetail, scrollTo, hold }) {
  save()
  const dlg = id => $('#' + id), open = id => { if (id === 'bag') drawBag(); if (id === 'search') find(''); dlg(id).showModal(); hold(true) }
  document.querySelectorAll('dialog').forEach(d => { d.addEventListener('close', () => hold(!!$('dialog[open]'))); d.addEventListener('click', e => { if (e.target === d && !d.classList.contains('room')) d.close() }) })
  const find = q => { q = q.trim().toLowerCase(); const hit = products.filter(p => !q || (p.name + ' ' + p.desc + ' ' + p.line).toLowerCase().includes(q)); $('#found').innerHTML = hit.length ? hit.map(p => `<li><button type="button" data-detail="${p.id}"><img src="${thumbs[p.id]}" alt=""><span><span class="name">${p.short}</span><br>${money(p.price)}</span></button></li>`).join('') : '<li>No tee matches that. Try "chrome" or "limited".</li>' }
  $('#q').addEventListener('input', e => find(e.target.value)); $('#search form').addEventListener('submit', e => { if (document.activeElement === $('#q')) { e.preventDefault(); $('#found button')?.focus() } })
  document.addEventListener('submit', e => { const f = e.target.closest('.buy'); if (!f) return; e.preventDefault(); const p = byId(f.dataset.id), s = f.querySelector(':checked'), h = $('.hint', f), b = $('.cta', f)
    if (!s) { h.textContent = 'Pick a size first.'; f.querySelector('input').focus(); return }
    if (!add(p, s.value)) { h.textContent = `All ${p.left} that are left are in your cart.`; return }
    h.textContent = ''; b.textContent = 'Added to cart'; b.classList.add('done'); clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = 'Add to cart'; b.classList.remove('done') }, 1800) })
  document.addEventListener('change', e => { const f = e.target.closest('.buy'); if (f) $('.hint', f).textContent = '' })
  document.addEventListener('click', e => { const t = e.target.closest('[data-open],[data-detail],[data-q],[data-f],[data-go],a[href^="#"],#pay'); if (!t) return
    if (t.dataset.open) open(t.dataset.open)
    else if (t.dataset.detail) { dlg('search').close(); openDetail(byId(t.dataset.detail)) }
    else if (t.dataset.q) { const [k, d] = t.dataset.q.split(',').map(Number); cart[k].qty += d; if (cart[k].qty < 1) cart.splice(k, 1); save(); ($(`[data-q="${k},${d}"]:not(:disabled)`) || $('#bag form button')).focus() }
    else if (t.dataset.f) { document.querySelectorAll('#filters button').forEach(b => b.setAttribute('aria-pressed', b === t)); document.querySelectorAll('#grid article').forEach(a => a.hidden = t.dataset.f !== 'all' && a.dataset.line !== t.dataset.f); dispatchEvent(new Event('resize')) }
    else if (t.id === 'pay') pay()
    else { const to = t.dataset.go || t.getAttribute('href'); if (to.length < 2) return; e.preventDefault(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); scrollTo(to) } })
}
