import { computed, nextTick, ref } from 'vue'

// Movement before the gesture decides between closing the panel and scrolling its content
const DECIDE_DISTANCE = 10
const CLOSE_DISTANCE = 80

// Distance in the closing direction and across it
const measures = {
  down: (dx, dy) => ({ along: dy, across: Math.abs(dx) }),
  left: (dx, dy) => ({ along: -dx, across: Math.abs(dy) })
}

const transforms = {
  down: offset => `translateY(${offset}px)`,
  left: offset => `translateX(${-offset}px)`
}

// Internal swipe-to-close gesture of UiSheet (down) and UiSideMenu (left).
// close may resolve after a veto; isOpen then decides whether the panel springs back.
export const useSwipeToClose = ({ direction, close, isOpen, canStart = () => true }) => {
  let dragStart = null
  // null while undecided, then true (the panel follows the finger) or false (the content scrolls)
  const dragging = ref(null)
  const offset = ref(0)

  const dragStyle = computed(() => (offset.value === 0 ? undefined : { transform: transforms[direction](offset.value) }))

  const startDrag = (event) => {
    const touch = event.touches[0]
    dragStart = canStart() ? { x: touch.clientX, y: touch.clientY } : null
    dragging.value = null
  }

  const decide = (along, across) => {
    if (Math.max(Math.abs(along), across) >= DECIDE_DISTANCE) {
      dragging.value = along > across
    }
  }

  const moveDrag = (event) => {
    if (dragStart === null || dragging.value === false) {
      return
    }
    const touch = event.touches[0]
    const { along, across } = measures[direction](touch.clientX - dragStart.x, touch.clientY - dragStart.y)
    if (dragging.value === null) {
      decide(along, across)
    }
    if (dragging.value) {
      // The panel takes the gesture, so the page behind does not scroll
      event.preventDefault()
      offset.value = Math.max(0, along)
    }
  }

  // Far enough closes the panel, otherwise (or after a veto) it springs back
  const endDrag = async () => {
    const swiped = dragging.value === true && offset.value >= CLOSE_DISTANCE
    dragStart = null
    dragging.value = null
    if (swiped) {
      await close()
      await nextTick()
    }
    if (isOpen()) {
      offset.value = 0
    }
  }

  // A touch the system takes over is no deliberate swipe
  const cancelDrag = () => {
    dragStart = null
    dragging.value = null
    offset.value = 0
  }

  return { dragging, offset, dragStyle, startDrag, moveDrag, endDrag, cancelDrag }
}
