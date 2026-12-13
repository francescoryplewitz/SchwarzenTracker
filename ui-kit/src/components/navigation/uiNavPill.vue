<template>
  <nav
    class="ui-nav-pill ui-glass--liquid"
    :data-test="testId"
  >
    <component
      :is="item.to ? 'router-link' : 'button'"
      v-for="item in items"
      :key="item.value"
      :to="item.to"
      :type="item.to ? undefined : 'button'"
      class="ui-nav-pill__item"
      :class="{ 'ui-nav-pill__item--active': item.value === modelValue }"
      :aria-current="item.value === modelValue ? 'page' : undefined"
      :data-test="`${testId}-${item.value}`"
      @click="$emit('update:modelValue', item.value)"
    >
      <q-icon
        class="ui-nav-pill__icon"
        :name="item.icon"
      />
      <span class="ui-nav-pill__label">{{ item.label }}</span>
    </component>
  </nav>
</template>

<script>
import { defineComponent } from 'vue'

// Position-agnostic: the app frame places the pill (fixed bottom, safe area) in Etappe 2
export default defineComponent({
  name: 'UiNavPill',

  props: {
    modelValue: { type: [String, Number], default: null },
    items: { type: Array, required: true },
    testId: { type: String, default: 'ui-nav-pill' }
  },

  emits: ['update:modelValue']
})
</script>

<style lang="scss">
.ui-nav-pill {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 64px;
  padding: 6px;
  border-radius: var(--ui-radius-pill);
  font-family: var(--ui-font-family);
}

.ui-nav-pill__item {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  min-width: 0;
  height: 52px;
  padding: 0;
  border: 0;
  border-radius: var(--ui-radius-pill);
  background: transparent;
  color: var(--ui-text-muted);
  font: inherit;
  font-size: var(--ui-font-11);
  font-weight: var(--ui-weight-regular);
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: -2px;
  }
}

.ui-nav-pill__icon {
  font-size: 22px;
  line-height: 24px;
}

.ui-nav-pill__label {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-nav-pill__item--active {
  background: var(--ui-accent-soft);
  color: var(--ui-accent-text);
  font-weight: var(--ui-weight-medium);
}
</style>
