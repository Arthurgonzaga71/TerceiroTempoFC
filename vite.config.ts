import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        id: '/',
        name: 'Terceiro Tempo',
        short_name: 'Terceiro Tempo',
        lang: 'pt-BR',
        description: 'Rankings e estatísticas de futebol',
        theme_color: '#111111',
        background_color: '#111111',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        start_url: '/app',
        scope: '/',
        icons: [
          { src: '/terceiro-tempo-app-192-v2.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/terceiro-tempo-app-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
    }),
  ],
  resolve: { alias: { '@': '/src' } },
})
