<template>
  <section
    class="ui-inline-group"
    :data-test="testId"
  >
    <div
      v-if="caption"
      class="ui-eyebrow ui-inline-group__caption"
      :data-test="`${testId}-caption`"
    >
      {{ caption }}
    </div>
    <div class="ui-inline-group__items">
      <slot />
    </div>
  </section>
</template>

<script>
import { defineComponent } from 'vue'

// Wrapping row of chips or buttons, e.g. the filter chips of a sheet or the muscle badges of an exercise
export default defineComponent({
  name: 'UiInlineGroup',

  props: {
    caption: { type: String, default: undefined },
    testId: { type: String, default: 'ui-inline-group' }
  }
})
</script>

<style lang="scss">
// Same spacing as the caption of UiListGroup
.ui-inline-group__caption {
  margin: 0 var(--ui-space-small) var(--ui-space-small);
}

.ui-inline-group__items {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-small);
}
</style>
