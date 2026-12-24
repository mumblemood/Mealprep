/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Unterpfad für GitHub Pages (z. B. `/Mealprep/`); lokal und in Tests `/`.
const base = process.env.VITE_BASE ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Bauküche – Essensplaner',
        short_name: 'Bauküche',
        description: 'Essensplaner nach dem Baukasten-Prinzip: Vorrat, Rezepte, Wochenplan und Einkaufsliste',
        lang: 'de',
        theme_color: '#FAF7F2',
        background_color: '#FAF7F2',
        display: 'standalone',
        orientation: 'any',
        // relativ zur Base, damit die App unter jedem Unterpfad installierbar ist
        start_url: base,
        scope: base,
        id: base,
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Links aus dem Browser per „Teilen“ an die installierte App schicken → Rezept-Import
        share_target: { action: base, method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
        shortcuts: [
          { name: 'Einkaufsliste', url: `${base}#/shopping`, icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Wochenplaner', url: `${base}#/planner`, icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: `${base}index.html`,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
  },
})
