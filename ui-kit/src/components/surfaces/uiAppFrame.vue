<template>
  <div
    class="ui-app-frame"
    :class="{
      'ui-app-frame--header': !!($slots.start || $slots.center || $slots.end),
      'ui-app-frame--bottom': !!$slots.bottom
    }"
    :data-test="testId"
  >
    <header
      class="ui-app-frame__header"
      :data-test="`${testId}-header`"
    >
      <div
        ref="startCell"
        class="ui-app-frame__start"
        :data-test="`${testId}-start`"
      >
        <slot
          v-if="!frame.pageStart"
          name="start"
        />
      </div>
      <div
        class="ui-app-frame__center"
        :data-test="`${testId}-center`"
      >
        <slot name="center" />
      </div>
      <div
        ref="endCell"
        class="ui-app-frame__end"
        :data-test="`${testId}-end`"
      >
        <slot name="end" />
      </div>
    </header>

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

// App shell: fixed header row with glass controls, page area and a fixed bottom slot for UiNavPill.
// The frame owns the top and bottom safe areas, UiAppPage only the left and right ones.
// UiAppPage teleports its start and actions slots into this header row; while a page brings
// its own start control (e.g. back), the frame hides its start slot (e.g. menu).
export default defineComponent({
  name: 'UiAppFrame',

  props: {
    testId: { type: String, default: 'ui-app-frame' }
  },

  setup () {
    const startCell = ref(null)
    const endCell = ref(null)
    const frame = reactive({ pageStart: 0, start: startCell, end: endCell })
    provide('uiAppFrame', frame)
    return { frame, startCell, endCell }
  }
})
</script>

<style lang="scss">
.ui-app-frame {
  // Distance of floating page content (UiAppPage slot floating) from the bottom edge
  --ui-app-frame-bottom-inset: calc(env(safe-area-inset-bottom) + var(--ui-space-3));

  min-height: 100%;
  background: var(--ui-bg);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

// The header has no bar: its controls float above the page, the row itself lets touches through
.ui-app-frame__header {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: 2000;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  box-sizing: border-box;
  min-height: calc(env(safe-area-inset-top) + var(--ui-space-3) + var(--ui-touch-min));
  padding:
    calc(env(safe-area-inset-top) + var(--ui-space-3))
    calc(env(safe-area-inset-right) + var(--ui-space-4))
    0
    calc(env(safe-area-inset-left) + var(--ui-space-4));
  pointer-events: none;

  // Only the slotted controls take touches, the empty space of their cells does not
  > * > * {
    pointer-events: auto;
  }
}

.ui-app-frame__start,
.ui-app-frame__end {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  min-width: 0;
}

.ui-app-frame__end {
  justify-content: flex-end;
}

.ui-app-frame__center {
  display: flex;
  justify-content: center;
}

.ui-app-frame__page {
  padding-top: calc(env(safe-area-inset-top) + var(--ui-space-4));
  padding-bottom: env(safe-area-inset-bottom);
}

.ui-app-frame--header .ui-app-frame__page {
  padding-top: calc(env(safe-area-inset-top) + var(--ui-space-3) + var(--ui-touch-min) + var(--ui-space-4));
}

// Floating page content sits above the pill (64px) instead of behind it
.ui-app-frame--bottom {
  --ui-app-frame-bottom-inset: calc(env(safe-area-inset-bottom) + var(--ui-space-3) + 64px + var(--ui-space-3));
}

// Room for the floating pill (64px) and its offset, so the last entry stays reachable
.ui-app-frame--bottom .ui-app-frame__page {
  padding-bottom: calc(env(safe-area-inset-bottom) + 64px + var(--ui-space-7));
}

.ui-app-frame__bottom {
  position: fixed;
  right: calc(env(safe-area-inset-right) + var(--ui-space-4));
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-space-3));
  left: calc(env(safe-area-inset-left) + var(--ui-space-4));
  z-index: 2000;
  max-width: 440px;
  margin: 0 auto;
}
</style>
