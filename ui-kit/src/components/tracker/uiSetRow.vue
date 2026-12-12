<template>
  <div
    v-if="readonly"
    class="ui-set-row ui-set-row--readonly"
    :class="{ 'ui-set-row--missed': missed, 'ui-set-row--record': record }"
    :data-test="testId"
  >
    <span
      class="ui-set-row__index ui-num"
      :data-test="`${testId}-number`"
    >{{ number }}.</span>
    <span
      class="ui-set-row__main ui-num"
      :data-test="`${testId}-main`"
    >{{ weightText }} {{ weightUnit }} × {{ repsText }}</span>
    <span
      v-if="missed || record"
      class="ui-set-row__end"
      :data-test="`${testId}-end`"
    >
      <q-icon
        v-if="!missed"
        :name="icons.tracker.record"
      />{{ missed ? missedLabel : recordLabel }}
    </span>
  </div>
  <div
    v-else
    class="ui-set-row ui-set-row--edit"
    :class="{ 'ui-set-row--complete': complete, 'ui-set-row--missed': missed }"
    :data-test="testId"
  >
    <span
      class="ui-set-row__number ui-num"
      :data-test="`${testId}-number`"
    >{{ number }}</span>
    <span
      class="ui-set-row__target"
      :data-test="`${testId}-target`"
    >
      <template v-if="targetText">
        <span class="ui-set-row__target-label">{{ targetLabel }}</span>{{ targetText }}
      </template>
    </span>
    <button
      type="button"
      class="ui-set-row__value ui-num"
      :class="{ 'ui-set-row__value--prefilled': weightPrefilled }"
      :aria-label="`${weightLabel} ${weightText} ${weightUnit}`"
      :data-test="`${testId}-weight`"
      @click="$emit('edit-weight')"
    >
      {{ weightText }}<small>{{ weightUnit }}</small>
    </button>
    <span
      class="ui-set-row__times"
      aria-hidden="true"
    >×</span>
    <button
      type="button"
      class="ui-set-row__value ui-num"
      :class="{ 'ui-set-row__value--prefilled': repsPrefilled }"
      :aria-label="`${repsLabel} ${repsText} ${repsUnit}`"
      :data-test="`${testId}-reps`"
      @click="$emit('edit-reps')"
    >
      {{ repsText }}<small>{{ repsUnit }}</small>
    </button>
    <button
      type="button"
      class="ui-set-row__check"
      :class="{ 'ui-set-row__check--on': complete }"
      :aria-label="completeLabel"
      :aria-pressed="complete ? 'true' : 'false'"
      :data-test="`${testId}-toggle`"
      @click="$emit('toggle')"
    >
      <q-icon :name="icons.form.check" />
    </button>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'

export default defineComponent({
  name: 'UiSetRow',

  props: {
    number: { type: Number, required: true },
    // Values come formatted from the app, e.g. "82,5"
    weightText: { type: String, required: true },
    weightUnit: { type: String, required: true },
    repsText: { type: String, required: true },
    repsUnit: { type: String, required: true },
    // Prefilled values (e.g. from the last workout) are italic and outlined, entered ones filled
    weightPrefilled: { type: Boolean, default: false },
    repsPrefilled: { type: Boolean, default: false },
    complete: { type: Boolean, default: false },
    // Eyebrow above targetText, e.g. "Ziel" and "6–8 × 80 kg"; without targetText the column stays empty
    targetLabel: { type: String, default: undefined },
    targetText: { type: String, default: undefined },
    // Required unless readonly: accessible names of the value buttons and the check
    weightLabel: { type: String, default: undefined },
    repsLabel: { type: String, default: undefined },
    completeLabel: { type: String, default: undefined },
    // Summary line "1. 80 kg × 8" without buttons
    readonly: { type: Boolean, default: false },
    // Set left open: struck through with missedLabel (readonly), warning number while editing
    missed: { type: Boolean, default: false },
    missedLabel: { type: String, default: undefined },
    // New record in the summary: accent text, trophy and recordLabel
    record: { type: Boolean, default: false },
    recordLabel: { type: String, default: undefined },
    testId: { type: String, default: 'ui-set-row' }
  },

  emits: ['edit-weight', 'edit-reps', 'toggle'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
.ui-set-row {
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.ui-set-row--edit {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) 74px 12px 62px 44px;
  align-items: center;
  gap: 6px;
  min-height: var(--ui-row-height);
  padding: 0 var(--ui-space-2) 0 var(--ui-space-3);
}

.ui-set-row--edit + .ui-set-row--edit {
  border-top: 1px solid var(--ui-line);
}

// Edit rows span the full card width, like the rows of a list group
.ui-card__body > .ui-set-row--edit {
  margin: 0 calc(var(--ui-space-4) * -1);
}

.ui-set-row--complete {
  background: color-mix(in srgb, var(--ui-accent) 7%, transparent);
}

.ui-set-row__number {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--ui-text-muted) 14%, transparent);
  font-size: var(--ui-font-13);
}

.ui-set-row--complete .ui-set-row__number {
  background: var(--ui-accent-soft);
  color: var(--ui-accent-text);
}

.ui-set-row--missed .ui-set-row__number {
  background: var(--ui-warning-soft);
  color: var(--ui-warning);
}

.ui-set-row__target {
  min-width: 0;
  overflow: hidden;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
  line-height: 1.25;
}

.ui-set-row__target-label {
  display: block;
  font-size: var(--ui-font-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.ui-set-row__value {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 3px;
  height: 38px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--ui-radius-button);
  background: color-mix(in srgb, var(--ui-text-muted) 14%, transparent);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-17);
  font-weight: var(--ui-weight-medium);
  line-height: 38px;
  cursor: pointer;

  small {
    color: var(--ui-text-muted);
    font-size: var(--ui-font-12);
    font-weight: var(--ui-weight-regular);
  }
}

.ui-set-row__times {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
  text-align: center;
}

.ui-set-row__value--prefilled {
  background: transparent;
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
  color: var(--ui-text-muted);
  font-style: italic;
  font-weight: var(--ui-weight-regular);
}

.ui-set-row__value:focus-visible,
.ui-set-row__check:focus-visible {
  outline: 2px solid var(--ui-accent);
  outline-offset: 2px;
}

.ui-set-row__check {
  display: grid;
  place-items: center;
  width: var(--ui-touch-min);
  height: var(--ui-touch-min);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  box-shadow: inset 0 0 0 2px var(--ui-line-strong);
  color: transparent;
  font-size: 22px;
  cursor: pointer;
}

.ui-set-row__check--on {
  background: var(--ui-accent);
  box-shadow: none;
  color: var(--ui-primary-on);
}

.ui-set-row--readonly {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  align-items: center;
  min-height: 32px;
  font-size: var(--ui-font-15);
}

.ui-set-row__index,
.ui-set-row__end {
  color: var(--ui-text-muted);
}

.ui-set-row__index {
  font-size: var(--ui-font-13);
}

.ui-set-row__end {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--ui-font-12);
}

.ui-set-row--readonly.ui-set-row--missed .ui-set-row__main {
  color: var(--ui-text-muted);
  text-decoration: line-through;
}

.ui-set-row--record:not(.ui-set-row--missed) {
  .ui-set-row__main,
  .ui-set-row__end {
    color: var(--ui-accent-text);
  }
}
</style>
