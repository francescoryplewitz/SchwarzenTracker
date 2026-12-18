<template>
  <div
    class="ui-duration-display"
    :class="{ 'ui-duration-display--paused': paused }"
    :data-test="testId"
  >
    <span
      class="ui-duration-display__time ui-num"
      role="timer"
      :data-test="`${testId}-time`"
    >{{ duration }}</span>
    <ui-icon-button
      variant="tint"
      :icon="paused ? icons.action.play : icons.action.pause"
      :label="paused ? resumeLabel : pauseLabel"
      :data-test="`${testId}-toggle`"
      @click="$emit('toggle')"
    />
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'
import UiIconButton from '../actions/uiIconButton.vue'

export default defineComponent({
  name: 'UiDurationDisplay',

  components: { UiIconButton },

  props: {
    // Formatted by the app, e.g. "0:24:37"
    duration: { type: String, required: true },
    // Warning tone for the time, the button resumes
    paused: { type: Boolean, default: false },
    pauseLabel: { type: String, required: true },
    resumeLabel: { type: String, required: true },
    testId: { type: String, default: 'ui-duration-display' }
  },

  emits: ['toggle'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
.ui-duration-display {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.ui-duration-display__time {
  font-size: var(--ui-font-title);
  font-weight: var(--ui-weight-regular);
  line-height: 1.15;
}

.ui-duration-display--paused .ui-duration-display__time {
  color: var(--ui-warning);
}
</style>
