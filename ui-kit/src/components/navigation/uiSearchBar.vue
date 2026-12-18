<template>
  <div
    class="ui-search-bar ui-glass"
    :class="{ 'ui-search-bar--plain': !filterLabel }"
    :data-test="testId"
  >
    <q-icon
      class="ui-search-bar__icon"
      :name="icons.form.search"
    />
    <input
      class="ui-search-bar__input"
      type="search"
      enterkeyhint="search"
      :value="modelValue"
      :placeholder="placeholder"
      :aria-label="placeholder"
      :data-test="`${testId}-input`"
      @input="$emit('update:modelValue', $event.target.value)"
    >
    <span
      v-if="filterLabel"
      class="ui-search-bar__divider"
    />
    <!-- Set filters turn the button mint, so they stay visible -->
    <ui-icon-button
      v-if="filterLabel"
      class="ui-search-bar__filter"
      :variant="filterCount > 0 ? 'tint' : 'outline'"
      :label="filterLabel"
      :icon="icons.form.filter"
      :count="filterCount"
      :data-test="`${testId}-filter`"
      @click="$emit('filter')"
    />
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'
import UiIconButton from '../actions/uiIconButton.vue'

export default defineComponent({
  name: 'UiSearchBar',

  components: { UiIconButton },

  props: {
    modelValue: { type: String, default: '' },
    placeholder: { type: String, required: true },
    // Without it the bar has no filter button
    filterLabel: { type: String, default: undefined },
    filterCount: { type: Number, default: 0 },
    testId: { type: String, default: 'ui-search-bar' }
  },

  emits: ['update:modelValue', 'filter'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
// Capsule like the Sanierung app; the filter button sits inside behind a divider
.ui-search-bar {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  height: 52px;
  padding: 0 4px 0 var(--ui-space-large);
  border-radius: var(--ui-radius-round);
  color: var(--ui-text-muted);
  font-family: var(--ui-font-family);
}

// Without the filter button the input keeps the same inset on both sides
.ui-search-bar--plain {
  padding-right: var(--ui-space-large);
}

.ui-search-bar__icon {
  flex: none;
  font-size: 20px;
}

.ui-search-bar__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ui-text);
  font: inherit;
  font-size: var(--ui-font-text);
  appearance: none;

  &::placeholder {
    color: var(--ui-text-muted);
    opacity: 1;
  }

  &::-webkit-search-cancel-button {
    display: none;
  }
}

.ui-search-bar:focus-within {
  box-shadow: inset 0 0 0 1px var(--ui-accent), var(--ui-glass-shadow);
}

.ui-search-bar__divider {
  flex: none;
  width: 1px;
  height: 24px;
  background: var(--ui-divider);
}

.q-btn.ui-search-bar__filter .q-icon {
  font-size: 20px;
}
</style>
