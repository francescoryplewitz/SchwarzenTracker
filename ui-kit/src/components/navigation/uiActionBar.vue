<template>
  <div
    class="ui-action-bar ui-glass"
    :class="{ 'ui-action-bar--wide': $slots.default }"
    :data-test="testId"
  >
    <!-- Inside UiAppFrame the page's start control (back) is teleported here -->
    <div
      ref="startCell"
      class="ui-action-bar__side"
      :data-test="`${testId}-start`"
    />
    <template v-if="$slots.default">
      <span class="ui-action-bar__rule" />
      <div class="ui-action-bar__main">
        <slot />
      </div>
    </template>
    <template v-if="$slots.action">
      <span class="ui-action-bar__rule" />
      <div class="ui-action-bar__side">
        <slot name="action" />
      </div>
    </template>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { useNavStart } from './useNavStart.js'

// Bottom bar of a detail page without UiNavPill, placed in the `floating` slot of UiAppPage: back on the left, the main
// action in the middle, one icon action on the right. Without a main action it is only as wide as its buttons
export default defineComponent({
  name: 'UiActionBar',

  props: {
    testId: { type: String, default: 'ui-action-bar' }
  },

  setup () {
    return { startCell: useNavStart() }
  }
})
</script>

<style lang="scss">
.ui-action-bar {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  box-sizing: border-box;
  min-height: 60px;
  // Back stays at the left edge like in the wide bar
  margin-right: auto;
  padding: var(--ui-space-small);
  border-radius: var(--ui-radius-round);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.ui-action-bar--wide {
  width: 100%;
}

.ui-action-bar__side {
  display: flex;
  flex: none;
}

.ui-action-bar__main {
  display: flex;
  flex: 1;
  justify-content: center;
  min-width: 0;
}

.ui-action-bar__rule {
  flex: none;
  width: 1px;
  height: 28px;
  background: var(--ui-line-strong);
}
</style>
