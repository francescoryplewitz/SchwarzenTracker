// Logout flow shared by the side menu and the profile page. The state is shared:
// appRoot renders the confirmation once, the profile page shows a failed logout.
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { errorText } from '../api/errorText.js'
import { hasUnsentEntries } from '../offline/outbox.js'
import { logout } from './currentUser.js'

const confirmOpen = ref(false)
const logoutError = ref(null)

export function useLogout () {
  const router = useRouter()

  const confirmLogout = async () => {
    try {
      await logout()
      await router.push('/login')
    } catch (error) {
      logoutError.value = errorText(error)
      await router.push('/profile')
    }
  }

  // Unsent writes would be lost, so they need a confirmation first
  const startLogout = async () => {
    logoutError.value = null
    if (await hasUnsentEntries()) {
      confirmOpen.value = true
      return
    }
    await confirmLogout()
  }

  return { confirmOpen, logoutError, startLogout, confirmLogout }
}
