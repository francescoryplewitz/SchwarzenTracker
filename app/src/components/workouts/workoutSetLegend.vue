<template>
  <ui-inline-group test-id="workout-set-legend">
    <span
      v-for="item in items"
      :key="item.key"
      class="workout-set-legend__item"
      :data-test="`workout-set-legend-${item.key}`"
    >
      <ui-value-button
        static
        :value="sample"
        :unit="unit"
        :prefilled="item.prefilled"
        aria-hidden="true"
        :test-id="`workout-set-legend-${item.key}-sample`"
      />{{ item.label }}
    </span>
  </ui-inline-group>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { UiInlineGroup, UiValueButton } from '@schwarzentracker/ui-kit'

// Explains the two looks of the set values: prefilled (outlined) and entered (filled), like the kit value buttons
export default defineComponent({
  name: 'WorkoutSetLegend',

  components: { UiInlineGroup, UiValueButton },

  props: {
    sample: { type: String, required: true },
    unit: { type: String, required: true },
    prefilledLabel: { type: String, required: true },
    enteredLabel: { type: String, required: true }
  },

  setup (props) {
    const items = computed(() => [
      { key: 'prefilled', label: props.prefilledLabel, prefilled: true },
      { key: 'entered', label: props.enteredLabel, prefilled: false }
    ])

    return { items }
  }
})
</script>

<style lang="scss">
.workout-set-legend__item {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}
</style>
