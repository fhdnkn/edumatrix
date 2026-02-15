import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import mkcert from 'vite-plugin-mkcert'
import legacy from '@vitejs/plugin-legacy'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    mkcert(),
    legacy({
      targets: ['Android >= 4.4', 'iOS >= 9', 'Chrome >= 49'],
      additionalLegacyPolyfills: ['regenerator-runtime/runtime'],
      modernPolyfills: true,
      renderLegacyChunks: true
    })
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    https: false, // Disable HTTPS for Electron dev
    port: 5173,
    strictPort: true,
  },
  build: {
    chunkSizeWarningLimit: 4000,
    // Important for Electron - use relative paths
    base: './',
    outDir: 'dist',
    emptyOutDir: true,
  },
  // Base path for production (Electron loads from file://)
  base: './',
})
