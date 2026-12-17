import { reactive } from 'vue'

const DEFAULT_TIMEOUT = 5000

// One toast at a time for the whole app; UiToast (once in the app root) renders it
export const toastState = reactive({ current: null })
let timer = null

const hide = () => {
  clearTimeout(timer)
  toastState.current = null
}

// toast: { message, tone? ('positive' | 'negative', shows the result icon), actionLabel?, onAction?, timeout? }; a new toast replaces the shown one
const show = (toast) => {
  clearTimeout(timer)
  toastState.current = toast
  timer = setTimeout(hide, toast.timeout ?? DEFAULT_TIMEOUT)
}

export const useUiToast = () => ({ show, hide })
