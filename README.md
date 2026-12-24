<p align="center">
  <a href="https://notsag.art/store/"><img src="docs/banner.jpg" alt="The NOTSAG logo in chrome over a sky that goes from day to golden hour to night" width="100%"></a>
</p>

<p align="center">
  <a href="https://notsag.art/store/"><img src="https://img.shields.io/badge/live-notsag.art%2Fstore-1356ae?style=flat-square" alt="Live site"></a>
  <a href="https://github.com/notsaggs/store/actions/workflows/pages.yml"><img src="https://img.shields.io/github/actions/workflow/status/notsaggs/store/pages.yml?branch=main&style=flat-square&label=deploy" alt="Deploy status"></a>
  <img src="https://img.shields.io/badge/three.js-0.188-e08a7a?style=flat-square" alt="three.js 0.188">
  <img src="https://img.shields.io/badge/Vite-8-1b2654?style=flat-square" alt="Vite 8">
</p>

**NOTSAG** is a clothing store set above the clouds. You fly through a chrome logo in a live 3D sky, and every tee is a 3D model you can turn around before you add it to the cart. The sky runs through day, golden hour and night while you scroll.

> This is a test version. Checkout is not connected yet, and the stock and drop dates are placeholders.

<p align="center">
  <img src="docs/demo.webp" alt="Scrolling from the chrome logo through the clouds to the tees, ending at the night drop" width="720">
</p>

## Features

- **A sky with its own clock.** Volumetric clouds, sun, moon and stars are drawn live. The time moves on its own, or you can drag it, pause it or match it to your local time.
- **Tees you can turn.** Drag, flick or use the arrow keys. The detail view adds front, back and zoom.
- **Limited drops.** Each drop has a countdown and a stock bar. When the date passes or a tee sells out, it moves to the archive by itself.
- **A working cart.** Sizes, quantities and stock limits are checked, and the cart is saved in the browser.
- **Search and filters.** Find a tee by name, or show only the collection or the limited pieces.
- **Built for phones too.** Scrolling is fully native on touch screens, and each tee scrolls together with its text.
- **Adapts to the device.** Sky detail drops when frames get slow. There is a calmer version for people who prefer reduced motion, and still images when WebGL is not available.

| Collection | Limited drop | Catalog |
|:---:|:---:|:---:|
| <img src="docs/collection.jpg" alt="A black tee next to its name, price and sizes" width="270"> | <img src="docs/drop.jpg" alt="Two limited tees under the moon with a countdown" width="270"> | <img src="docs/catalog.jpg" alt="Three tees in the catalog grid" width="270"> |

## Getting started

You need [Node.js](https://nodejs.org) 24, the version used for the deploy.

```
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the store at `http://localhost:5173` |
| `npm run build` | Builds the static site into `dist/` |
| `npm run preview` | Serves the built site locally, under `/store/` |

Every push to `main` builds the site and publishes it to GitHub Pages.

## Configuration

Everything you would normally change is in [`src/data.js`](src/data.js).

| Setting | Current value | What it does |
|---|---|---|
| `store.currency` | `'USD'` | Currency code shown after each price |
| `store.whatsapp` | empty | Sends the order to this number. Digits only, with country code |
| `store.checkoutUrl` | empty | Sends the buyer to this payment page. Used first if both are set |
| `store.instagram` | empty | Adds an Instagram link to the footer |
| `drop.name` | `'Drop 01'` | Name of the current drop |
| `drop.closes` | `2027-01-10`, 23:59 (UTC-3) | When the drop ends and its tees are archived |
| `products` | 6 tees | Name, price, stock, fabric colour and print position |
| `sizeChart` | S to XL | Flat measurements in cm |

The site is served from `/store/`. To use the root of a domain, change `base` in [`vite.config.js`](vite.config.js) and the link preview addresses in [`index.html`](index.html).

## Project layout

| Path | What is there |
|---|---|
| `src/stage.js` | The 3D scene, camera and scroll sequence |
| `src/clouds.js`, `src/hours.js` | Clouds and the sky colours for each hour |
| `src/tee.js`, `src/logo.js` | Fabric, prints and the chrome logo |
| `src/ui.js` | Catalog, cart, search and drop |
| `public/prints/` | Tee artwork, as transparent WebP |
| `tools/` | Python and Blender scripts that generate the logo, prints and tee model |

## Credits

Made by **NOTSAG**. Built with [three.js](https://threejs.org), [Vite](https://vite.dev) and [Lenis](https://github.com/darkroomengineering/lenis). Set in [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) and [Archivo](https://fonts.google.com/specimen/Archivo), both under the SIL Open Font License.
