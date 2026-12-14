/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'MealMatrix – Essensplaner',
        short_name: 'MealMatrix',
        description: 'Flexitarischer Essensplaner mit Pre-Prep-Tresor, Einkaufsliste und Swimlane-Kochmodus',
        lang: 'de',
        theme_color: '#14532d',
        background_color: '#fafaf9',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Einkaufsliste', url: '/#/shopping', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Wochenplaner', url: '/#/planner', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: 'index.html',
        // Supabase-Requests nie cachen – Daten kommen aus IndexedDB
        navigateFallbackDenylist: [/^\/rest\//],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
