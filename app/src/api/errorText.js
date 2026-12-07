import { i18n } from '../i18n/index.js'

// Maps an API error to a fixed text; the server message is never shown.
// Only a sent request without answer is a connection problem, local errors get the generic text.
export function errorText (error) {
  if (error.request != null && error.response == null) {
    return i18n.global.t('errors.NETWORK')
  }
  const key = `errors.${error.response?.data?.code}`
  return i18n.global.te(key) ? i18n.global.t(key) : i18n.global.t('errors.generic')
}
