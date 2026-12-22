<template>
  <div class="tracker-pickers-section">
    <div class="tracker-pickers-section__values">
      <button
        v-for="picker in pickers"
        :key="picker.key"
        type="button"
        class="tracker-pickers-section__value"
        :data-test="`tracker-pickers-open-${picker.key}`"
        @click="picker.open = true"
      >
        <span class="ui-eyebrow">{{ picker.title }}</span>
        <span class="tracker-pickers-section__number ui-num">{{ display(picker) }}</span>
      </button>
    </div>

    <div class="ui-eyebrow tracker-pickers-section__caption">
      Ereignisse
    </div>
    <ol class="tracker-pickers-section__log">
      <li
        v-for="(entry, index) in log"
        :key="index"
      >
        {{ entry }}
      </li>
    </ol>

    <div class="ui-eyebrow tracker-pickers-section__caption">
      Einzelnes Rad
    </div>
    <div class="tracker-pickers-section__wheel">
      <ui-wheel
        v-model="restSeconds"
        :values="restOptions"
        aria-label="Pausenzeit"
        label="s"
      />
    </div>

    <ui-number-picker-sheet
      v-for="picker in pickers"
      :key="picker.key"
      v-model="picker.value"
      v-model:open="picker.open"
      :title="picker.title"
      :unit-label="picker.unitLabel"
      :min="picker.min"
      :max="picker.max"
      :step="picker.step"
      :hint="picker.hint"
      v-bind="picker.extra"
      done-label="Fertig"
      close-label="Schließen"
      direct-input-hint="Wert direkt eingeben"
      integer-label="Ganze Zahl"
      fraction-label="Nachkommastellen"
      :test-id="`tracker-pickers-${picker.key}`"
      @update:model-value="log.unshift(`${picker.title}: update:modelValue ${JSON.stringify($event)}`)"
      @commit="log.unshift(`${picker.title}: commit`)"
    />

    <!-- Like the workout screen in Etappe 5, the timer stays above the picker's dimming -->
    <div
      v-if="pickers.some(picker => picker.open)"
      class="tracker-pickers-section__timer"
    >
      <ui-timer-bar
        duration="0:05:30"
        :rest-remaining-seconds="84"
        :rest-total-seconds="120"
        rest-running
        :expanded="false"
        pause-label="Pausieren"
        resume-label="Fortsetzen"
        duration-label="Läuft seit"
        rest-label="Pause"
        total-label="von"
        minus-label="−15 s"
        plus-label="+15 s"
        skip-label="Überspringen"
        rest-pause-label="Pause anhalten"
        rest-resume-label="Pause fortsetzen"
        collapse-label="Zuklappen"
      />
    </div>
  </div>
</template>

<script>
import { defineComponent, reactive, ref } from 'vue'
import { useUiFormat } from '../../src/composables/useUiFormat.js'
import { UiNumberPickerSheet, UiTimerBar, UiWheel } from '../../src/components/tracker/index.js'

export default defineComponent({
  name: 'TrackerPickersSection',
  title: 'Gewicht & Wiederholungen',
  components: { UiNumberPickerSheet, UiTimerBar, UiWheel },
  setup () {
    const { formatNumber, formatDuration } = useUiFormat()
    const pickers = reactive([
      { key: 'weight', title: 'Gewicht', unitLabel: 'kg', min: 0, max: 300, step: 0.25, value: 82.5, open: false, hint: 'Tippe auf den Wert, um ihn direkt einzugeben' },
      { key: 'reps', title: 'Wiederholungen', unitLabel: 'Wdh.', min: 0, max: 50, step: 1, value: 8, open: false, hint: 'Letztes Mal: 6 Wdh. mit 82,5 kg' },
      {
        key: 'repRange',
        title: 'Wdh.-Bereich',
        unitLabel: 'Wdh.',
        min: 1,
        max: 50,
        step: 1,
        value: [8, 12],
        open: false,
        hint: 'Min liegt nie über Max. Für eine feste Zahl stellst Du beide gleich ein.',
        extra: { range: true, minLabel: 'Min', maxLabel: 'Max', rangeSeparator: 'bis' }
      },
      { key: 'targetWeight', title: 'Zielgewicht', unitLabel: 'kg', min: 0, max: 500, step: 0.5, value: null, open: false, extra: { emptyLabel: 'Kein Ziel' } },
      // Empty value: the wheels start at the default, "Fertig" without a move keeps it empty
      { key: 'planRest', title: 'Pause', unitLabel: 'min', min: 0, max: 600, step: 15, value: null, open: false, hint: 'Ohne Bewegung bleibt der Standard (1:30).', extra: { emptyLabel: 'Standard', emptyStart: 90, format: 'duration' } },
      // format duration: seconds in the model, m:ss on wheel, display and direct input
      { key: 'rest', title: 'Satzpause', unitLabel: 'min', min: 0, max: 600, step: 15, value: 150, open: false, hint: 'Direkt eingeben als 2:30 oder 150', extra: { format: 'duration' } }
    ])
    // Plays the app's row texts: range "8–12", empty value as the empty action, e.g. "Kein Ziel"
    const display = ({ value, unitLabel, extra }) => {
      if (value === null) {
        return extra.emptyLabel
      }
      if (extra?.format === 'duration') {
        return `${formatDuration(value)} ${unitLabel}`
      }
      return `${Array.isArray(value) ? value.map(formatNumber).join('–') : formatNumber(value)} ${unitLabel}`
    }
    const log = reactive([])
    const restOptions = [30, 45, 60, 90, 120, 180]
    const restSeconds = ref(90)

    return { pickers, log, restOptions, restSeconds, display }
  }
})
</script>

<style lang="scss">
.tracker-pickers-section__values {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--ui-space-small);
}

.tracker-pickers-section__value {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--ui-space-small);
  padding: var(--ui-space-large) var(--ui-space-large);
  border: 0;
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
  box-shadow: inset 0 0 0 1px var(--ui-line);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  cursor: pointer;
}

.tracker-pickers-section__number {
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
}

.tracker-pickers-section__caption {
  margin: var(--ui-space-large) var(--ui-space-small) var(--ui-space-small);
}

.tracker-pickers-section__log {
  min-height: 24px;
  margin: 0;
  padding: 0 0 0 var(--ui-space-large);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.tracker-pickers-section__wheel {
  max-width: 240px;
  margin: 0 auto;
}

// Above the Quasar dialog (z-index 6000), so the dimming does not cover the timer
.tracker-pickers-section__timer {
  position: fixed;
  top: calc(env(safe-area-inset-top) + var(--ui-space-large));
  right: var(--ui-space-large);
  left: var(--ui-space-large);
  z-index: 6001;
}
</style>
