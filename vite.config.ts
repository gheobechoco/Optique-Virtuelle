import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { createHash } from 'node:crypto';

// BASE_PATH est défini par le workflow GitHub Pages (« /Optique-Virtuelle/ ») ; « / » ailleurs (Vercel, local).
const base = process.env.BASE_PATH ?? '/';

// Code PIN admin : seule son empreinte SHA-256 (salée) entre dans le site, jamais le code lui-même.
const ADMIN_SALT = 'optique-virtuelle/admin';
const adminPin = process.env.ADMIN_PIN || process.env.VITE_ADMIN_PIN || '2026';

export default defineConfig({
  base,
  define: {
    __ADMIN_PIN_HASH__: JSON.stringify(createHash('sha256').update(`${ADMIN_SALT}:${adminPin}`).digest('hex')),
    __ADMIN_PIN_DEFAULT__: JSON.stringify(adminPin === '2026'),
  },
  build: { chunkSizeWarningLimit: 1500 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon-v2.png'],
      manifest: {
        name: 'Tissoir — le miroir de la mode africaine',
        short_name: 'Tissoir',
        // Icônes renommées (-v2) à chaque changement de logo : les téléphones ne rechargent pas une icône au même nom
        id: base,
        description: 'Tissu et miroir : essayez la mode africaine en 3D, en réalité augmentée et par IA, puis commandez sur WhatsApp.',
        lang: 'fr',
        theme_color: '#0f6b4b',
        background_color: '#f6f3ee',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icons/icon-192-v2.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512-v2.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Précache : seulement l'interface (code, styles, icônes), ~2 Mo. Les photos (≈ 10 Mo) ne sont plus
        // téléchargées d'avance — important pour les petits forfaits — mais gardées dès qu'elles ont été vues.
        globPatterns: ['**/*.{js,css,html,svg,ico,woff2}', 'icons/*.png', 'apple-touch-icon-v2.png'],
        globIgnores: ['**/*.glb', '**/*.gltf', 'mediapipe/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            // Moteur MediaPipe (WASM) et modèle de posture : mis en cache à la 1re ouverture du miroir → AR hors-ligne
            urlPattern: ({ url }) => url.pathname.includes('/mediapipe/'),
            handler: 'CacheFirst',
            options: { cacheName: 'mediapipe', expiration: { maxEntries: 10 } },
          },
          {
            // Photos (catalogue, looks, mannequins) : servies depuis le cache, rafraîchies en arrière-plan
            urlPattern: ({ request, sameOrigin }) => sameOrigin && request.destination === 'image',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'images', expiration: { maxEntries: 400, maxAgeSeconds: 60 * 24 * 3600 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.glb') || url.pathname.endsWith('.gltf'),
            handler: 'CacheFirst',
            options: { cacheName: 'models-3d-v2', expiration: { maxEntries: 150 } },
          },
        ],
      },
    }),
  ],
});
