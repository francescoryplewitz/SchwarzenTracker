<template>
  <div
    class="ui-timer-bar ui-glass"
    :class="{
      'ui-timer-bar--panel': open,
      'ui-timer-bar--rest': hasRest,
      'ui-timer-bar--actions': $slots.start || $slots.action,
      'ui-timer-bar--paused': paused
    }"
    data-test="ui-timer-bar"
  >
    <template v-if="open">
      <div class="ui-timer-bar__top">
        <button
          type="button"
          class="ui-timer-bar__ring"
          :aria-label="restRunning ? restPauseLabel : restResumeLabel"
          data-test="ui-timer-bar-rest-toggle"
          @click="$emit(restRunning ? 'rest-pause' : 'rest-resume')"
        >
          <svg
            viewBox="0 0 56 56"
            class="ui-timer-bar__svg"
            aria-hidden="true"
          >
            <circle
              cx="28"
              cy="28"
              :r="PANEL_RADIUS"
              class="ui-timer-bar__track"
            />
            <circle
              cx="28"
              cy="28"
              :r="PANEL_RADIUS"
              class="ui-timer-bar__progress"
              transform="rotate(-90 28 28)"
              :stroke-dasharray="ringCircumference(PANEL_RADIUS)"
              :stroke-dashoffset="dashOffset(PANEL_RADIUS)"
              data-test="ui-timer-bar-progress"
            />
          </svg>
          <q-icon :name="restRunning ? icons.action.pause : icons.action.play" />
        </button>
        <div class="ui-timer-bar__time">
          <span
            class="ui-num"
            data-test="ui-timer-bar-value"
          >{{ remainingText }}</span>
          <span
            class="ui-timer-bar__muted ui-num"
            data-test="ui-timer-bar-total"
          >{{ totalLabel }} {{ formatDuration(restTotalSeconds) }}</span>
        </div>
        <ui-icon-button
          :icon="icons.form.dropdown"
          :label="collapseLabel"
          data-test="ui-timer-bar-collapse"
          @click="$emit('update:expanded', false)"
        />
      </div>
      <p
        v-if="nextLabel"
        class="ui-timer-bar__next ui-timer-bar__muted"
        data-test="ui-timer-bar-next"
      >
        {{ nextLabel }}
      </p>
      <div class="ui-timer-bar__actions">
        <ui-action-button
          :label="minusLabel"
          tone="secondary"
          data-test="ui-timer-bar-minus"
          @click="$emit('adjust', -ADJUST_STEP)"
        />
        <ui-action-button
          :label="plusLabel"
          tone="secondary"
          data-test="ui-timer-bar-plus"
          @click="$emit('adjust', ADJUST_STEP)"
        />
        <ui-action-button
          :label="skipLabel"
          :icon-right="icons.action.skip"
          data-test="ui-timer-bar-skip"
          @click="$emit('skip')"
        />
      </div>
      <div class="ui-timer-bar__foot">
        <span class="ui-timer-bar__muted">
          {{ durationLabel }}
          <span
            class="ui-timer-bar__duration ui-num"
            role="timer"
            data-test="ui-timer-bar-duration"
          >{{ duration }}</span>
        </span>
        <ui-icon-button
          variant="tint"
          :icon="paused ? icons.action.play : icons.action.pause"
          :label="paused ? resumeLabel : pauseLabel"
          data-test="ui-timer-bar-toggle"
          @click="$emit('toggle')"
        />
      </div>
    </template>
    <template v-else>
      <template v-if="$slots.start">
        <div class="ui-timer-bar__side">
          <slot name="start" />
        </div>
        <span class="ui-timer-bar__rule" />
      </template>
      <div class="ui-timer-bar__timer">
        <ui-icon-button
          variant="tint"
          :icon="paused ? icons.action.play : icons.action.pause"
          :label="paused ? resumeLabel : pauseLabel"
          data-test="ui-timer-bar-toggle"
          @click="$emit('toggle')"
        />
        <span
          class="ui-timer-bar__duration ui-num"
          role="timer"
          data-test="ui-timer-bar-duration"
        >{{ duration }}</span>
        <template v-if="hasRest">
          <span class="ui-timer-bar__divider" />
          <button
            type="button"
            class="ui-timer-bar__rest"
            data-test="ui-timer-bar-rest"
            @click="$emit('update:expanded', true)"
          >
            <svg
              viewBox="0 0 26 26"
              class="ui-timer-bar__mini-ring"
              aria-hidden="true"
            >
              <circle
                cx="13"
                cy="13"
                :r="CAPSULE_RADIUS"
                class="ui-timer-bar__track"
              />
              <circle
                cx="13"
                cy="13"
                :r="CAPSULE_RADIUS"
                class="ui-timer-bar__progress"
                transform="rotate(-90 13 13)"
                :stroke-dasharray="ringCircumference(CAPSULE_RADIUS)"
                :stroke-dashoffset="dashOffset(CAPSULE_RADIUS)"
                data-test="ui-timer-bar-progress"
              />
            </svg>
            <span class="ui-timer-bar__rest-label ui-timer-bar__muted">{{ restLabel }}</span>
            <span
              class="ui-timer-bar__value ui-num"
              data-test="ui-timer-bar-value"
            >{{ remainingText }}</span>
            <q-icon
              :name="icons.navigation.chevronUp"
              class="ui-timer-bar__chevron ui-timer-bar__muted"
            />
          </button>
        </template>
      </div>
      <template v-if="$slots.action">
        <span class="ui-timer-bar__rule" />
        <div class="ui-timer-bar__side">
          <slot name="action" />
        </div>
      </template>
    </template>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useUiFormat } from '../../composables/useUiFormat.js'
import { icons } from '../../constants/icons.js'
import UiActionButton from '../actions/uiActionButton.vue'
import UiIconButton from '../actions/uiIconButton.vue'
import { padDuration, ringCircumference, ringDashOffset } from './ringMath.js'

const CAPSULE_RADIUS = 11
const PANEL_RADIUS = 25
const ADJUST_STEP = 15

export default defineComponent({
  name: 'UiTimerBar',

  components: { UiActionButton, UiIconButton },

  props: {
    // Overall duration, formatted by the app, e.g. "0:24:37"
    duration: { type: String, required: true },
    // Warning tone for the duration, its button resumes
    paused: { type: Boolean, default: false },
    // null: no rest, only the compact capsule with the duration
    restRemainingSeconds: { type: Number, default: null },
    restTotalSeconds: { type: Number, default: 0 },
    restRunning: { type: Boolean, default: false },
    // With a rest: capsule (false) or panel with the controls (true), v-model:expanded
    expanded: { type: Boolean, required: true },
    pauseLabel: { type: String, required: true },
    resumeLabel: { type: String, required: true },
    // In front of the duration in the panel
    durationLabel: { type: String, required: true },
    // In the capsule, e.g. "Pause"
    restLabel: { type: String, required: true },
    totalLabel: { type: String, required: true },
    minusLabel: { type: String, required: true },
    plusLabel: { type: String, required: true },
    skipLabel: { type: String, required: true },
    restPauseLabel: { type: String, required: true },
    restResumeLabel: { type: String, required: true },
    collapseLabel: { type: String, required: true },
    // Optional line in the panel: what follows the rest
    nextLabel: { type: String, default: '' }
  },

  emits: ['update:expanded', 'toggle', 'rest-pause', 'rest-resume', 'adjust', 'skip'],

  setup (props) {
    const { formatDuration } = useUiFormat()
    const hasRest = computed(() => props.restRemainingSeconds !== null)
    const open = computed(() => hasRest.value && props.expanded)
    const remainingText = computed(() => padDuration(formatDuration(props.restRemainingSeconds)))
    const dashOffset = radius => ringDashOffset(props.restRemainingSeconds, props.restTotalSeconds, radius)

    return {
      icons,
      CAPSULE_RADIUS,
      PANEL_RADIUS,
      ADJUST_STEP,
      ringCircumference,
      dashOffset,
      hasRest,
      open,
      remainingText,
      formatDuration
    }
  }
})
</script>

<style lang="scss">
// The one floating timer display: a glass capsule with the overall duration that widens for a rest
// and expands into a glass panel with the rest controls
.ui-timer-bar {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);
  box-sizing: border-box;
  min-height: 60px;
  padding: var(--ui-space-small) var(--ui-space-large) var(--ui-space-small) var(--ui-space-small);
  border-radius: var(--ui-radius-round);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.ui-timer-bar--rest {
  display: flex;
  width: 100%;
  padding: var(--ui-space-small);
}

// Pause button, duration and rest; in the plain capsule its children lie directly in the capsule
.ui-timer-bar__timer {
  display: contents;
}

// With the slot `start` or `action` the capsule is one bar over the full width in groups set apart by hairlines:
// start, the timer centred in the free width, action. The rest shrinks to ring and time in the text size
.ui-timer-bar--actions {
  display: flex;
  width: 100%;
  padding: var(--ui-space-small);

  .ui-timer-bar__timer {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: var(--ui-space-small);
    min-width: 0;
  }

  .ui-timer-bar__divider,
  .ui-timer-bar__rest-label,
  .ui-timer-bar__chevron {
    display: none;
  }

  .ui-timer-bar__rest {
    flex: none;
    padding: 0;
  }

  .ui-timer-bar__value {
    font-size: var(--ui-font-text);
    font-weight: var(--ui-weight-medium);
  }
}

.ui-timer-bar--actions.ui-timer-bar--rest:not(.ui-timer-bar--paused) .ui-timer-bar__duration {
  color: var(--ui-text-muted);
}

.ui-timer-bar__side {
  display: flex;
  flex: none;
  gap: var(--ui-space-small);
}

.ui-timer-bar__rule {
  flex: none;
  width: 1px;
  height: 28px;
  background: var(--ui-line-strong);
}

.ui-timer-bar--panel {
  display: block;
  padding: var(--ui-space-large);
  border-radius: var(--ui-radius-large);
}

.ui-timer-bar__muted {
  color: var(--ui-text-muted);
}

.ui-timer-bar__duration {
  color: var(--ui-text);
}

.ui-timer-bar--paused .ui-timer-bar__duration {
  color: var(--ui-warning);
}

.ui-timer-bar__divider {
  flex: none;
  width: 1px;
  height: 26px;
  background: var(--ui-divider);
}

.ui-timer-bar__rest {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--ui-space-small);
  min-width: 0;
  height: var(--ui-touch-min);
  padding: 0 var(--ui-space-small) 0 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.ui-timer-bar__mini-ring {
  flex: none;
  width: 26px;
  height: 26px;
}

.ui-timer-bar__rest-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-timer-bar__value,
.ui-timer-bar__time {
  font-size: var(--ui-font-title);
  line-height: 1.15;
}

.ui-timer-bar__chevron {
  font-size: 18px;
}

.ui-timer-bar__top {
  display: flex;
  align-items: center;
  gap: var(--ui-space-large);
}

.ui-timer-bar__ring {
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

.ui-timer-bar__svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.ui-timer-bar__track,
.ui-timer-bar__progress {
  fill: none;
  stroke-width: 4;
}

.ui-timer-bar__track {
  stroke: color-mix(in srgb, var(--ui-text-muted) 20%, transparent);
}

.ui-timer-bar__progress {
  stroke: var(--ui-accent);
  stroke-linecap: round;
  transition: stroke-dashoffset 0.3s linear;
}

.ui-timer-bar__time {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: var(--ui-space-small);
  min-width: 0;

  .ui-timer-bar__muted {
    font-size: var(--ui-font-text);
  }
}

.ui-timer-bar__next {
  margin: var(--ui-space-small) 0 0;
}

.ui-timer-bar__actions {
  display: grid;
  grid-template-columns: 1fr 1fr 1.6fr;
  gap: var(--ui-space-small);
  margin-top: var(--ui-space-large);

  .q-btn.ui-action-button {
    white-space: nowrap;
  }
}

.ui-timer-bar__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-small);
  margin-top: var(--ui-space-large);
  padding-top: var(--ui-space-small);
  border-top: 1px solid var(--ui-divider);
}
</style>
