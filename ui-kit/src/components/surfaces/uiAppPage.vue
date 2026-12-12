<template>
  <main
    class="ui-app-page"
    :data-test="testId"
  >
    <ui-page-header
      :title="title"
      :subtitle="subtitle"
      :test-id="`${testId}-header`"
    >
      <template
        v-if="$slots.start && !frame"
        #start
      >
        <slot name="start" />
      </template>
      <template
        v-if="$slots.actions && !frame"
        #end
      >
        <slot name="actions" />
      </template>
      <template
        v-if="$slots.badges"
        #badges
      >
        <slot name="badges" />
      </template>
    </ui-page-header>
    <template v-if="frame">
      <teleport
        v-if="$slots.start && frame.start"
        :to="frame.start"
      >
        <slot name="start" />
      </teleport>
      <teleport
        v-if="$slots.actions && frame.end"
        :to="frame.end"
      >
        <slot name="actions" />
      </teleport>
    </template>
    <slot />
    <div
      v-if="$slots.floating"
      class="ui-app-page__floating"
      :data-test="`${testId}-floating`"
    >
      <slot name="floating" />
    </div>
  </main>
</template>

<script>
import { defineComponent, inject, onBeforeUnmount } from 'vue'
import UiPageHeader from './uiPageHeader.vue'

export default defineComponent({
  name: 'UiAppPage',

  components: { UiPageHeader },

  props: {
    title: { type: String, required: true },
    subtitle: { type: String, default: undefined },
    testId: { type: String, default: 'ui-app-page' }
  },

  // The floating slot sticks above the bottom edge (frame inset: safe area and nav pill) and keeps
  // its own height in the flow, so it never covers the last entry.
  // Inside UiAppFrame the start and actions slots go into the frame header row,
  // standalone (playground, specs) they stay in the page header bar
  setup (props, { slots }) {
    const frame = inject('uiAppFrame', null)
    if (frame && slots.start) {
      frame.pageStart++
      onBeforeUnmount(() => { frame.pageStart-- })
    }
    return { frame }
  }
})
</script>

<style lang="scss">
.ui-app-page {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3);
  box-sizing: border-box;
  width: 100%;
  padding:
    0
    calc(env(safe-area-inset-right) + var(--ui-space-4))
    var(--ui-space-6)
    calc(env(safe-area-inset-left) + var(--ui-space-4));
}

// Only the slotted content takes touches, the rest of the row lets them through
.ui-app-page__floating {
  position: sticky;
  bottom: var(--ui-app-frame-bottom-inset, var(--ui-space-3));
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--ui-space-2);
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
}
</style>
