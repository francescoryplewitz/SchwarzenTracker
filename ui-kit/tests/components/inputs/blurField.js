import { flushPromises } from '@vue/test-utils'

// Moves real focus in and out: Quasar reports blur from focusout after a timer tick
export async function blurField (element) {
  element.focus()
  element.blur()
  await new Promise(resolve => setTimeout(resolve))
  await flushPromises()
}
