import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH est défini par le workflow GitHub Pages (« /Optique-Virtuelle/ ») ; « / » ailleurs (Vercel, local).
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  build: { chunkSizeWarningLimit: 1500 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Optique Virtuelle — Cabine d’essayage',
        short_name: 'Optique Virtuelle',
        description: 'Essayez la collection en 3D, en réalité augmentée et par IA.',
        lang: 'fr',
        theme_color: '#1e3a5f',
        background_color: '#f6f3ee',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Interface + visuels du catalogue en précache ; .glb et moteur AR exclus (chargés à la demande).
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,ico,woff2}'],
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
            urlPattern: ({ url }) => url.pathname.endsWith('.glb') || url.pathname.endsWith('.gltf'),
            handler: 'CacheFirst',
            options: { cacheName: 'models-3d', expiration: { maxEntries: 150 } },
          },
        ],
      },
    }),
  ],
});
