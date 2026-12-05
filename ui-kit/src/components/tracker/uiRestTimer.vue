<template>
  <div
    class="ui-rest-timer ui-glass--liquid"
    data-test="ui-rest-timer"
  >
    <div class="ui-rest-timer__top">
      <button
        type="button"
        class="ui-rest-timer__ring"
        :aria-label="running ? pauseLabel : resumeLabel"
        data-test="ui-rest-timer-toggle"
        @click="$emit(running ? 'pause' : 'resume')"
      >
        <svg
          viewBox="0 0 56 56"
          class="ui-rest-timer__svg"
          aria-hidden="true"
        >
          <circle
            cx="28"
            cy="28"
            :r="RADIUS"
            class="ui-rest-timer__track"
          />
          <circle
            cx="28"
            cy="28"
            :r="RADIUS"
            class="ui-rest-timer__progress"
            transform="rotate(-90 28 28)"
            :stroke-dasharray="circumference"
            :stroke-dashoffset="dashOffset"
            data-test="ui-rest-timer-progress"
          />
        </svg>
        <q-icon
          :name="running ? icons.action.pause : icons.action.play"
          class="ui-rest-timer__ring-icon"
        />
      </button>
      <div class="ui-rest-timer__time">
        <div class="ui-eyebrow">
          {{ label }}
        </div>
        <div
          class="ui-rest-timer__value ui-num"
          data-test="ui-rest-timer-value"
        >
          {{ remainingText }}
        </div>
      </div>
      <div
        class="ui-rest-timer__total ui-num"
        data-test="ui-rest-timer-total"
      >
        {{ totalLabel }} {{ formatDuration(totalSeconds) }}
      </div>
    </div>
    <div class="ui-rest-timer__actions">
      <ui-action-button
        :label="minusLabel"
        tone="secondary"
        data-test="ui-rest-timer-minus"
        @click="$emit('adjust', -ADJUST_STEP)"
      />
      <ui-action-button
        :label="plusLabel"
        tone="secondary"
        data-test="ui-rest-timer-plus"
        @click="$emit('adjust', ADJUST_STEP)"
      />
      <ui-action-button
        :label="skipLabel"
        :icon-right="icons.action.skip"
        data-test="ui-rest-timer-skip"
        @click="$emit('skip')"
      />
    </div>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useUiFormat } from '../../composables/useUiFormat.js'
import { icons } from '../../constants/icons.js'
import UiActionButton from '../actions/uiActionButton.vue'
import { padDuration, ringCircumference, ringDashOffset } from './chartMath.js'

const RADIUS = 26
const ADJUST_STEP = 15

export default defineComponent({
  name: 'UiRestTimer',

  components: { UiActionButton },

  props: {
    remainingSeconds: { type: Number, required: true },
    totalSeconds: { type: Number, required: true },
    running: { type: Boolean, required: true },
    label: { type: String, required: true },
    totalLabel: { type: String, required: true },
    minusLabel: { type: String, required: true },
    plusLabel: { type: String, required: true },
    skipLabel: { type: String, required: true },
    pauseLabel: { type: String, required: true },
    resumeLabel: { type: String, required: true }
  },

  emits: ['pause', 'resume', 'adjust', 'skip'],

  setup (props) {
    const { formatDuration } = useUiFormat()
    const remainingText = computed(() => padDuration(formatDuration(props.remainingSeconds)))
    const dashOffset = computed(() => ringDashOffset(props.remainingSeconds, props.totalSeconds, RADIUS))

    return {
      icons,
      RADIUS,
      ADJUST_STEP,
      circumference: ringCircumference(RADIUS),
      dashOffset,
      remainingText,
      formatDuration
    }
  }
})
</script>

<style lang="scss">
.ui-rest-timer {
  padding: var(--ui-space-3);
  border-radius: var(--ui-radius-menu);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.ui-rest-timer__top {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
}

.ui-rest-timer__ring {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: 56px;
  height: 56px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ui-accent);
  cursor: pointer;
}

.ui-rest-timer__svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.ui-rest-timer__track,
.ui-rest-timer__progress {
  fill: none;
  stroke-width: 4;
}

.ui-rest-timer__track {
  stroke: color-mix(in srgb, var(--ui-text-muted) 20%, transparent);
}

.ui-rest-timer__progress {
  stroke: var(--ui-accent);
  stroke-linecap: round;
  transition: stroke-dashoffset 0.3s linear;
}

.ui-rest-timer__ring-icon {
  font-size: 22px;
}

.ui-rest-timer__time {
  flex: 1;
  min-width: 0;
}

.ui-rest-timer__value {
  font-size: var(--ui-font-28);
  font-weight: var(--ui-weight-light);
  line-height: 1.15;
  letter-spacing: -0.01em;
}

.ui-rest-timer__total {
  align-self: flex-end;
  margin-bottom: 6px;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
  font-weight: var(--ui-weight-regular);
}

.ui-rest-timer__actions {
  display: grid;
  grid-template-columns: 1fr 1fr 1.6fr;
  gap: var(--ui-space-2);
  margin-top: 10px;

  .q-btn.ui-action-button {
    min-height: var(--ui-touch-min);
    padding: 0 var(--ui-space-2);
    font-size: var(--ui-font-14);
  }
}
</style>
