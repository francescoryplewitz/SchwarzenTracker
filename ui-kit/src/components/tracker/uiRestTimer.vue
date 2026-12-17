<template>
  <button
    v-if="!expanded"
    type="button"
    class="ui-rest-timer ui-rest-timer--pill ui-glass"
    data-test="ui-rest-timer"
    @click="$emit('update:expanded', true)"
  >
    <svg
      viewBox="0 0 26 26"
      class="ui-rest-timer__mini-ring"
      aria-hidden="true"
    >
      <circle
        cx="13"
        cy="13"
        :r="PILL_RADIUS"
        class="ui-rest-timer__track"
      />
      <circle
        cx="13"
        cy="13"
        :r="PILL_RADIUS"
        class="ui-rest-timer__progress"
        transform="rotate(-90 13 13)"
        :stroke-dasharray="ringCircumference(PILL_RADIUS)"
        :stroke-dashoffset="dashOffset(PILL_RADIUS)"
        data-test="ui-rest-timer-progress"
      />
    </svg>
    <span class="ui-rest-timer__label">{{ label }}</span>
    <span
      class="ui-num"
      data-test="ui-rest-timer-value"
    >{{ remainingText }}</span>
    <q-icon
      :name="icons.navigation.chevronUp"
      class="ui-rest-timer__chevron"
    />
  </button>
  <div
    v-else
    class="ui-rest-timer ui-rest-timer--panel ui-glass"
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
            :r="PANEL_RADIUS"
            class="ui-rest-timer__track"
          />
          <circle
            cx="28"
            cy="28"
            :r="PANEL_RADIUS"
            class="ui-rest-timer__progress"
            transform="rotate(-90 28 28)"
            :stroke-dasharray="ringCircumference(PANEL_RADIUS)"
            :stroke-dashoffset="dashOffset(PANEL_RADIUS)"
            data-test="ui-rest-timer-progress"
          />
        </svg>
        <q-icon :name="running ? icons.action.pause : icons.action.play" />
      </button>
      <div class="ui-rest-timer__time">
        <span
          class="ui-num"
          data-test="ui-rest-timer-value"
        >{{ remainingText }}</span>
        <span
          class="ui-rest-timer__total ui-num"
          data-test="ui-rest-timer-total"
        >{{ totalLabel }} {{ formatDuration(totalSeconds) }}</span>
      </div>
      <ui-icon-button
        :icon="icons.form.dropdown"
        :label="collapseLabel"
        data-test="ui-rest-timer-collapse"
        @click="$emit('update:expanded', false)"
      />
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
import UiIconButton from '../actions/uiIconButton.vue'
import { padDuration, ringCircumference, ringDashOffset } from './ringMath.js'

const PILL_RADIUS = 11
const PANEL_RADIUS = 25
const ADJUST_STEP = 15

export default defineComponent({
  name: 'UiRestTimer',

  components: { UiActionButton, UiIconButton },

  props: {
    remainingSeconds: { type: Number, required: true },
    totalSeconds: { type: Number, required: true },
    running: { type: Boolean, required: true },
    // Collapsed: a floating capsule, tapping it expands the panel with ring and controls (v-model:expanded)
    expanded: { type: Boolean, required: true },
    // In the capsule, e.g. "Pause"
    label: { type: String, required: true },
    totalLabel: { type: String, required: true },
    minusLabel: { type: String, required: true },
    plusLabel: { type: String, required: true },
    skipLabel: { type: String, required: true },
    pauseLabel: { type: String, required: true },
    resumeLabel: { type: String, required: true },
    collapseLabel: { type: String, required: true }
  },

  emits: ['update:expanded', 'pause', 'resume', 'adjust', 'skip'],

  setup (props) {
    const { formatDuration } = useUiFormat()
    const remainingText = computed(() => padDuration(formatDuration(props.remainingSeconds)))
    const dashOffset = radius => ringDashOffset(props.remainingSeconds, props.totalSeconds, radius)

    return {
      icons, PILL_RADIUS, PANEL_RADIUS, ADJUST_STEP, ringCircumference, dashOffset, remainingText, formatDuration
    }
  }
})
</script>

<style lang="scss">
// The only rest display: a floating glass capsule like the nav, expanding into a glass panel
.ui-rest-timer {
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.ui-rest-timer--pill {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);
  height: var(--ui-touch-min);
  padding: 0 var(--ui-space-large) 0 var(--ui-space-small);
  border: 0;
  border-radius: var(--ui-radius-round);
  cursor: pointer;
}

.ui-rest-timer__mini-ring {
  width: 26px;
  height: 26px;
}

.ui-rest-timer__label,
.ui-rest-timer__chevron,
.ui-rest-timer__total {
  color: var(--ui-text-muted);
}

.ui-rest-timer__chevron {
  font-size: 18px;
}

.ui-rest-timer--panel {
  width: 100%;
  padding: var(--ui-space-large);
  border-radius: var(--ui-radius-large);
}

.ui-rest-timer__top {
  display: flex;
  align-items: center;
  gap: var(--ui-space-large);
}

.ui-rest-timer__ring {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 56px;
  height: 56px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ui-accent);
  font-size: 22px;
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

.ui-rest-timer__time {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: var(--ui-space-small);
  min-width: 0;
  font-size: var(--ui-font-title);
  line-height: 1.15;
}

.ui-rest-timer__total {
  font-size: var(--ui-font-text);
}

.ui-rest-timer__actions {
  display: grid;
  grid-template-columns: 1fr 1fr 1.6fr;
  gap: var(--ui-space-small);
  margin-top: var(--ui-space-large);

  .q-btn.ui-action-button {
    white-space: nowrap;
  }
}
</style>
