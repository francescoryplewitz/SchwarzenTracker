<template>
  <section
    class="ui-list-group"
    :data-test="testId"
  >
    <div
      v-if="caption"
      class="ui-eyebrow ui-list-group__caption"
      :data-test="`${testId}-caption`"
    >
      {{ caption }}
    </div>
    <div class="ui-list-group__rows ui-group">
      <slot />
    </div>
  </section>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiListGroup',

  props: {
    caption: { type: String, default: undefined },
    testId: { type: String, default: 'ui-list-group' }
  }
})
</script>

<style lang="scss">
// Unscoped, because the separators style the slotted rows
.ui-list-group__caption {
  margin: 0 var(--ui-space-small) var(--ui-space-small);
  color: var(--ui-text-muted);
}

.ui-list-group__rows {
  overflow: hidden;
  border-radius: var(--ui-radius-large);
}

// Hairline between rows, inset after the icon (row padding + icon + gap)
.ui-list-group__rows > .ui-list-row + .ui-list-row::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  left: var(--ui-space-large);
  height: 0.5px;
  background: var(--ui-divider);
}

.ui-list-group__rows > .ui-list-row + .ui-list-row--icon::before {
  left: calc(2 * var(--ui-space-large) + 24px);
}
</style>
