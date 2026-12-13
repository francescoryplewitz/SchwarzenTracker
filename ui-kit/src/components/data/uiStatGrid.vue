<template>
  <div
    class="ui-stat-grid"
    data-test="ui-stat-grid"
  >
    <slot />
  </div>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiStatGrid'
})
</script>

<style lang="scss">
// Two columns of UiStatTile; a wide tile spans both
.ui-stat-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--ui-space-2);
}
</style>
