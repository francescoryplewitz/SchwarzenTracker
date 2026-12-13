<template>
  <span
    class="ui-filter-chip"
    :data-test="testId"
  >
    <span class="ui-filter-chip__label">{{ label }}</span>
    <button
      type="button"
      class="ui-filter-chip__remove"
      :aria-label="removeLabel"
      :data-test="`${testId}-remove`"
      @click="$emit('remove')"
    >
      <q-icon :name="icons.action.close" />
    </button>
  </span>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'

export default defineComponent({
  name: 'UiFilterChip',

  props: {
    label: { type: String, required: true },
    removeLabel: { type: String, required: true },
    testId: { type: String, default: 'ui-filter-chip' }
  },

  emits: ['remove'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
.ui-filter-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-1);
  height: 32px;
  padding: 0 var(--ui-space-1) 0 var(--ui-space-3);
  border-radius: var(--ui-radius-pill);
  background: var(--ui-accent-soft);
  box-shadow: inset 0 0 0 1px var(--ui-accent);
  color: var(--ui-accent-text);
  font-size: var(--ui-font-13);
}

.ui-filter-chip__remove {
  position: relative;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: inherit;
  font-size: 16px;
  cursor: pointer;

  // Extends the hit area to the 44px touch minimum without growing the chip
  &::after {
    content: '';
    position: absolute;
    inset: -10px;
  }
}
</style>
