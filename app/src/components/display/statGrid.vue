<template>
  <div
    class="stat-grid"
    data-test="stat-grid"
  >
    <slot />
  </div>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'StatGrid'
})
</script>

<style lang="scss">
// Two columns of StatTile; a wide tile spans both
.stat-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--ui-space-small);
}
</style>
