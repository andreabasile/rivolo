import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

const target = process.env.QBT_URL ?? 'http://localhost:18082'

export default defineConfig({
  plugins: [vue()],
  base: './',
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  // qBittorrent serves an alternative UI from <root>/public, before and after login.
  build: { outDir: 'dist/public', emptyOutDir: true },
  server: {
    // Test instances write here constantly; watching it would reload the page.
    watch: { ignored: ['**/.dev/**'] },
    proxy: {
      '/api': {
        target,
        changeOrigin: true,
        // qBittorrent's CSRF check compares Origin/Referer with Host.
        configure: (proxy) =>
          proxy.on('proxyReq', (req) => {
            req.removeHeader('origin')
            req.removeHeader('referer')
          }),
      },
    },
  },
  test: { include: ['src/**/*.test.ts'] },
})
