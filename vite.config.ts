/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'
import { execSync } from 'node:child_process'

// "2026-12-17 · a1b2c3d": shown in the footer so you can see which version a device runs.
function appVersion(): string {
  let sha = process.env.GITHUB_SHA?.slice(0, 7) ?? ''
  if (!sha) {
    try {
      sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    } catch {
      sha = 'local'
    }
  }
  return `${new Date().toISOString().slice(0, 10)} · ${sha}`
}

export default defineConfig({
  // relative paths, so the build works at any sub-path (GitHub Pages serves it under /CAD-practice/)
  base: './',
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [
    react(),
    VitePWA({
      // ask before switching to a new version, so an update never interrupts a mock exam
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'CADPrep',
        short_name: 'CADPrep',
        description: 'Practice for the ServiceNow Certified Application Developer exam.',
        theme_color: '#1f3a5f',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      // precache every built asset, so the whole app works offline
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,json,webmanifest}'] },
    }),
  ],
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
})
