// Everything you will want to edit lives here: products, prices, stock, drop dates, checkout.

export const store = {
  currency: 'USD',
  // Checkout: put your WhatsApp number (digits only, with country code) or a checkout URL.
  whatsapp: '',
  checkoutUrl: '',
  instagram: '',
}

export const drop = {
  name: 'Drop 01',
  // Real closing date. When it passes, limited tees move to the archive by themselves.
  closes: '2027-01-10T23:59:00-03:00',
}

const heavy = ['280 gsm cotton', 'Oversized, drop shoulder', 'Ribbed collar, twin-needle hems']

// art: x / y = centre of the print on the chest in cm (0,0 is the neck), w = width in cm
export const products = [
  {
    id: 'nebula', no: '01', name: 'Nebula Chrome Oversized Tee', short: 'Nebula Chrome', price: 78, line: 'collection',
    desc: 'Heavyweight 280GSM cotton with 3D liquid metal cyber graphics and drop-shoulder silhouette',
    details: heavy, cloth: { base: '#29292b', fade: '#5c5d62', wash: 0.34 },
    front: { art: 'nebula', x: 0, y: -21.5, w: 40 }, back: { art: 'wordmark', x: 0, y: -9, w: 13 },
  },
  {
    id: 'orbit', no: '02', name: 'Cyber-Orbit Graphic Tee', short: 'Cyber-Orbit', price: 84, line: 'collection',
    desc: 'Vintage wash heavyweight cotton featuring iridescent chrome 3D graphics and reinforced stitching',
    details: heavy, cloth: { base: '#3c4a62', fade: '#8492a9', wash: 0.95 },
    front: { art: 'orbit', x: 0, y: -23, w: 40 }, back: { art: 'wordmark', x: 0, y: -9, w: 13 },
  },
  {
    id: 'cirrus', no: '03', name: 'Cirrus Echo Tee', short: 'Cirrus Echo', price: 74, line: 'collection',
    desc: 'Bright white cotton. The wordmark repeats down the chest and thins out like high cloud',
    details: heavy, cloth: { base: '#e9edf1', fade: '#ffffff', wash: 0.15 },
    front: { art: 'cirrus', x: 0, y: -27, w: 38 }, back: { art: 'halo', x: 0, y: -27, w: 30 },
  },
  {
    id: 'halo', no: '04', name: 'North Halo Tee', short: 'North Halo', price: 78, line: 'collection',
    desc: 'Cobalt cotton with a chrome compass star across the chest, points out to the seams',
    details: heavy, cloth: { base: '#173a86', fade: '#4c74c4', wash: 0.4 },
    front: { art: 'halo', x: 0, y: -27, w: 37 }, back: { art: 'wordmark', x: 0, y: -9, w: 13 },
  },
  {
    id: 'golden', no: '05', name: 'Golden Hour Tee', short: 'Golden Hour', price: 96, line: 'limited', edition: 100, left: 37,
    desc: 'The ten minutes before the sun goes under, printed edge to edge on sand cotton',
    details: heavy, cloth: { base: '#e6d6bf', fade: '#f7ecdb', wash: 0.35 },
    front: { art: 'golden', x: 0, y: -31, w: 36 }, back: { art: 'wordmark', x: 0, y: -9, w: 13 },
  },
  {
    id: 'eclipse', no: '06', name: 'Eclipse Tee', short: 'Eclipse', price: 98, line: 'limited', edition: 100, left: 12,
    desc: 'Deep black cotton with a corona burning behind the wordmark',
    details: heavy, cloth: { base: '#0d0e13', fade: '#25272f', wash: 0.18 },
    front: { art: 'eclipse', x: 0, y: -25, w: 39 }, back: { art: 'wordmark', x: 0, y: -9, w: 13 },
  },
]

export const sizes = ['S', 'M', 'L', 'XL']
// Flat measurements in cm: chest width, body length, sleeve length
export const sizeChart = { S: [55, 69, 23], M: [58, 72, 24], L: [61, 74, 25], XL: [64, 76, 26] }

export const dropOpen = () => Date.now() < Date.parse(drop.closes)
export const statusOf = p => (p.line === 'limited' && (!dropOpen() || p.left <= 0) ? 'archived' : p.line)
export const money = n => `$${n.toFixed(2)} ${store.currency}`
