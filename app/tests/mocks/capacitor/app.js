// In-memory stand-in for @capacitor/app; tests bring the app back to the foreground with fireAppResume
const resumeListeners = new Set()

export const App = {
  async addListener (eventName, listener) {
    resumeListeners.add(listener)
    return { remove: async () => resumeListeners.delete(listener) }
  }
}

export function fireAppResume () {
  resumeListeners.forEach(listener => listener())
}
