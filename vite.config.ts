import { defineConfig } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { crx } from '@crxjs/vite-plugin'
import manifest from './manifest.json'

// https://vite.dev/config/
export default defineConfig({
  server: {
    watch: {
      usePolling: true,
      interval: 500,
    },
    port: 5173,
  },
  plugins: [
    crx({ manifest }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
})
