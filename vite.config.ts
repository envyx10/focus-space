import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import { boardFontsPlugin } from './board-fonts-plugin.ts'
import { licensesPlugin } from './licenses-plugin.ts'
import { precachePlugin } from './precache-plugin.ts'

// One id per build: baked into the bundle and written to /version.json, so an open tab can tell a newer deploy exists.
const BUILD_ID = Date.now().toString(36)

const versionPlugin = (): Plugin => ({
  name: 'focus-space:version',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) })
  },
})

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react(), licensesPlugin(), versionPlugin(), boardFontsPlugin(), precachePlugin()],
  // Dev has no version.json, so the update check stays off there.
  define: { __BUILD_ID__: JSON.stringify(command === 'build' ? BUILD_ID : '') },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Not part of the whiteboard: see the file.
      '@excalidraw/mermaid-to-excalidraw': fileURLToPath(new URL('./src/features/board/mermaidOff.ts', import.meta.url)),
    },
  },
  build: {
    // Small files go inside the CSS by default, but the CSP takes no font from there (font-src 'self').
    assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined),
    // Three lazy chunks are big on purpose, not missed splits: three.js (~540 kB), loaded after the first paint, the
    // description editor (TipTap/ProseMirror, ~620 kB, ~195 kB gzip), loaded when a task is opened, and the whiteboard
    // (Excalidraw, ~1,080 kB, ~345 kB gzip), loaded when one is opened.
    chunkSizeWarningLimit: 1100,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Local worktrees (git-ignored) hold copies of the app whose tests would run (and fail) here too.
    exclude: [...configDefaults.exclude, '.claude/**', '**/*.bun.test.ts'],
  },
}))
