<template>
  <div
    class="ui-empty-state ui-group"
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
  padding: var(--ui-space-large) var(--ui-space-large);
  border-radius: var(--ui-radius-large);
  text-align: center;
}

.ui-empty-state__icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: var(--ui-radius);
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
  color: var(--ui-accent);
  font-size: 30px;
}

.ui-empty-state__title {
  margin: var(--ui-space-large) 0 0;
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  line-height: 1.3;
}

.ui-empty-state__description {
  margin: var(--ui-space-small) 0 var(--ui-space-large);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  line-height: 1.45;
}
</style>
