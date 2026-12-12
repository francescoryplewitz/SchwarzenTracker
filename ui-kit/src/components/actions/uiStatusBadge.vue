<template>
  <span
    class="ui-status-badge"
    :class="[`ui-status-badge--${tone}`, { 'ui-status-badge--dot': dot && !icon }]"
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
    // accent: mint pill for a gain, e.g. "+2,5 kg" on a record
    tone: {
      type: String,
      default: 'neutral',
      validator: value => ['positive', 'warning', 'negative', 'info', 'accent', 'neutral'].includes(value)
    },
    // Compact badges like "Eigene" go without the dot
    dot: { type: Boolean, default: true },
    // Icon before the label, replaces the dot
    icon: { type: String, default: undefined }
  }
})
</script>

<style lang="scss">
.ui-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 10px;
  border-radius: var(--ui-radius-pill);
  font-size: var(--ui-font-12);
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

.ui-status-badge--neutral {
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
  color: var(--ui-text-muted);
}
</style>
