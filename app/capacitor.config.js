const config = {
  appId: 'com.schwarzentracker.app',
  appName: 'SchwarzenTracker',
  webDir: 'dist',
  plugins: {
    // The plugin excludes this folder from iCloud and computer backups; Android blocks backups with allowBackup="false"
    CapacitorSQLite: { iosDatabaseLocation: 'Library/CapacitorDatabase' },
    // The web view shrinks to the space above the keyboard, so focused fields and fixed panels stay visible
    Keyboard: { resize: 'native', resizeOnFullScreen: true }
  },
  // Live reload against the Vite dev server on a device or simulator
  ...(process.env.CAP_SERVER_URL != null && { server: { url: process.env.CAP_SERVER_URL, cleartext: true } })
}

// The Capacitor CLI loads this file with require(), which returns this export for an ES module
export { config as 'module.exports' }
