<template>
  <q-btn
    round
    unelevated
    class="ui-icon-button"
    :class="[`ui-icon-button--${tone ? 'tint' : variant}`, tone && `ui-icon-button--tone-${tone}`, { 'ui-icon-button--active': active }]"
    :icon="icon"
    :aria-label="label"
    data-test="ui-icon-button"
    @click="$emit('click', $event)"
  >
    <q-badge
      v-if="count"
      floating
      rounded
      class="ui-icon-button__count ui-num"
      data-test="ui-icon-button-count"
    >
      {{ count }}
    </q-badge>
    <q-tooltip>{{ label }}</q-tooltip>
    <slot />
  </q-btn>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiIconButton',

  props: {
    label: { type: String, required: true },
    icon: { type: String, required: true },
    // outline: thin rim, the default for every header and inline action; tint: mint, the one highlighted action;
    // solid: the main action as an icon; plain: no frame, only on a bar that is a surface itself (UiTimerBar)
    variant: {
      type: String,
      default: 'outline',
      validator: value => ['tint', 'outline', 'solid', 'plain'].includes(value)
    },
    count: { type: Number, default: 0 },
    active: { type: Boolean, default: false },
    // Status color in the tint form, e.g. the tappable execution feedback
    tone: {
      type: String,
      default: undefined,
      validator: value => ['positive', 'warning', 'negative'].includes(value)
    }
  },

  emits: ['click']
})
</script>

<style lang="scss">
.q-btn.ui-icon-button {
  --ui-button-tone: var(--ui-accent);

  width: var(--ui-touch-min);
  height: var(--ui-touch-min);
  min-width: var(--ui-touch-min);
  min-height: var(--ui-touch-min);
  padding: 0;
  color: var(--ui-text);

  .q-icon {
    font-size: 22px;
  }
}

.q-btn.ui-icon-button--outline {
  background: color-mix(in srgb, var(--ui-text) 4%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-text) 20%, transparent);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}

.q-btn.ui-icon-button--tint {
  background: color-mix(in srgb, var(--ui-button-tone) 22%, transparent);
  color: var(--ui-button-tone);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-button-tone) 45%, transparent);
}

.q-btn.ui-icon-button--solid {
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
}

.q-btn.ui-icon-button--plain {
  background: transparent;
}

@each $tone in positive, warning, negative {
  .q-btn.ui-icon-button--tone-#{$tone} {
    --ui-button-tone: var(--ui-#{$tone});
  }
}

// Toggled on state, e.g. a set favorite star
.q-btn.ui-icon-button--active {
  color: var(--ui-accent);
}

// Sits on the edge of the circle, never on the icon; the ring cuts it free from the button
.ui-icon-button__count.q-badge {
  top: -4px;
  right: -4px;
  min-width: 20px;
  height: 20px;
  justify-content: center;
  padding: 0 var(--ui-space-small);
  border-radius: var(--ui-radius-round);
  background: var(--ui-primary-bg);
  box-shadow: 0 0 0 2px var(--ui-bg);
  color: var(--ui-primary-on);
  font-size: var(--ui-font-label);
  font-weight: var(--ui-weight-medium);
}
</style>
