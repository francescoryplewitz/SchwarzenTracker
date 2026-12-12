<template>
  <div
    class="ui-workout-status-card"
    :class="{ 'ui-workout-status-card--paused': paused }"
    :data-test="testId"
  >
    <div class="ui-workout-status-card__top">
      <ui-status-badge
        :label="statusLabel"
        :tone="paused ? 'warning' : 'positive'"
        :data-test="`${testId}-status`"
      />
      <span
        v-if="startedText"
        class="ui-workout-status-card__started"
        :data-test="`${testId}-started`"
      >{{ startedText }}</span>
    </div>
    <div class="ui-workout-status-card__title">
      <h3 :data-test="`${testId}-title`">
        {{ title }}
      </h3>
      <slot name="badges" />
    </div>
    <div class="ui-workout-status-card__metrics">
      <span
        class="ui-workout-status-card__time ui-num"
        role="timer"
        :data-test="`${testId}-duration`"
      >{{ duration }}</span>
      <span
        class="ui-workout-status-card__sets ui-num"
        :data-test="`${testId}-sets`"
      >{{ done }}/{{ total }} <small>{{ setsLabel }}</small></span>
    </div>
    <div
      class="ui-workout-status-card__bar"
      role="progressbar"
      :aria-label="setsLabel"
      aria-valuemin="0"
      :aria-valuemax="total"
      :aria-valuenow="done"
      :data-test="`${testId}-bar`"
    >
      <span :style="{ width: `${progress}%` }" />
    </div>
    <p
      v-if="paused && pausedText"
      class="ui-workout-status-card__line ui-workout-status-card__line--paused"
      :data-test="`${testId}-paused`"
    >
      <q-icon :name="icons.action.pause" />{{ pausedText }}
    </p>
    <p
      v-else-if="!paused && nextText"
      class="ui-workout-status-card__line"
      :data-test="`${testId}-next`"
    >
      {{ nextText }}
    </p>
    <ui-action-button
      block
      class="ui-workout-status-card__action"
      :icon="icons.action.play"
      :label="actionLabel"
      :data-test="`${testId}-action`"
      @click="$emit('action')"
    />
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'
import UiActionButton from '../actions/uiActionButton.vue'
import UiStatusBadge from '../actions/uiStatusBadge.vue'

export default defineComponent({
  name: 'UiWorkoutStatusCard',

  components: { UiActionButton, UiStatusBadge },

  props: {
    title: { type: String, required: true },
    // e.g. "Läuft" / "Pausiert"
    statusLabel: { type: String, required: true },
    // Warning stripe, dimmed time and bar, pausedText instead of nextText
    paused: { type: Boolean, default: false },
    // Top right, e.g. "gestartet 9:12 Uhr"
    startedText: { type: String, default: undefined },
    // Formatted by the app, e.g. "0:42:15"
    duration: { type: String, required: true },
    done: { type: Number, required: true },
    total: { type: Number, required: true },
    // After done/total and accessible name of the bar, e.g. "Sätze"
    setsLabel: { type: String, required: true },
    // While running, e.g. "Als Nächstes: Latziehen · Satz 2 von 3"
    nextText: { type: String, default: undefined },
    // While paused, e.g. "Uhr angehalten seit 9:55 Uhr"
    pausedText: { type: String, default: undefined },
    actionLabel: { type: String, required: true },
    testId: { type: String, default: 'ui-workout-status-card' }
  },

  emits: ['action'],

  setup (props) {
    // A workout from a plan without exercises has no sets
    const progress = computed(() => (props.total ? (props.done / props.total) * 100 : 0))

    return { icons, progress }
  }
})
</script>

<style lang="scss">
.ui-workout-status-card {
  position: relative;
  overflow: hidden;
  padding: var(--ui-space-4) var(--ui-space-4) var(--ui-space-4) var(--ui-space-5);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
  color: var(--ui-text);
  font-family: var(--ui-font-family);

  &::before {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 3px;
    background: var(--ui-accent);
  }
}

.ui-workout-status-card--paused::before {
  background: var(--ui-warning);
}

.ui-workout-status-card__top,
.ui-workout-status-card__metrics {
  display: flex;
  justify-content: space-between;
  gap: var(--ui-space-3);
}

.ui-workout-status-card__top {
  align-items: center;
}

.ui-workout-status-card__started {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}

.ui-workout-status-card__title {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  margin-top: var(--ui-space-3);

  h3 {
    min-width: 0;
    margin: 0;
    overflow: hidden;
    font-size: var(--ui-font-17);
    font-weight: var(--ui-weight-regular);
    line-height: 1.3;
    letter-spacing: normal;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.ui-workout-status-card__metrics {
  align-items: baseline;
  margin-top: var(--ui-space-1);
}

.ui-workout-status-card__time {
  font-size: 44px;
  font-weight: var(--ui-weight-light);
  letter-spacing: 0.01em;
  line-height: 1.1;
}

.ui-workout-status-card__sets {
  font-size: var(--ui-font-15);

  small {
    color: var(--ui-text-muted);
    font-size: var(--ui-font-13);
    font-weight: var(--ui-weight-regular);
  }
}

.ui-workout-status-card__bar {
  height: 6px;
  margin-top: var(--ui-space-3);
  overflow: hidden;
  border-radius: 3px;
  background: var(--ui-surface-raised);

  span {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--ui-accent);
  }
}

.ui-workout-status-card__line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: var(--ui-space-2) 0 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

.ui-workout-status-card__line--paused {
  color: var(--ui-warning);
}

.ui-workout-status-card__action {
  margin-top: var(--ui-space-4);
}

.ui-workout-status-card--paused {
  .ui-workout-status-card__time {
    color: var(--ui-text-muted);
  }

  .ui-workout-status-card__bar span {
    background: var(--ui-slate-500);
  }
}
</style>
