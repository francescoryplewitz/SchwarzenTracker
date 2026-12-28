// In-memory stand-in for @capacitor/app; tests bring the app back to the foreground with fireAppResume
// and go back like the Android system gesture with fireBackButton
const listeners = new Map()

export const App = {
  addListener (eventName, listener) {
    const registered = listeners.get(eventName) ?? new Set()
    listeners.set(eventName, registered.add(listener))
    return Promise.resolve({ remove: async () => registered.delete(listener) })
  }
}

const fire = (eventName, event) => listeners.get(eventName)?.forEach(listener => listener(event))

export const fireAppResume = () => fire('resume')

export const fireBackButton = canGoBack => fire('backButton', { canGoBack })
