import react from '@vitejs/plugin-react'
import { cpSync, createReadStream, existsSync, statSync, writeFileSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { writeApiV1 } from './scripts/build-api.ts'
import { indexText } from './scripts/build-index.ts'

const root = fileURLToPath(new URL('.', import.meta.url))
const dataRoot = resolve(root, 'data')
const DATA_NETWORK_TIMEOUT_SECONDS = 3

function issueDataPlugin(): Plugin {
  return {
    name: 'issue-data',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const raw = req.url?.split('?')[0] ?? ''
        const prefix = '/humans-ooo/data/'
        if (!raw.startsWith(prefix)) {
          next()
          return
        }
        let rel = ''
        try {
          rel = decodeURIComponent(raw.slice(prefix.length))
        } catch {
          res.statusCode = 400
          res.end('bad path')
          return
        }
        if (rel.includes('\0') || rel.split('/').includes('..')) {
          res.statusCode = 400
          res.end('bad path')
          return
        }
        const file = resolve(dataRoot, rel)
        if (!file.startsWith(`${dataRoot}${sep}`)) {
          res.statusCode = 400
          res.end('bad path')
          return
        }
        if (!existsSync(file) || !statSync(file).isFile()) {
          next()
          return
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-cache')
        if (rel === 'index.json') {
          res.end(indexText(dataRoot))
          return
        }
        const stream = createReadStream(file)
        stream.on('error', () => {
          if (!res.headersSent) {
            res.statusCode = 500
            res.end('read error')
          }
        })
        stream.pipe(res)
      })
    },
    closeBundle() {
      const distData = resolve(root, 'dist/data')
      cpSync(dataRoot, distData, { recursive: true })
      writeFileSync(resolve(distData, 'index.json'), indexText(dataRoot))
      const api = writeApiV1(dataRoot, resolve(distData, 'api/v1'))
      console.log(`api v1: ${api.count} issue(s), latest ${api.latest}`)
    },
  }
}

function previewNotFoundPlugin(): Plugin {
  const distDir = resolve(root, 'dist')
  return {
    name: 'preview-not-found',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const method = req.method ?? 'GET'
        if (method !== 'GET' && method !== 'HEAD') {
          next()
          return
        }
        const raw = req.url?.split('?')[0] ?? ''
        let pathname = raw
        try {
          pathname = decodeURIComponent(raw)
        } catch {
          next()
          return
        }
        if (pathname === '/humans-ooo' || pathname === '/humans-ooo/' || pathname === '/humans-ooo/index.html') {
          next()
          return
        }
        if (!pathname.startsWith('/humans-ooo/')) {
          next()
          return
        }
        const rel = pathname.slice('/humans-ooo/'.length)
        if (!rel || rel.split('/').includes('..') || rel.startsWith('data/')) {
          next()
          return
        }
        const file = resolve(distDir, rel)
        if (!file.startsWith(`${distDir}${sep}`) || existsSync(file)) {
          next()
          return
        }
        const page = resolve(distDir, '404.html')
        if (!existsSync(page)) {
          next()
          return
        }
        res.statusCode = 404
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.setHeader('Cache-Control', 'no-cache')
        if (method === 'HEAD') {
          res.end()
          return
        }
        const stream = createReadStream(page)
        stream.on('error', () => {
          if (!res.headersSent) {
            res.statusCode = 500
            res.end('read error')
          }
        })
        stream.pipe(res)
      })
    },
  }
}

export default defineConfig({
  base: '/humans-ooo/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // The page registers the worker so it can check for updates on launch and
      // when the app returns to the foreground, then reload once.
      injectRegister: false,
      includeAssets: [
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-maskable-192.png',
        'icons/icon-maskable-512.png',
      ],
      manifest: {
        name: '人类续命指南',
        short_name: '续命指南',
        description: '每天一篇的中文科技简报。',
        lang: 'zh-CN',
        dir: 'ltr',
        id: '/humans-ooo/',
        start_url: '/humans-ooo/',
        scope: '/humans-ooo/',
        display: 'standalone',
        background_color: '#faf7f2',
        theme_color: '#faf7f2',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,woff2}'],
        globIgnores: ['**/data/**'],
        // The plugin defaults this to index.html, which would serve the app for every
        // unknown path and hide GitHub Pages' 404.html. Hash routes stay on the precached shell.
        navigateFallback: null,
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        importScripts: ['sw-reload.js'],
        sourcemap: false,
        runtimeCaching: [
          {
            urlPattern: /\/humans-ooo\/data\/.+\.json(?:\?.*)?$/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'renleituixiuban-data',
              networkTimeoutSeconds: DATA_NETWORK_TIMEOUT_SECONDS,
              fetchOptions: {
                cache: 'reload',
              },
              expiration: {
                maxEntries: 32,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [200],
              },
            },
          },
        ],
      },
    }),
    issueDataPlugin(),
    previewNotFoundPlugin(),
  ],
})
