<template>
  <div
    class="ui-progress-bar"
    :class="{ 'ui-progress-bar--muted': muted }"
    role="progressbar"
    :aria-label="label"
    aria-valuemin="0"
    :aria-valuemax="max"
    :aria-valuenow="value"
    :data-test="testId"
  >
    <span
      class="ui-progress-bar__fill"
      :style="{ width: `${percent}%` }"
      :data-test="`${testId}-fill`"
    />
  </div>
</template>

<script>
import { defineComponent } from 'vue'

// Flat progress bar, e.g. the done sets of a workout or a share of the largest value
export default defineComponent({
  name: 'UiProgressBar',

  props: {
    value: { type: Number, required: true },
    // 0 shows an empty bar
    max: { type: Number, required: true },
    // Accessible name, e.g. "Sätze"
    label: { type: String, required: true },
    // Slate fill instead of mint, e.g. while a workout is paused
    muted: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-progress-bar' }
  },

  computed: {
    percent () {
      return this.max ? (this.value / this.max) * 100 : 0
    }
  }
})
</script>

<style lang="scss">
.ui-progress-bar {
  height: 6px;
  overflow: hidden;
  border-radius: var(--ui-radius-round);
  background: var(--ui-surface);
}

.ui-progress-bar__fill {
  display: block;
  height: 100%;
  border-radius: var(--ui-radius-round);
  background: var(--ui-accent);
}

.ui-progress-bar--muted .ui-progress-bar__fill {
  background: var(--ui-slate-500);
}
</style>
