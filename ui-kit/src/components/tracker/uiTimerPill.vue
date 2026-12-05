<template>
  <button
    type="button"
    class="ui-timer-pill ui-glass--liquid"
    data-test="ui-timer-pill"
    @click="$emit('click', $event)"
  >
    <svg
      viewBox="0 0 22 22"
      class="ui-timer-pill__ring"
      aria-hidden="true"
    >
      <circle
        cx="11"
        cy="11"
        :r="RADIUS"
        class="ui-timer-pill__track"
      />
      <circle
        cx="11"
        cy="11"
        :r="RADIUS"
        class="ui-timer-pill__progress"
        transform="rotate(-90 11 11)"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dashOffset"
        data-test="ui-timer-pill-progress"
      />
    </svg>
    <span class="ui-timer-pill__label">{{ label }}</span>
    <span
      class="ui-timer-pill__value ui-num"
      data-test="ui-timer-pill-value"
    >{{ remainingText }}</span>
    <q-icon
      :name="icons.navigation.chevronUp"
      class="ui-timer-pill__icon"
    />
  </button>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useUiFormat } from '../../composables/useUiFormat.js'
import { icons } from '../../constants/icons.js'
import { padDuration, ringCircumference, ringDashOffset } from './chartMath.js'

const RADIUS = 9.5

export default defineComponent({
  name: 'UiTimerPill',

  props: {
    remainingSeconds: { type: Number, required: true },
    totalSeconds: { type: Number, required: true },
    label: { type: String, required: true }
  },

  emits: ['click'],

  setup (props) {
    const { formatDuration } = useUiFormat()
    const remainingText = computed(() => padDuration(formatDuration(props.remainingSeconds)))
    const dashOffset = computed(() => ringDashOffset(props.remainingSeconds, props.totalSeconds, RADIUS))

    return { icons, RADIUS, circumference: ringCircumference(RADIUS), dashOffset, remainingText }
  }
})
</script>

<style lang="scss">
.ui-timer-pill {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-2);
  height: var(--ui-touch-min);
  padding: 0 var(--ui-space-3) 0 11px;
  border: 0;
  border-radius: var(--ui-radius-pill);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-14);
  cursor: pointer;
}

.ui-timer-pill__ring {
  width: 22px;
  height: 22px;
}

.ui-timer-pill__track,
.ui-timer-pill__progress {
  fill: none;
  stroke-width: 3;
}

.ui-timer-pill__track {
  stroke: color-mix(in srgb, var(--ui-text-muted) 20%, transparent);
}

.ui-timer-pill__progress {
  stroke: var(--ui-accent);
  stroke-linecap: round;
  transition: stroke-dashoffset 0.3s linear;
}

.ui-timer-pill__label {
  color: var(--ui-text-muted);
  font-weight: var(--ui-weight-regular);
}

.ui-timer-pill__icon {
  color: var(--ui-text-muted);
  font-size: 18px;
}
</style>
