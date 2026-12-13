<template>
  <div
    class="ui-duration-display"
    :class="{ 'ui-duration-display--paused': paused }"
    :data-test="testId"
  >
    <div class="ui-duration-display__text">
      <span
        class="ui-duration-display__time ui-num"
        role="timer"
        :data-test="`${testId}-time`"
      >{{ duration }}</span>
      <span
        v-if="subtitle"
        class="ui-duration-display__subtitle"
        :data-test="`${testId}-subtitle`"
      >{{ subtitle }}</span>
    </div>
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
    // e.g. "3 von 13 Sätzen"
    subtitle: { type: String, default: undefined },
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
  gap: 10px;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.ui-duration-display__text {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.ui-duration-display__time {
  font-size: var(--ui-font-28);
  font-weight: var(--ui-weight-light);
  letter-spacing: -0.01em;
  line-height: 1.15;
}

.ui-duration-display__subtitle {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

.ui-duration-display--paused .ui-duration-display__time {
  color: var(--ui-warning);
}
</style>
