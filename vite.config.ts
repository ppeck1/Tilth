import { defineConfig } from 'vite'
import { offlineBuild } from './tools/offline-build.ts'

export default defineConfig({
  plugins: [offlineBuild()],
  optimizeDeps: { entries: ['index.html'] },
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.project/**',
        '**/.local/**',
        '**/References/**',
        '**/*.garden',
      ],
    },
  },
  build: {
    // Cache the rendering library and published cards independently of game updates.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/phaser/')) return 'phaser'
          if (id.includes('/library/cards/') && id.endsWith('.json')) return 'field-cards'
        },
      },
    },
  },
})
