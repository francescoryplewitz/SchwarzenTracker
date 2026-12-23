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
      transition-show="scale"
      transition-hide="scale"
    >
      <!-- Closes on the panel: selecting may remove the tapped action from `actions` -->
      <div
        v-close-popup
        class="ui-action-menu__panel"
      >
        <button
          v-for="action in actions"
          :key="action.key"
          type="button"
          class="ui-action-menu__item"
          :class="`ui-action-menu__item--${action.tone ?? 'default'}`"
          :data-test="`${testId}-item-${action.key}`"
          @click="$emit('select', action.key)"
        >
          <span>{{ action.label }}</span>
          <q-icon
            :name="action.icon"
            class="ui-action-menu__icon"
          />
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
    // Variant of the trigger (UiIconButton), e.g. 'plain' inside a card that is busy enough
    variant: { type: String, default: 'outline' },
    testId: { type: String, default: 'ui-action-menu' }
  },

  emits: ['select'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
// Solid panel that opens out of the trigger; labels left, icons right, a destructive action set apart below
.q-menu.ui-action-menu {
  min-width: 236px;
  border-radius: var(--ui-radius-large);
  background: transparent;
  box-shadow: none;
}

.ui-action-menu__panel {
  display: flex;
  flex-direction: column;
  padding: var(--ui-space-small);
  border-radius: var(--ui-radius-large);
  background: color-mix(in srgb, var(--ui-white) 9%, var(--ui-bg));
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--ui-text) 14%, transparent),
    var(--ui-glass-shadow);
}

.body--light .ui-action-menu__panel {
  background: var(--ui-white);
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--ui-text) 10%, transparent),
    var(--ui-glass-shadow);
}

.ui-action-menu__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-large);
  min-height: 46px;
  padding: 0 var(--ui-space-large);
  border: 0;
  border-radius: var(--ui-radius);
  background: transparent;
  color: var(--ui-text);
  font: var(--ui-weight-regular) var(--ui-font-text) var(--ui-font-family);
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--ui-lens);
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

.ui-action-menu__item--default + .ui-action-menu__item--negative {
  margin-top: var(--ui-space-small);
  box-shadow: 0 -6px 0 -5.5px var(--ui-divider);
}
</style>
