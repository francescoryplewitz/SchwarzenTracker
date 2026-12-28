<template>
  <component
    :is="trigger.component"
    v-bind="trigger.props"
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
          :class="[`ui-action-menu__item--${action.tone ?? 'default'}`, { 'ui-action-menu__item--selected': action.key === selected }]"
          :aria-current="action.key === selected ? 'true' : undefined"
          :data-test="`${testId}-item-${action.key}`"
          @click="$emit('select', action.key)"
        >
          <span>{{ action.label }}</span>
          <q-icon
            v-if="action.key === selected || action.icon"
            :name="action.key === selected ? icons.form.check : action.icon"
            class="ui-action-menu__icon"
          />
        </button>
      </div>
    </q-menu>
  </component>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'
import UiActionButton from './uiActionButton.vue'
import UiIconButton from './uiIconButton.vue'

export default defineComponent({
  name: 'UiActionMenu',

  components: { UiActionButton, UiIconButton },

  props: {
    label: { type: String, required: true },
    actions: { type: Array, required: true },
    // Variant of the trigger (UiIconButton), e.g. 'plain' inside a card that is busy enough
    variant: { type: String, default: 'outline' },
    // Text capsule instead of the icon button, e.g. the current choice "3 Monate"
    triggerLabel: { type: String, default: undefined },
    // Key of the current choice, it carries a check instead of its icon
    selected: { type: String, default: undefined },
    testId: { type: String, default: 'ui-action-menu' }
  },

  emits: ['select'],

  setup (props) {
    const trigger = computed(() => (props.triggerLabel === undefined
      ? { component: UiIconButton, props: { label: props.label, icon: icons.action.more, variant: props.variant } }
      : {
          component: UiActionButton,
          props: {
            label: props.triggerLabel,
            iconRight: icons.form.dropdown,
            tone: 'secondary',
            pill: true,
            // On one line the capsule keeps its width in the collapsed title bar
            noWrap: true,
            'aria-label': `${props.label}: ${props.triggerLabel}`
          }
        }))

    return { icons, trigger }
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

.ui-action-menu__item--selected {
  font-weight: var(--ui-weight-medium);

  .ui-action-menu__icon {
    color: var(--ui-accent);
  }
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
