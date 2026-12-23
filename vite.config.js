import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      // 不要把 images 加進來：includeAssets 會蓋過下面的 globIgnores，每台新裝置會多下載快 5 MB
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: '台中高工資訊科',
        short_name: '中工資訊',
        description: '台中高工資訊科科網：統測倒數、行事曆、公告、科學會',
        lang: 'zh-Hant-TW',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#0a0a0a',
        background_color: '#0a0a0a',
        // 長按主畫面的圖示：直接到最常看的三個地方
        shortcuts: [
          { name: '我的課表', url: '/login?tab=timetable', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: '行事曆', url: '/calendar', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: '公告', url: '/news', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] }
        ],
        // 圖檔由 Pillow 產生；maskable 是滿版、圖案在中間安全區，給 Android 裁成各種形狀
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        importScripts: ['/push-sw.js'], // 手機推播（public/push-sw.js）
        navigateFallback: '/index.html',
        // 行事曆訂閱檔、sitemap.xml、robots.txt、內測更新日誌 PDF（/docs/）要直接拿到檔案，不能被換成網站首頁
        navigateFallbackDenylist: [/\.(ics|xml|txt|pdf)$/, /^\/docs\//],
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,webp}'],
        // 照片（科幹、團體照、歷屆幹介）不預先下載，看到才下載、下載過就存起來，第一次安裝才不會一次抓好幾 MB
        // three.js 和 3D 遊戲（約 0.8 MB）也一樣，打開遊戲才下載
        globIgnores: ['push-sw.js', 'images/**', 'assets/three*', 'assets/*3d-*.js', 'assets/OrbitControls*'],
        // Google Fonts 存到手機裡，離線打開也是同樣的字
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /^\/assets\/(three|OrbitControls|\w+3d-).*\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'site-3d', expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 60 } }
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/images/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'site-images',
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 60 }
            }
          },
          {
            // 台北黑體切成很多小檔，用到哪份才下載哪份，下載過就存起來
            urlPattern: ({ url }) => url.pathname.startsWith('/fonts/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'site-fonts',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 365 }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
})
