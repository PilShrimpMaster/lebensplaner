import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base './' funktioniert auf GitHub Pages (Unterordner) und lokal gleichermaßen.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'LebenPlaner · CCPD',
        short_name: 'LebenPlaner',
        description: 'Dein Leben als Krimiserie in Miami: Aufgaben werden Fälle.',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b0d1a',
        theme_color: '#0b0d1a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}', '**/*latin-*.woff2', '**/*latin-wght*.woff2'] },
    }),
  ],
  test: { environment: 'node' },
});
