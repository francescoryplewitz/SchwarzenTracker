<template>
  <ui-icon-button
    :label="label"
    :icon="icons.action.more"
    :variant="variant"
    :data-test="`${testId}-trigger`"
  >
    <q-menu
      class="ui-action-menu"
      anchor="bottom right"
      self="top right"
      :offset="[0, 8]"
    >
      <div class="ui-action-menu__panel ui-glass--liquid">
        <button
          v-for="action in actions"
          :key="action.key"
          v-close-popup
          type="button"
          class="ui-action-menu__item"
          :class="`ui-action-menu__item--${action.tone ?? 'default'}`"
          :data-test="`${testId}-item-${action.key}`"
          @click="$emit('select', action.key)"
        >
          <q-icon
            :name="action.icon"
            class="ui-action-menu__icon"
          />
          <span>{{ action.label }}</span>
        </button>
      </div>
    </q-menu>
  </ui-icon-button>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'
import UiIconButton from './uiIconButton.vue'

export default defineComponent({
  name: 'UiActionMenu',

  components: { UiIconButton },

  props: {
    label: { type: String, required: true },
    actions: { type: Array, required: true },
    variant: { type: String, default: 'plain' },
    testId: { type: String, default: 'ui-action-menu' }
  },

  emits: ['select'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
.q-menu.ui-action-menu {
  min-width: 196px;
  border-radius: var(--ui-radius-menu);
  background: transparent;
  box-shadow: none;
}

.ui-action-menu__panel {
  display: flex;
  flex-direction: column;
  padding: 6px;
  border-radius: var(--ui-radius-menu);
}

.ui-action-menu__item {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  min-height: var(--ui-touch-min);
  padding: 0 var(--ui-space-3);
  border: 0;
  border-radius: var(--ui-radius-button);
  background: transparent;
  color: var(--ui-text);
  font: var(--ui-weight-regular) var(--ui-font-15) var(--ui-font-family);
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--ui-line);
    outline: none;
  }
}

.ui-action-menu__icon {
  font-size: 20px;
  color: var(--ui-text-muted);
}

.ui-action-menu__item--negative,
.ui-action-menu__item--negative .ui-action-menu__icon {
  color: var(--ui-negative);
}
</style>
