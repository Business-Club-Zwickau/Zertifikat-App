import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { APP_NAME, CLUB_NAME } from './supabase/functions/_shared/club.ts'

const TITLE = `${APP_NAME} · ${CLUB_NAME}`
const MANIFEST = JSON.stringify({
  name: TITLE,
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

/** Title and app manifest, with the names from club.ts. */
const appInfo = (): Plugin => ({
  name: 'app-info',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => ({
      html: html.replace('%TITLE%', TITLE),
      tags: [{ tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' } }],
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
    hookTimeout: 60_000,
  },
})
