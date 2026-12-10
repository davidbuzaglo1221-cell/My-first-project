import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    // Three files instead of one: the library text (three quarters of the code) and React change rarely,
    // so after an update the phone downloads only the app's own code, and the three arrive in parallel.
    rollupOptions:
      mode === 'single'
        ? {}
        : {
            output: {
              manualChunks(id: string) {
                if (id.includes('node_modules')) return 'vendor'
                if (id.includes('/src/content/')) return 'library'
              },
            },
          },
  },
  server: { host: true, port: 5173 },
}))
