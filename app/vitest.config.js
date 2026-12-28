import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'

const capacitorFake = name => fileURLToPath(new URL(`./tests/mocks/capacitor/${name}.js`, import.meta.url))

export default defineConfig({
  plugins: [
    vue({ template: { transformAssetUrls } }),
    quasar({ sassVariables: false })
  ],
  define: {
    __APP_API_URL__: JSON.stringify('http://localhost:5001'),
    __APP_VERSION__: JSON.stringify('0.0.0-test')
  },
  resolve: {
    dedupe: ['vue', 'quasar', 'vue-router'],
    // Native Capacitor plugins are replaced by in-memory fakes at the plugin boundary
    alias: {
      '@capacitor/core': capacitorFake('core'),
      '@capacitor-community/sqlite': capacitorFake('sqlite'),
      '@capacitor/network': capacitorFake('network'),
      '@capacitor/app': capacitorFake('app'),
      '@capacitor/local-notifications': capacitorFake('localNotifications'),
      '@capacitor/haptics': capacitorFake('haptics'),
      '@capawesome/capacitor-apple-sign-in': capacitorFake('appleSignIn'),
      '@capawesome/capacitor-google-sign-in': capacitorFake('googleSignIn'),
      '@aparajita/capacitor-secure-storage': capacitorFake('secureStorage')
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['tests/setup/vitestSetup.js'],
    include: ['tests/**/*.spec.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{js,vue}'],
      thresholds: {
        statements: 80,
        lines: 80,
        functions: 80,
        branches: 80,
        // The offline core carries every write of the app
        'src/offline/**': {
          statements: 90,
          lines: 90,
          functions: 90,
          branches: 90
        }
      }
    }
  }
})
