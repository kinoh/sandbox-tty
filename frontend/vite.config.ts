import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    assetsDir: 'ui-assets'
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '')
      },
      '/rtty': {
        target: 'http://localhost:5913',
        changeOrigin: true,
        ws: true
      },
      '/assets': {
        target: 'http://localhost:5913',
        changeOrigin: true
      },
      '/connect': {
        target: 'ws://localhost:5913',
        changeOrigin: true
      }
    }
  }
});
