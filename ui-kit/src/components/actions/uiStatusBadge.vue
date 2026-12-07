<template>
  <span
    class="ui-status-badge"
    :class="[`ui-status-badge--${tone}`, { 'ui-status-badge--dot': dot }]"
    data-test="ui-status-badge"
  >{{ label }}</span>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiStatusBadge',

  props: {
    label: { type: String, required: true },
    tone: {
      type: String,
      default: 'neutral',
      validator: value => ['positive', 'warning', 'negative', 'info', 'neutral'].includes(value)
    },
    // Compact badges like "Eigene" go without the dot
    dot: { type: Boolean, default: true }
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

@each $tone in positive, warning, negative, info {
  .ui-status-badge--#{$tone} {
    background: var(--ui-#{$tone}-soft);
    color: var(--ui-#{$tone});
  }
}

.ui-status-badge--neutral {
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
  color: var(--ui-text-muted);
}
</style>
