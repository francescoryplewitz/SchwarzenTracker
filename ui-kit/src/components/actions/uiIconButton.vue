<template>
  <q-btn
    round
    unelevated
    class="ui-icon-button"
    :class="[`ui-icon-button--${variant}`, tone && `ui-icon-button--tone-${tone}`, { 'ui-glass--liquid': variant === 'glass', 'ui-icon-button--active': active }]"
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
    variant: {
      type: String,
      default: 'plain',
      validator: value => ['plain', 'tint', 'outline', 'glass'].includes(value)
    },
    count: { type: Number, default: 0 },
    active: { type: Boolean, default: false },
    // Status color on a soft round background, e.g. the tappable execution feedback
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

.q-btn.ui-icon-button--plain {
  background: transparent;
}

.q-btn.ui-icon-button--tint {
  background: var(--ui-accent-soft);
  color: var(--ui-accent-text);
}

.q-btn.ui-icon-button--outline {
  background: transparent;
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
}

// Toggled on state, e.g. a set favorite star
.q-btn.ui-icon-button--active {
  color: var(--ui-accent);
}

@each $tone in positive, warning, negative {
  .q-btn.ui-icon-button--tone-#{$tone} {
    background: var(--ui-#{$tone}-soft);
    color: var(--ui-#{$tone});
  }
}

.ui-icon-button__count.q-badge {
  min-width: 18px;
  height: 18px;
  justify-content: center;
  padding: 0 var(--ui-space-1);
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
  font-size: var(--ui-font-11);
}
</style>
