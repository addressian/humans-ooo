import react from '@vitejs/plugin-react'
import { cpSync, createReadStream, existsSync, statSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const root = fileURLToPath(new URL('.', import.meta.url))
const dataRoot = resolve(root, 'data')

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
      cpSync(dataRoot, resolve(root, 'dist/data'), { recursive: true })
    },
  }
}

export default defineConfig({
  base: '/humans-ooo/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-maskable-192.png',
        'icons/icon-maskable-512.png',
      ],
      manifest: {
        name: '人类退休办',
        short_name: '人类退休办',
        description: '每天一篇的中文科技简报。',
        lang: 'zh-CN',
        dir: 'ltr',
        id: '/humans-ooo/',
        start_url: '/humans-ooo/',
        scope: '/humans-ooo/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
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
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/data\//],
        skipWaiting: true,
        clientsClaim: true,
        sourcemap: false,
        runtimeCaching: [
          {
            urlPattern: /\/humans-ooo\/data\/.+\.json(?:\?.*)?$/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'renleituixiuban-data',
              networkTimeoutSeconds: 4,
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
  ],
})
