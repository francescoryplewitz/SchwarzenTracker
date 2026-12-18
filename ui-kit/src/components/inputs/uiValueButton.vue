<template>
  <span
    v-if="$props.static"
    class="ui-value-button ui-value-button--static ui-num"
    :class="{ 'ui-value-button--prefilled': prefilled }"
    :data-test="testId"
  >
    {{ value }}<small>{{ unit }}</small>
  </span>
  <button
    v-else
    type="button"
    class="ui-value-button ui-num"
    :class="{ 'ui-value-button--prefilled': prefilled }"
    :aria-label="`${label} ${value} ${unit}`"
    :data-test="testId"
    @click="$emit('click')"
  >
    {{ value }}<small>{{ unit }}</small>
  </button>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiValueButton',

  props: {
    // Formatted by the app, e.g. "82,5" or "–" while empty
    value: { type: String, required: true },
    unit: { type: String, required: true },
    // Accessible name before value and unit, e.g. "Gewicht". Required unless static
    label: { type: String, default: undefined },
    // Suggested value (e.g. from the last workout): outlined and muted instead of filled
    prefilled: { type: Boolean, default: false },
    // Display only with the same look (no button, no focus, no click), e.g. the sample of a legend
    // Reserved word in template expressions, so the template reads it through $props
    static: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-value-button' }
  },

  emits: ['click']
})
</script>

<style lang="scss">
.ui-value-button {
  display: inline-flex;
  align-items: baseline;
  justify-content: center;
  gap: calc(var(--ui-space-small) / 2);
  min-width: 0;
  height: 40px;
  padding: 0 var(--ui-space-small);
  border: 0;
  border-radius: var(--ui-radius-round);
  background: color-mix(in srgb, var(--ui-text-muted) 14%, transparent);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  line-height: 40px;
  white-space: nowrap;
  cursor: pointer;

  small {
    color: var(--ui-text-muted);
    font-size: var(--ui-font-text);
    font-weight: var(--ui-weight-regular);
  }
}

.ui-value-button--prefilled {
  background: transparent;
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
  color: var(--ui-text-muted);
  font-weight: var(--ui-weight-regular);
}

.ui-value-button--static {
  cursor: default;
}

.ui-value-button:focus-visible {
  outline: 2px solid var(--ui-accent);
  outline-offset: 2px;
}
</style>
