import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The security headers live in vercel.json (that's what the live site sends).
// `npm run preview` serves the built site with the same headers, so they can be
// tested locally before deploying. (The dev server doesn't use them: its hot
// reloading needs inline scripts that the Content-Security-Policy blocks.)
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))
const securityHeaders = Object.fromEntries(
  (vercel.headers?.find((h) => h.source === '/(.*)')?.headers ?? []).map((h) => [h.key, h.value]),
)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  preview: { headers: securityHeaders },
  build: {
    chunkSizeWarningLimit: 700,
    // Fonts always stay separate files: the Content-Security-Policy blocks inlined (data:) ones.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
    rollupOptions: {
      output: {
        // Keep three.js out of the Home page bundle: it only loads on the 3D pages.
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three'
        },
      },
    },
  },
})
