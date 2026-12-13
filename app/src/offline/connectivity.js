import { ref } from 'vue'
import { Network } from '@capacitor/network'
import { App } from '@capacitor/app'

export const isOnline = ref(true)
const reconnectListeners = []

function applyStatus ({ connected }) {
  const reconnected = connected && !isOnline.value
  isOnline.value = connected
  if (reconnected) {
    reconnectListeners.forEach(listener => listener())
  }
}

// Called once on app start
export async function startConnectivity () {
  applyStatus(await Network.getStatus())
  await Network.addListener('networkStatusChange', applyStatus)
}

export function onReconnect (listener) {
  reconnectListeners.push(listener)
}

export function onResume (listener) {
  App.addListener('resume', listener)
}
