<template>
  <div
    class="ui-step-dots"
    role="img"
    :aria-label="label"
    :data-test="testId"
  >
    <q-icon
      v-if="icon"
      class="ui-step-dots__icon"
      :class="`ui-step-dots__icon--${iconState}`"
      :name="icon"
      aria-hidden="true"
      :data-test="`${testId}-icon`"
    />
    <span
      v-for="(state, index) in items"
      :key="index"
      class="ui-step-dots__dot"
      :class="`ui-step-dots__dot--${state}`"
      :data-test="`${testId}-dot-${index}`"
    />
  </div>
</template>

<script>
import { defineComponent } from 'vue'

// Steps of a short sequence as a row of dots, e.g. the sets of an exercise. Display only
export default defineComponent({
  name: 'UiStepDots',

  props: {
    // One entry per step: 'done' | 'half' | 'current' | 'open'
    items: { type: Array, required: true },
    // Accessible name of the whole row, e.g. "Satz 2 von 4"
    label: { type: String, required: true },
    // Step before the dots shown as an icon from the registry, e.g. the warm-up
    icon: { type: String, default: undefined },
    // 'done' | 'current' | 'open': tints the icon like a dot
    iconState: { type: String, default: 'open' },
    testId: { type: String, default: 'ui-step-dots' }
  }
})
</script>

<style lang="scss">
.ui-step-dots {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-small);
}

.ui-step-dots__icon {
  color: var(--ui-accent);
  font-size: var(--ui-font-text);
}

.ui-step-dots__icon--open {
  color: var(--ui-text-muted);
}

.ui-step-dots__dot {
  box-sizing: border-box;
  width: 8px;
  height: 8px;
  border-radius: var(--ui-radius-round);
  background: color-mix(in srgb, var(--ui-text-muted) 40%, transparent);
}

.ui-step-dots__dot--done {
  background: var(--ui-accent);
}

// The current step is a longer open capsule
.ui-step-dots__dot--current,
.ui-step-dots__dot--half {
  width: 24px;
  border: 1.5px solid var(--ui-accent);
  background: transparent;
}

// A partly done step is the same capsule with its left half filled, border included
.ui-step-dots__dot--half {
  position: relative;
}

.ui-step-dots__dot--half::before {
  content: '';
  position: absolute;
  inset: -1.5px 50% -1.5px -1.5px;
  border-radius: var(--ui-radius-round) 0 0 var(--ui-radius-round);
  background: var(--ui-accent);
}
</style>
