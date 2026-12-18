<template>
  <span
    class="ui-status-badge"
    :class="[`ui-status-badge--${tone}`, { 'ui-status-badge--dot': !icon }]"
    data-test="ui-status-badge"
  >
    <q-icon
      v-if="icon"
      class="ui-status-badge__icon"
      :name="icon"
      data-test="ui-status-badge-icon"
    />{{ label }}
  </span>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiStatusBadge',

  props: {
    label: { type: String, required: true },
    // positive also marks gains and records ("+2,5 kg"); accent (mint) only highlights
    tone: {
      type: String,
      default: 'info',
      validator: value => ['positive', 'warning', 'negative', 'info', 'accent'].includes(value)
    },
    // Icon before the label, replaces the dot
    icon: { type: String, default: undefined }
  }
})
</script>

<style lang="scss">
.ui-status-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);
  height: 26px;
  padding: 0 var(--ui-space-small);
  border-radius: var(--ui-radius-round);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  white-space: nowrap;
}

.ui-status-badge--dot::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.ui-status-badge__icon {
  font-size: 14px;
}

@each $tone in positive, warning, negative, info {
  .ui-status-badge--#{$tone} {
    background: var(--ui-#{$tone}-soft);
    color: var(--ui-#{$tone});
  }
}

.ui-status-badge--accent {
  background: var(--ui-accent-soft);
  color: var(--ui-accent-text);
}
</style>
