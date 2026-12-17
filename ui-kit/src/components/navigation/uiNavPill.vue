<template>
  <nav
    class="ui-nav-pill ui-glass"
    :data-test="testId"
  >
    <!-- Inside UiAppFrame a page's start control (back) is teleported here; empty, it takes no room -->
    <div
      ref="startCell"
      class="ui-nav-pill__start"
      :data-test="`${testId}-start`"
    />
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
import { defineComponent, inject, onBeforeUnmount, onMounted, ref } from 'vue'

// Glass capsule with icon and label per section. Inside UiAppFrame it offers its start cell
// to UiAppPage, so a page's back button sits at the left end of the capsule
export default defineComponent({
  name: 'UiNavPill',

  props: {
    modelValue: { type: [String, Number], default: null },
    items: { type: Array, required: true },
    testId: { type: String, default: 'ui-nav-pill' }
  },

  emits: ['update:modelValue'],

  setup () {
    const frame = inject('uiAppFrame', null)
    const startCell = ref(null)
    if (frame) {
      onMounted(() => { frame.navStart = startCell.value })
      onBeforeUnmount(() => { frame.navStart = null })
    }
    return { startCell }
  }
})
</script>

<style lang="scss">
.ui-nav-pill {
  display: flex;
  align-items: center;
  height: 64px;
  padding: 0 5px;
  border-radius: var(--ui-radius-round);
  font-family: var(--ui-font-family);
}

// Back button without its own glass, divided from the sections by a hairline
.ui-nav-pill__start {
  display: flex;
  flex: none;
  align-items: center;

  &:not(:has(*)) {
    display: none;
  }

  &::after {
    content: '';
    width: 1px;
    height: 26px;
    margin: 0 var(--ui-space-small);
    background: color-mix(in srgb, var(--ui-text) 16%, transparent);
  }

  .q-btn.ui-icon-button {
    width: 48px;
    height: 54px;
    background: transparent;
    box-shadow: none;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;

    .q-icon {
      font-size: 26px;
    }
  }
}

.ui-nav-pill__item {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  height: 54px;
  padding: 0;
  border: 0;
  border-radius: var(--ui-radius-round);
  background: transparent;
  color: var(--ui-text);
  opacity: 0.72;
  font: inherit;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, opacity 0.2s ease;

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
  font-size: var(--ui-font-label);
  font-weight: var(--ui-weight-medium);
  line-height: 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-nav-pill__item--active {
  background: var(--ui-lens);
  color: var(--ui-accent-text);
  opacity: 1;
}
</style>
