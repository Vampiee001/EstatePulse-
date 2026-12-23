import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['apple-touch-icon.png', 'icon.svg', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: '/',
          name: 'EstatePulse — Master Dubai Realtor',
          short_name: 'EstatePulse',
          description: 'Mark Stephen, Master Dubai Realtor: UAE off-plan projects, lead Pipeline, qualification and booking in one app.',
          lang: 'en-AE',
          dir: 'ltr',
          categories: ['business', 'productivity'],
          theme_color: '#0B1220',
          background_color: '#0B1220',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          shortcuts: [
            { name: 'UAE Off-Plan', short_name: 'Off-Plan', description: 'Browse UAE off-plan projects', url: '/offplan', icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }] },
            { name: 'Secondary Market', short_name: 'Secondary', description: 'Resale and rent listings', url: '/secondary', icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }] },
            { name: 'Book a Meeting', short_name: 'Book', description: 'Book a meeting or site visit with Mark', url: '/book/mark', icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }] },
          ],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          cleanupOutdatedCaches: true,
          // Offline navigation falls back to the app shell; API/data routes
          // are never served from cache (leads must always be live).
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

