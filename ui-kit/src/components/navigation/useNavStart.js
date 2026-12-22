import { inject, onBeforeUnmount, onMounted, ref } from 'vue'

// Template ref of a start cell: inside UiAppFrame, UiAppPage teleports its start slot (back) into it
export function useNavStart () {
  const frame = inject('uiAppFrame', null)
  const startCell = ref(null)
  if (frame) {
    onMounted(() => { frame.navStart = startCell.value })
    onBeforeUnmount(() => {
      // The next page may have registered its own cell already
      if (frame.navStart === startCell.value) {
        frame.navStart = null
      }
    })
  }
  return startCell
}
