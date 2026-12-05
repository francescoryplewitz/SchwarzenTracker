<template>
  <button
    type="button"
    class="ui-choice-chip"
    :class="{ 'ui-choice-chip--selected': selected }"
    :aria-pressed="selected"
    data-test="ui-choice-chip"
    @click="$emit('update:selected', !selected)"
  >
    <q-icon
      v-if="selected"
      :name="icons.form.check"
      class="ui-choice-chip__check"
    />
    {{ label }}
  </button>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'

export default defineComponent({
  name: 'UiChoiceChip',

  props: {
    label: { type: String, required: true },
    selected: { type: Boolean, default: false }
  },

  emits: ['update:selected'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
.ui-choice-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 var(--ui-space-3);
  border: 0;
  border-radius: var(--ui-radius-pill);
  background: transparent;
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
  color: var(--ui-text);
  font: var(--ui-weight-regular) var(--ui-font-13) var(--ui-font-family);
  cursor: pointer;

  // Extends the hit area to the 44px touch minimum without growing the chip
  &::after {
    content: '';
    position: absolute;
    inset: -6px 0;
  }
}

.ui-choice-chip--selected {
  background: var(--ui-accent-soft);
  box-shadow: inset 0 0 0 1px var(--ui-accent);
  color: var(--ui-accent-text);
}

.ui-choice-chip__check {
  font-size: 16px;
}
</style>
