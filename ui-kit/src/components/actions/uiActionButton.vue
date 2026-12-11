<template>
  <q-btn
    unelevated
    no-caps
    :ripple="false"
    class="ui-action-button"
    :class="[`ui-action-button--${tone}`, { 'ui-action-button--block': block, 'ui-action-button--pill': pill }]"
    :icon="icon"
    :icon-right="iconRight"
    :label="label"
    :loading="loading"
    :disable="disable"
    :to="to"
    data-test="ui-action-button"
    @click="$emit('click', $event)"
  >
    <template #loading>
      <q-spinner class="ui-action-button__spinner" />
      <span>{{ label }}</span>
    </template>
  </q-btn>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiActionButton',

  props: {
    label: { type: String, required: true },
    icon: { type: String, default: undefined },
    iconRight: { type: String, default: undefined },
    tone: {
      type: String,
      default: 'primary',
      validator: value => ['primary', 'secondary', 'negative', 'link'].includes(value)
    },
    loading: { type: Boolean, default: false },
    disable: { type: Boolean, default: false },
    to: { type: [String, Object], default: undefined },
    block: { type: Boolean, default: false },
    // Compact pill for the header row, e.g. "Fertig" next to glass icon buttons
    pill: { type: Boolean, default: false }
  },

  emits: ['click']
})
</script>

<style lang="scss">
.q-btn.ui-action-button {
  min-height: 48px;
  padding: 0 var(--ui-space-5);
  border-radius: var(--ui-radius-button);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-15);
  font-weight: var(--ui-weight-medium);
  letter-spacing: 0.01em;

  .q-btn__content {
    gap: var(--ui-space-2);
    flex-wrap: nowrap;
  }

  .q-icon {
    margin: 0;
    font-size: 20px;
  }
}

.ui-action-button__spinner {
  font-size: 18px;
}

.q-btn.ui-action-button--block {
  width: 100%;
}

.q-btn.ui-action-button--pill {
  min-height: var(--ui-touch-min);
  padding: 0 var(--ui-space-4);
  border-radius: var(--ui-radius-pill);
}

.q-btn.ui-action-button--primary {
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
}

.q-btn.ui-action-button--secondary {
  background: transparent;
  color: var(--ui-text);
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
}

.q-btn.ui-action-button--negative {
  background: var(--ui-negative-soft);
  color: var(--ui-negative);
}

.q-btn.ui-action-button--link {
  min-height: var(--ui-touch-min);
  background: transparent;
  color: var(--ui-accent-text);
  font-weight: var(--ui-weight-regular);
}

.q-btn.ui-action-button.disabled {
  background: transparent;
  color: var(--ui-text-muted);
  box-shadow: inset 0 0 0 1px var(--ui-line);
}
</style>
