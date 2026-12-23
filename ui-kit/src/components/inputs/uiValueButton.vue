<template>
  <span
    v-if="$props.static"
    class="ui-value-button ui-value-button--static ui-num"
    :class="{ 'ui-value-button--prefilled': prefilled, 'ui-value-button--large': size === 'large', 'ui-value-button--plain': plain, 'ui-value-button--compact': compact }"
    :role="label && 'img'"
    :aria-label="label && `${label} ${value} ${unit}`"
    :data-test="testId"
  >
    {{ value }}<small>{{ unit }}</small>
  </span>
  <button
    v-else
    type="button"
    class="ui-value-button ui-num"
    :class="{ 'ui-value-button--prefilled': prefilled, 'ui-value-button--large': size === 'large', 'ui-value-button--plain': plain, 'ui-value-button--compact': compact }"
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
    // Accessible name before value and unit, e.g. "Gewicht". Required unless static, where it names the value for screen readers
    label: { type: String, default: undefined },
    // Suggested value (e.g. from the last workout): outlined and muted instead of filled
    prefilled: { type: Boolean, default: false },
    // Display only with the same look (no button, no focus, no click), e.g. the sample of a legend
    // Reserved word in template expressions, so the template reads it through $props
    static: { type: Boolean, default: false },
    // 'large' shows the number in the title size in a taller capsule, e.g. the one set of a guided step
    size: { type: String, default: 'default' },
    // No capsule: the value stands on the page, a thin line below it marks it as tappable
    plain: { type: Boolean, default: false },
    // No minimum width and no inner padding, for several values in one narrow line
    compact: { type: Boolean, default: false },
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

.ui-value-button--large {
  height: 72px;
  padding: 0 var(--ui-space-large);
  font-size: var(--ui-font-title);
  line-height: 72px;
}

.ui-value-button--plain {
  border-radius: 0;
  background: transparent;
  box-shadow: inset 0 -1px 0 var(--ui-line-strong);
}

.ui-value-button--large.ui-value-button--plain {
  min-width: 104px;
  height: 52px;
  line-height: 52px;
}

.ui-value-button.ui-value-button--compact {
  min-width: 0;
  padding: 0;
}

.ui-value-button--static {
  cursor: default;

  // Not tappable, so no line
  &.ui-value-button--plain {
    box-shadow: none;
  }
}

.ui-value-button:focus-visible {
  outline: 2px solid var(--ui-accent);
  outline-offset: 2px;
}
</style>
