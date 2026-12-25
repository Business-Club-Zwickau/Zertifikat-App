import { createHash } from 'node:crypto'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { APP_NAME } from './supabase/functions/_shared/club.ts'

const MANIFEST = JSON.stringify({
  name: APP_NAME,
  short_name: APP_NAME,
  lang: 'de',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#FFFFFF',
  theme_color: '#1B3A5C',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
})
// Changes with the content, so that phones never install the app with an outdated name or icon.
const MANIFEST_VERSION = createHash('sha256').update(MANIFEST).digest('hex').slice(0, 8)

/** Title and app manifest, with the names from club.ts. */
const appInfo = (): Plugin => ({
  name: 'app-info',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => ({
      html: html.replace('%TITLE%', APP_NAME),
      tags: [
        { tag: 'link', attrs: { rel: 'manifest', href: `./manifest.webmanifest?v=${MANIFEST_VERSION}` } },
        // iPhone: name below the icon
        { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: APP_NAME } },
      ],
    }),
  },
  configureServer(server) {
    server.middlewares.use('/manifest.webmanifest', (_request, response) => {
      response.setHeader('content-type', 'application/manifest+json')
      response.end(MANIFEST)
    })
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: MANIFEST })
  },
})

export default defineConfig({
  // Relative paths, so the build works under any GitHub Pages address.
  base: './',
  plugins: [react(), appInfo()],
  test: {
    include: ['tests/**/*.test.ts'],
    // Building a test database takes a while on a busy computer.
    hookTimeout: 60_000,
    testTimeout: 60_000,
  },
})
