<template>
  <div
    ref="root"
    class="ui-app-frame"
    :class="{
      'ui-app-frame--bottom': !!$slots.bottom,
      'ui-app-frame--dragging': dragging
    }"
    :style="{ '--ui-app-frame-progress': progress }"
    :data-test="testId"
    @touchstart.passive="startTouch"
    @touchmove="moveTouch"
    @touchend="endTouch"
    @touchcancel="cancelTouch"
    @keydown.esc="setMenu(false)"
  >
    <div
      class="ui-app-frame__stage"
      :inert="menuOpen"
      :data-test="`${testId}-stage`"
    >
      <div
        v-if="$slots.status"
        class="ui-app-frame__status"
        :data-test="`${testId}-status`"
      >
        <slot name="status" />
      </div>

      <div
        class="ui-app-frame__page"
        :data-test="`${testId}-page`"
      >
        <slot />
      </div>

      <div
        v-if="$slots.bottom"
        class="ui-app-frame__bottom"
        :data-test="`${testId}-bottom`"
      >
        <slot name="bottom" />
      </div>
    </div>

    <!-- Blurs the whole page below the menu: a tap closes, and screen readers find a close button -->
    <button
      v-if="menuVisible"
      type="button"
      class="ui-app-frame__close"
      :aria-label="menuCloseLabel"
      :data-test="`${testId}-close`"
      @click="setMenu(false)"
    />

    <div
      v-if="$slots.menu"
      v-show="menuVisible"
      ref="menu"
      class="ui-app-frame__menu"
      tabindex="-1"
      :inert="!menuOpen"
      :data-test="`${testId}-menu`"
    >
      <slot name="menu" />
    </div>
  </div>
</template>

<script>
import { defineComponent, nextTick, onBeforeUnmount, provide, reactive, ref, watch } from 'vue'
import { EDGE_ZONE } from '../../composables/useSwipe.js'

// Movement before a touch counts as a swipe or as scrolling
const DECIDE_DISTANCE = 6
// Distance after which a swipe goes back, opens or closes
const SWIPE_DISTANCE = 48
// Way of the menu (width and margin) and duration of the slide, also in the styles below
const MENU_WIDTH = 272
const SLIDE_DURATION = 400

// App shell without a header row: the page brings its own title row (UiAppPage), a fixed bottom slot
// holds UiNavPill and the status slot floats under the title row (e.g. offline).
// The frame owns the top and bottom safe areas, UiAppPage only the left and right ones.
// The menu slot (UiSideMenu) is a rounded panel that floats over the blurred page.
// A swipe from the left edge works like iOS: on a page with a start control (back) it presses that
// control, on a page without one the menu follows the finger.
export default defineComponent({
  name: 'UiAppFrame',

  props: {
    menuOpen: { type: Boolean, default: false },
    // Required with the menu slot
    menuCloseLabel: { type: String, default: undefined },
    testId: { type: String, default: 'ui-app-frame' }
  },

  emits: ['update:menuOpen'],

  setup (props, { emit, slots }) {
    const root = ref(null)
    const menu = ref(null)
    const frame = reactive({ pageStart: 0, navStart: null })
    provide('uiAppFrame', frame)

    // 0: the menu is outside the screen, 1: it is open
    const progress = ref(0)
    const dragging = ref(false)
    const menuVisible = ref(false)
    let hideTimer = null

    const showMenu = () => {
      clearTimeout(hideTimer)
      menuVisible.value = true
    }

    const settle = () => {
      dragging.value = false
      progress.value = props.menuOpen ? 1 : 0
      clearTimeout(hideTimer)
      if (!props.menuOpen) {
        hideTimer = setTimeout(() => { menuVisible.value = false }, SLIDE_DURATION)
      }
    }

    // The parent may keep the state, then the menu slides back
    const setMenu = async (open) => {
      emit('update:menuOpen', open)
      await nextTick()
      settle()
    }

    watch(() => props.menuOpen, async (open) => {
      if (open) {
        showMenu()
      }
      settle()
      await nextTick()
      if (open) {
        menu.value.focus({ preventScroll: true })
      }
    })

    onBeforeUnmount(() => clearTimeout(hideTimer))

    const pressStart = () => root.value.querySelector('.ui-app-page__start button')?.click()

    let start = null
    const startTouch = (event) => {
      // A second finger does not restart a running swipe
      if (event.touches.length > 1) {return}
      // The end of the last swipe is missing when its touched element was removed
      if (dragging.value) {
        settle()
      }
      const touch = event.touches[0]
      const atEdge = touch.clientX <= EDGE_ZONE && (frame.pageStart > 0 || slots.menu)
      start = props.menuOpen || atEdge ? { x: touch.clientX, y: touch.clientY, sideways: false } : null
    }

    const isSwipe = (dx, dy) => Math.abs(dx) > Math.abs(dy) && (props.menuOpen ? dx < 0 : dx > 0)

    // Back is pressed during the movement, the menu follows the finger until it lifts
    const follow = (dx) => {
      if (frame.pageStart > 0 && !props.menuOpen && !dragging.value) {
        if (dx >= SWIPE_DISTANCE) {
          start = null
          pressStart()
        }
        return
      }
      showMenu()
      dragging.value = true
      progress.value = Math.min(1, Math.max(0, (props.menuOpen ? 1 : 0) + dx / MENU_WIDTH))
    }

    const moveTouch = (event) => {
      if (!start) {return}
      const dx = event.touches[0].clientX - start.x
      const dy = event.touches[0].clientY - start.y
      const swipes = isSwipe(dx, dy)
      if (!start.sideways && Math.max(Math.abs(dx), Math.abs(dy)) >= DECIDE_DISTANCE) {
        if (!swipes) {
          start = null
          return
        }
        start.sideways = true
      }
      // iOS decides with the first movement whether the page scrolls, so it is stopped before the swipe is certain
      if (swipes || start.sideways) {
        event.preventDefault()
      }
      if (start.sideways) {
        follow(dx)
      }
    }

    const endTouch = (event) => {
      if (dragging.value) {
        const dx = event.changedTouches[0].clientX - start.x
        setMenu(props.menuOpen ? dx > -SWIPE_DISTANCE : dx >= SWIPE_DISTANCE)
      }
      start = null
    }

    // A touch the system takes over is no deliberate swipe
    const cancelTouch = () => {
      start = null
      if (dragging.value) {
        settle()
      }
    }

    return {
      root, menu, frame, progress, dragging, menuVisible,
      setMenu, startTouch, moveTouch, endTouch, cancelTouch
    }
  }
})
</script>

<style lang="scss">
.ui-app-frame {
  // Distance of floating page content (UiAppPage slot floating) from the bottom edge
  --ui-app-frame-bottom-inset: calc(env(safe-area-inset-bottom) + var(--ui-space-small));

  min-height: 100%;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

// Floats centered under the title row and lets touches through
.ui-app-frame__status {
  position: fixed;
  top: calc(env(safe-area-inset-top) + var(--ui-space-small) + var(--ui-touch-min) + var(--ui-space-small));
  right: 0;
  left: 0;
  z-index: 2001;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.ui-app-frame__page {
  padding-top: calc(env(safe-area-inset-top) + var(--ui-space-small));
  padding-bottom: env(safe-area-inset-bottom);
}

// Floating page content sits above the pill (64px) instead of behind it
.ui-app-frame--bottom {
  --ui-app-frame-bottom-inset: calc(env(safe-area-inset-bottom) + var(--ui-space-small) + 64px + var(--ui-space-small));
}

// Room for the floating pill (64px) and its offset, so the last entry stays reachable
.ui-app-frame--bottom .ui-app-frame__page {
  padding-bottom: calc(env(safe-area-inset-bottom) + 64px + var(--ui-space-large));
}

.ui-app-frame__bottom {
  position: fixed;
  right: calc(env(safe-area-inset-right) + var(--ui-space-large));
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-space-small));
  left: calc(env(safe-area-inset-left) + var(--ui-space-large));
  z-index: 2000;
  max-width: 440px;
  margin: 0 auto;
}

// Blurs and darkens everything in the page, also nav pill, status and toast, the further the menu is open
.ui-app-frame__close {
  position: fixed;
  inset: 0;
  z-index: 2200;
  padding: 0;
  border: 0;
  background: var(--ui-scrim);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  opacity: var(--ui-app-frame-progress);
  touch-action: none;
  transition: opacity 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

// Solid raised surface like the action menu; floats with a margin to the screen edges
.ui-app-frame__menu {
  position: fixed;
  top: calc(env(safe-area-inset-top) + var(--ui-space-small));
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-space-small));
  left: calc(env(safe-area-inset-left) + var(--ui-space-small));
  z-index: 2300;
  box-sizing: border-box;
  width: 264px;
  padding: var(--ui-space-large);
  overflow-y: auto;
  overscroll-behavior: contain;
  background: color-mix(in srgb, var(--ui-white) 9%, var(--ui-bg));
  border-radius: var(--ui-radius-large);
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--ui-text) 14%, transparent),
    var(--ui-glass-shadow);
  transform: translateX(calc((var(--ui-app-frame-progress) - 1) * (272px + env(safe-area-inset-left))));
  transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);

  &:focus {
    outline: none;
  }
}

.body--light .ui-app-frame__menu {
  background: var(--ui-white);
}

// Follows the finger without delay
.ui-app-frame--dragging .ui-app-frame__close,
.ui-app-frame--dragging .ui-app-frame__menu {
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .ui-app-frame__menu {
    opacity: var(--ui-app-frame-progress);
    transform: none;
    transition: opacity 0.4s ease;
  }
}
</style>
