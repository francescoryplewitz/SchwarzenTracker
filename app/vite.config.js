import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'

const appPackage = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

const readApiUrl = (command) => {
  const apiUrl = process.env.APP_API_URL ?? (command === 'serve' ? 'http://localhost:5001' : undefined)
  if (!URL.canParse(apiUrl) || !['http:', 'https:'].includes(new URL(apiUrl).protocol)) {
    throw new Error('Set APP_API_URL to the absolute HTTP(S) backend URL for the app.')
  }
  return apiUrl
}

export default defineConfig(({ command }) => ({
  base: './',
  plugins: [
    vue({ template: { transformAssetUrls } }),
    quasar({ sassVariables: false })
  ],
  // The kit is linked from ../ui-kit and would otherwise load its own copies of these packages
  resolve: { dedupe: ['vue', 'quasar', 'vue-router'] },
  define: {
    __APP_API_URL__: JSON.stringify(readApiUrl(command)),
    __APP_VERSION__: JSON.stringify(appPackage.version)
  },
  server: {
    host: '127.0.0.1',
    port: Number(process.env.PORT ?? 10000),
    strictPort: true,
    fs: { allow: ['.', '../ui-kit'] }
  },
  build: { outDir: 'dist', emptyOutDir: true }
}))
