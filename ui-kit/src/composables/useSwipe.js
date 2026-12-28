// Finger travel that counts as a swipe; it has to be clearly sideways, so scrolling the page is none
const SWIPE_DISTANCE = 60

// A touch that starts this close to the left edge belongs to the edge swipe of UiAppFrame (back or menu)
export const EDGE_ZONE = 32

// Horizontal swipe on a region, e.g. to step through content that also has back and forward buttons:
// bind startSwipe to touchstart and endSwipe to touchend. onLeft runs when the finger moves left, onRight when it
// moves right.
export const useSwipe = ({ onLeft, onRight }) => {
  let start = null

  const startSwipe = (event) => {
    const touch = event.touches[0]
    start = touch.clientX <= EDGE_ZONE ? null : { x: touch.clientX, y: touch.clientY }
  }

  // A touch that began elsewhere, e.g. the one that closes an open menu, is no swipe
  const endSwipe = (event) => {
    if (!start) {
      return
    }
    const touch = event.changedTouches[0]
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    start = null
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) {
      return
    }
    if (dx < 0) {
      onLeft()
      return
    }
    onRight()
  }

  return { startSwipe, endSwipe }
}
