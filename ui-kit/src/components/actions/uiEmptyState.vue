<template>
  <div
    class="ui-empty-state"
    data-test="ui-empty-state"
  >
    <div class="ui-empty-state__icon">
      <q-icon :name="icon" />
    </div>
    <h3 class="ui-empty-state__title">
      {{ title }}
    </h3>
    <p
      v-if="description"
      class="ui-empty-state__description"
    >
      {{ description }}
    </p>
    <slot name="action" />
  </div>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiEmptyState',

  props: {
    title: { type: String, required: true },
    description: { type: String, default: undefined },
    icon: { type: String, required: true }
  }
})
</script>

<style lang="scss">
.ui-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--ui-space-7) var(--ui-space-6);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
  box-shadow: inset 0 0 0 1px var(--ui-line);
  text-align: center;
}

.ui-empty-state__icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: var(--ui-radius-card);
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
  color: var(--ui-accent);
  font-size: 30px;
}

.ui-empty-state__title {
  margin: var(--ui-space-4) 0 0;
  font-size: var(--ui-font-20);
  font-weight: var(--ui-weight-light);
  line-height: 1.3;
}

.ui-empty-state__description {
  margin: 6px 0 var(--ui-space-5);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-14);
  line-height: 1.45;
}
</style>
