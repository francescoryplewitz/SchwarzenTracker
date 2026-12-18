<template>
  <div
    class="ui-tab-pill ui-glass"
    role="tablist"
    :style="{ '--ui-tab-pill-count': items.length }"
    :data-test="testId"
  >
    <!-- The tabs share the width evenly, so the thumb slides by whole tab widths -->
    <span
      v-if="activeIndex !== -1"
      class="ui-tab-pill__thumb"
      :style="{ '--ui-tab-pill-index': activeIndex }"
      aria-hidden="true"
      :data-test="`${testId}-thumb`"
    />
    <button
      v-for="item in items"
      :key="item.value"
      type="button"
      role="tab"
      class="ui-tab-pill__tab"
      :class="{ 'ui-tab-pill__tab--active': item.value === modelValue }"
      :aria-selected="item.value === modelValue ? 'true' : 'false'"
      :data-test="`${testId}-${item.value}`"
      @click="$emit('update:modelValue', item.value)"
    >
      <span class="ui-tab-pill__label">{{ item.label }}</span>
      <span
        v-if="item.count !== undefined"
        class="ui-tab-pill__count ui-num"
        :data-test="`${testId}-${item.value}-count`"
      >{{ item.count }}</span>
    </button>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'

export default defineComponent({
  name: 'UiTabPill',

  props: {
    modelValue: { type: [String, Number], default: null },
    // { value, label, count? }: one shape for all tabs, the count is optional
    items: { type: Array, required: true },
    testId: { type: String, default: 'ui-tab-pill' }
  },

  emits: ['update:modelValue'],

  setup (props) {
    const activeIndex = computed(() => props.items.findIndex(item => item.value === props.modelValue))

    return { activeIndex }
  }
})
</script>

<style lang="scss">
.ui-tab-pill {
  --ui-tab-pill-gap: 0px;

  position: relative;
  display: flex;
  gap: var(--ui-tab-pill-gap);
  height: var(--ui-touch-min);
  padding: 4px;
  border-radius: var(--ui-radius-round);
  font-family: var(--ui-font-family);
}

.ui-tab-pill__thumb {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc((100% - 8px - (var(--ui-tab-pill-count) - 1) * var(--ui-tab-pill-gap)) / var(--ui-tab-pill-count));
  border-radius: var(--ui-radius-round);
  background: var(--ui-bg);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--ui-navy-900) 14%, transparent), 0 0 0 1px var(--ui-line);
  transform: translateX(calc(var(--ui-tab-pill-index) * (100% + var(--ui-tab-pill-gap))));
  transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.ui-tab-pill__tab {
  position: relative;
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-small);
  min-width: 0;
  padding: 0 var(--ui-space-small);
  border: 0;
  border-radius: var(--ui-radius-round);
  background: transparent;
  color: var(--ui-text-muted);
  font: inherit;
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-regular);
  cursor: pointer;
  transition: color 0.2s ease;

  // Extends the hit area over the pill padding to the 44px touch minimum
  &::after {
    content: '';
    position: absolute;
    inset: -4px 0;
  }

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: -2px;
  }
}

.ui-tab-pill__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-tab-pill__count {
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
}

.ui-tab-pill__tab--active {
  color: var(--ui-text);
  font-weight: var(--ui-weight-medium);

  .ui-tab-pill__count {
    color: var(--ui-accent-text);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-tab-pill__thumb {
    transition: none;
  }
}
</style>
