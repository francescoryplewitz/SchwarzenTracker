<template>
  <div
    class="ui-set-legend"
    data-test="ui-set-legend"
  >
    <span
      v-for="item in items"
      :key="item.key"
      class="ui-set-legend__item"
      :data-test="`ui-set-legend-${item.key}`"
    >
      <span
        class="ui-set-legend__sample ui-num"
        :class="`ui-set-legend__sample--${item.key}`"
        aria-hidden="true"
      >{{ sample }}</span>{{ item.label }}
    </span>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'

export default defineComponent({
  name: 'UiSetLegend',

  props: {
    // Example value in both styles of the UiSetRow value buttons, e.g. "80"
    sample: { type: String, required: true },
    // e.g. "vorbelegt" and "eingetragen"
    prefilledLabel: { type: String, required: true },
    enteredLabel: { type: String, required: true }
  },

  setup (props) {
    const items = computed(() => [
      { key: 'prefilled', label: props.prefilledLabel },
      { key: 'entered', label: props.enteredLabel }
    ])

    return { items }
  }
})
</script>

<style lang="scss">
.ui-set-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-3);
  color: var(--ui-text-muted);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-12);
}

.ui-set-legend__item {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-2);
}

// Same looks as .ui-set-row__value, small
.ui-set-legend__sample {
  height: 22px;
  padding: 0 6px;
  border-radius: var(--ui-radius-button);
  color: var(--ui-text);
  font-weight: var(--ui-weight-medium);
  line-height: 22px;
}

.ui-set-legend__sample--entered {
  background: color-mix(in srgb, var(--ui-text-muted) 14%, transparent);
}

.ui-set-legend__sample--prefilled {
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
  color: var(--ui-text-muted);
  font-style: italic;
  font-weight: var(--ui-weight-regular);
}
</style>
