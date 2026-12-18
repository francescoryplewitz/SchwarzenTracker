<template>
  <div
    ref="root"
    class="ui-app-frame"
    :class="{ 'ui-app-frame--bottom': !!$slots.bottom }"
    :data-test="testId"
    @touchstart.passive="startSwipe"
    @touchend="endSwipe"
    @touchcancel="swipeStart = null"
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
</template>

<script>
import { defineComponent, provide, reactive, ref } from 'vue'

// Start zone at the left edge and the distance a swipe to the right must cover
const EDGE = 20
const DISTANCE = 80

// App shell without a header row: the page brings its own title row (UiAppPage), a fixed bottom slot
// holds UiNavPill and the status slot floats under the title row (e.g. offline).
// The frame owns the top and bottom safe areas, UiAppPage only the left and right ones.
// A swipe from the left edge works like iOS: on a page with a start control (back) it presses that
// control, on a page without one the frame emits edge-swipe (the app opens its side menu).
export default defineComponent({
  name: 'UiAppFrame',

  props: {
    testId: { type: String, default: 'ui-app-frame' }
  },

  emits: ['edge-swipe'],

  setup (props, { emit }) {
    const root = ref(null)
    const frame = reactive({ pageStart: 0, navStart: null })
    provide('uiAppFrame', frame)

    const swipeStart = ref(null)
    const startSwipe = (event) => {
      const touch = event.touches[0]
      swipeStart.value = touch.clientX <= EDGE ? { x: touch.clientX, y: touch.clientY } : null
    }

    const endSwipe = (event) => {
      if (!swipeStart.value) {return}
      const touch = event.changedTouches[0]
      const dx = touch.clientX - swipeStart.value.x
      const dy = Math.abs(touch.clientY - swipeStart.value.y)
      swipeStart.value = null
      if (dx < DISTANCE || dy > dx / 2) {return}
      if (frame.pageStart) {
        root.value.querySelector('.ui-app-page__start button')?.click()
        return
      }
      emit('edge-swipe')
    }

    return { root, frame, swipeStart, startSwipe, endSwipe }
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
</style>
