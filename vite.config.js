import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Identifies this deploy; the iOS shell compares it with /version.json on resume
// and reloads when a newer build is live (the app otherwise keeps old JS for days).
const BUILD_ID = (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 12) || Date.now().toString(36)
const versionJson = {
  name: 'version-json',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) })
  },
}

export default defineConfig({
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  // NEXT_PUBLIC_ is accepted alongside Vite's own prefix so the Mapbox token
  // can use the conventional NEXT_PUBLIC_MAPBOX_TOKEN name. Anything with
  // either prefix is inlined into the client bundle — public values only.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [
    versionJson,
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icon-192.svg', 'og-image.svg', 'icon-192.png', 'icon-512.png', 'app-icon-1024.png'],
      manifest: {
        name: 'TheWay Bible App',
        short_name: 'TheWay',
        description: 'Study the King James Bible with Strong\'s word study, commentaries, memory verses, and journaling.',
        start_url: '/home',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#faf7f2',
        theme_color: '#c9a84c',
        categories: ['education', 'books'],
        icons: [
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/app-icon-1024.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' },
        ],
      },
      workbox: {
        importScripts: ['/clear-private-cache.js'],
        // Pre-cache the app shell
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The map engine and the geocoding dataset are excluded from precache.
        // mapbox-gl is loaded as a UMD global from /mapbox-gl.js (public/).
        // Mapbox's terms also don't allow stashing their tiles offline.
        globIgnores: ['landing/**','kids/**','**/mapbox-gl.js', '**/mapbox-gl.css', '**/mapbox-gl-*.js', '**/mapbox-gl-*.css', '**/bible-places-*.js'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // Server-rendered SEO pages must never be answered with the app shell
        // by the service worker: it would serve index.html from cache, the SPA
        // would boot on a route it does not have, and the visitor would get the
        // app's own 404 even though the server returned the real page.
        // THIS LIST AND THE SPA CATCH-ALL IN vercel.json HAVE TO AGREE. Adding a
        // new SEO prefix means adding it in both places.
        // The service worker must not answer navigations to server-rendered SEO
        // routes with the app shell: curl sees the real page, the browser sees the
        // app's own 404. That has now happened twice - /bible-names in September,
        // /strongs in October - because a denylist has to be extended by hand for
        // every route added, in a file nobody thinks to open when adding one.
        //
        // So the allowlist is what decides: these are the app's own screens, taken
        // from the <Route> list in src/App.jsx, and a navigation that is not one of
        // them is left to the server. Anything added to the SEO renderer is then
        // safe by default. A screen missed here still works online, since the
        // catch-all rewrite serves index.html; it just is not available offline.
        // The denylist stays as a second guard and as the list of SEO prefixes.
        navigateFallbackAllowlist: [
          /^\/$/, /^\/home(\/|$)/, /^\/read(\/|$)/, /^\/word(\/|$)/, /^\/memory(\/|$)/,
          /^\/journal(\/|$)/, /^\/progress(\/|$)/, /^\/onboarding(\/|$)/, /^\/login(\/|$)/,
          /^\/search(\/|$)/, /^\/plans(\/|$)/, /^\/prayers(\/|$)/, /^\/dictionary(\/|$)/,
          /^\/devotional(\/|$)/, /^\/how-to-study-the-bible(\/|$)/, /^\/people(\/|$)/,
          /^\/timeline(\/|$)/, /^\/library(\/|$)/, /^\/settings(\/|$)/, /^\/groups(\/|$)/,
          /^\/topics(\/|$)/, /^\/bookmarks(\/|$)/, /^\/meditation(\/|$)/, /^\/auth(\/|$)/,
          /^\/reset-password(\/|$)/, /^\/welcome(\/|$)/, /^\/commentaries(\/|$)/, /^\/hymns(\/|$)/, /^\/poems(\/|$)/,
        ],
        navigateFallbackDenylist: [/^\/verse-of-the-day(\/|$)/,/^\/bible(\/|$)/, /^\/bible-names(\/|$)/, /^\/verses-about(\/|$)/, /^\/strongs(\/|$)/, /^\/christmas(\/|$)/, /^\/articles(\/|$)/, /^\/about(\/|$)/, /^\/sitemap/, /^\/api\//],
        // Runtime caching strategies
        runtimeCaching: [
          {
            // Bible API — cache chapters as they're read
            urlPattern: /^https:\/\/bible-api\.com\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'bible-chapters',
              expiration: { maxEntries: 500, maxAgeSeconds: 30 * 24 * 60 * 60 }, // 30 days
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // App data (dictionary, people, timeline, commentaries, Bible text…):
            // serve what was seen before when offline, refresh in the background.
            // Narration is not here: downloaded books keep it in their own cache.
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/data/') && !url.pathname.endsWith('search-index.json'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'app-data',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Search index — cache for offline keyword search
            urlPattern: /\/data\/search-index\.json$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'search-index',
              expiration: { maxEntries: 1, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Google Fonts stylesheets
            urlPattern: /^https:\/\/fonts\.googleapis\.com\//,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: { maxEntries: 5, maxAgeSeconds: 60 * 24 * 60 * 60 },
            },
          },
          {
            // Google Fonts files
            urlPattern: /^https:\/\/fonts\.gstatic\.com\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },

        ],
      },
    }),
  ],
  resolve: {
    dedupe: ['react', 'react-dom', 'react/jsx-runtime'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('src/data/biblePlaces.json')) return 'bible-places';
        },
      },
    },
  },
  server: {
    proxy: {
      '/api/commentary': {
        target: 'https://historicalchristian.faith',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/commentary/, ''),
      },
      '/api/websters': {
        target: 'https://webstersdictionary1828.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/websters/, '/Dictionary'),
      },
    },
  },
})
