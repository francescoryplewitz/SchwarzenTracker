<template>
  <button
    type="button"
    class="ui-choice-chip"
    :class="{ 'ui-choice-chip--selected': selected }"
    :aria-pressed="selected"
    data-test="ui-choice-chip"
    @click="$emit('update:selected', !selected)"
  >
    {{ label }}
  </button>
</template>

<script>
import { defineComponent } from 'vue'

// The one chip of the kit: a capsule, mint fill and edge while selected. An active filter is a selected chip,
// tapping it again removes the filter.
export default defineComponent({
  name: 'UiChoiceChip',

  props: {
    label: { type: String, required: true },
    selected: { type: Boolean, default: false }
  },

  emits: ['update:selected']
})
</script>

<style lang="scss">
.ui-choice-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 36px;
  padding: 0 var(--ui-space-large);
  border: 0;
  border-radius: var(--ui-radius-round);
  background: color-mix(in srgb, var(--ui-text) 6%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-text) 14%, transparent);
  color: var(--ui-text);
  font: var(--ui-weight-regular) var(--ui-font-text) var(--ui-font-family);
  cursor: pointer;
  transition: background 0.18s ease, box-shadow 0.18s ease, color 0.18s ease;

  // Extends the hit area to the 44px touch minimum without growing the chip
  &::after {
    content: '';
    position: absolute;
    inset: -4px 0;
  }
}

.ui-choice-chip--selected {
  background: color-mix(in srgb, var(--ui-accent) 20%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-accent) 55%, transparent);
  color: var(--ui-accent-text);
}
</style>
