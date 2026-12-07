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
</style>
