import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The landing is its own SPA (own entry, own build, own deploy) that borrows the app's code through "@/":
// the sphere's simulation and shaders, the Pomodoro presets, the breathing clock and the lofi stations are the
// real ones, not copies.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // Its own public folder: only the favicon and the icon (copies of the app's); the app's recordings and
  // service worker stay out of the landing's deploy.
  publicDir: fileURLToPath(new URL('./public', import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../src', import.meta.url)),
      '~': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: { port: 5174 },
  preview: { port: 4174 },
  build: {
    // Small files go inside the CSS by default, but the CSP takes no font from there (font-src 'self').
    assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined),
    outDir: fileURLToPath(new URL('../dist-landing', import.meta.url)),
    emptyOutDir: true,
    // Two pages: the landing, and the one before the Windows installer (server/app.ts has it at /descargar/windows).
    rollupOptions: { input: [fileURLToPath(new URL('./index.html', import.meta.url)), fileURLToPath(new URL('./descargar.html', import.meta.url))] },
    // three.js is the one big chunk, loaded after the first paint.
    chunkSizeWarningLimit: 600,
  },
})
