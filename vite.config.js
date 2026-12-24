import { defineConfig } from 'vite'
// GitHub Pages serves the site from /store/. With your own domain, change this to '/'.
export default defineConfig(({ command, isPreview }) => ({ base: command === 'build' || isPreview ? '/store/' : '/' }))
