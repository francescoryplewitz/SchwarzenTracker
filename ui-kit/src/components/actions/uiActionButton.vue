<template>
  <q-btn
    unelevated
    no-caps
    :ripple="false"
    class="ui-action-button"
    :class="[`ui-action-button--${tone}`, { 'ui-action-button--block': block, 'ui-action-button--pill': pill, 'ui-action-button--plain': plain }]"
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
    <slot />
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
      validator: value => ['primary', 'secondary', 'warning', 'negative'].includes(value)
    },
    loading: { type: Boolean, default: false },
    disable: { type: Boolean, default: false },
    to: { type: [String, Object], default: undefined },
    block: { type: Boolean, default: false },
    // Compact capsule for the header row or a toast, e.g. "Fertig" next to icon buttons
    pill: { type: Boolean, default: false },
    // Text button without surface and edge for a quiet secondary action, e.g. the footer of a card: muted with
    // tone secondary, accent with primary, red with negative
    plain: { type: Boolean, default: false }
  },

  emits: ['click']
})
</script>

<style lang="scss">
// Capsule with a tinted fill and a colored edge, flat without glow; primary is the one solid button
.q-btn.ui-action-button {
  --ui-button-tone: var(--ui-text);

  min-height: 52px;
  padding: 0 var(--ui-space-large);
  border-radius: var(--ui-radius-round);
  background: color-mix(in srgb, var(--ui-button-tone) 16%, transparent);
  color: var(--ui-button-tone);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-button-tone) 60%, transparent);

  .q-btn__content {
    gap: var(--ui-space-small);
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
}

.q-btn.ui-action-button--primary {
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
  box-shadow: none;
}

.q-btn.ui-action-button--secondary {
  background: color-mix(in srgb, var(--ui-text) 6%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-text) 22%, transparent);
}

.q-btn.ui-action-button--warning {
  --ui-button-tone: var(--ui-warning);
}

.q-btn.ui-action-button--negative {
  --ui-button-tone: var(--ui-negative);
}

.q-btn.ui-action-button.disabled {
  background: transparent;
  color: var(--ui-text-muted);
  box-shadow: inset 0 0 0 1px var(--ui-line);
}

// After the tones: no surface, the tone only colours the text
.q-btn.ui-action-button--plain {
  min-height: var(--ui-touch-min);
  padding: 0;
  background: transparent;
  box-shadow: none;
  color: var(--ui-text-muted);
}

.q-btn.ui-action-button--plain.ui-action-button--primary {
  color: var(--ui-accent-text);
}

.q-btn.ui-action-button--plain.ui-action-button--negative {
  color: var(--ui-negative);
}
</style>
