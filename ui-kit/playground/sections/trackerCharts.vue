<template>
  <div class="tracker-charts-section">
    <div class="ui-eyebrow tracker-charts-section__caption">
      Timer
    </div>
    <ui-rest-timer
      :remaining-seconds="remaining"
      :total-seconds="total"
      :running="running"
      label="Satzpause"
      total-label="von"
      minus-label="−15 s"
      plus-label="+15 s"
      skip-label="Überspringen"
      pause-label="Pausieren"
      resume-label="Fortsetzen"
      @pause="running = false"
      @resume="running = true"
      @adjust="adjust"
      @skip="restart"
    />
    <div class="tracker-charts-section__pill">
      <ui-timer-pill
        :remaining-seconds="remaining"
        :total-seconds="total"
        label="Pause"
        @click="lastEvent = 'Pille getippt'"
      />
    </div>
    <div class="tracker-charts-section__event">
      Letztes Ereignis: {{ lastEvent }}
    </div>

    <div class="ui-eyebrow tracker-charts-section__caption">
      Verlauf
    </div>
    <div class="tracker-charts-section__card">
      <div class="tracker-charts-section__title">
        Bankdrücken – Top-Satz
      </div>
      <div class="tracker-charts-section__sub">
        kg · letzte 10 Wochen
      </div>
      <ui-line-chart
        v-model:selected-index="selectedIndex"
        :series="series"
        :x-labels="weeks"
        y-unit="kg"
        :value-formatter="formatNumber"
        empty-text="Noch keine Daten"
        aria-label="Gewichtsverlauf der letzten 10 Wochen"
      />
    </div>

    <div class="tracker-charts-section__card">
      <div class="tracker-charts-section__title">
        Workouts pro Woche
      </div>
      <div class="tracker-charts-section__sub">
        Ø 3,5 · Ziel 4 pro Woche
      </div>
      <ui-bar-chart
        :bars="bars"
        highlight-key="w47"
        :goal="4"
        goal-label="Ziel 4"
        empty-text="Noch keine Workouts"
        aria-label="Workouts pro Woche, Durchschnitt 3,5, Ziel 4"
      />
    </div>

    <div class="tracker-charts-section__card">
      <div class="tracker-charts-section__title">
        Workouts pro Woche · 6 Monate
      </div>
      <div class="tracker-charts-section__sub">
        24 Wochen, jede 4. Beschriftung plus aktuelle Woche
      </div>
      <ui-bar-chart
        :bars="halfYearBars"
        highlight-key="w50"
        :goal="4"
        goal-label="Ziel 4"
        empty-text="Noch keine Workouts"
        aria-label="Workouts pro Woche der letzten 24 Wochen, Ziel 4"
      />
    </div>

    <div class="ui-eyebrow tracker-charts-section__caption">
      Leere Zustände
    </div>
    <div class="tracker-charts-section__card">
      <ui-line-chart
        :series="[]"
        :x-labels="[]"
        y-unit="kg"
        :value-formatter="formatNumber"
        empty-text="Noch keine Daten für diese Übung"
        aria-label="Gewichtsverlauf"
      />
    </div>
    <div class="tracker-charts-section__card">
      <ui-bar-chart
        :bars="[]"
        empty-text="Noch keine Workouts in diesem Zeitraum"
        aria-label="Workouts pro Woche"
      />
    </div>
  </div>
</template>

<script>
import { defineComponent, onBeforeUnmount, ref } from 'vue'
import { useUiFormat } from '../../src/composables/useUiFormat.js'
import { UiBarChart, UiLineChart, UiRestTimer, UiTimerPill } from '../../src/components/tracker/index.js'

const TOTAL = 120

const weeks = ['10.09.', '17.09.', '24.09.', '01.10.', '08.10.', '15.10.', '22.10.', '29.10.', '05.11.', '12.11.']
const toPoints = values => values.map((y, x) => ({ x, y }))

const series = [
  { key: 'top', label: 'Top-Satz', style: 'solid', points: toPoints([75, 77.5, 77.5, 80, 80, 82.5, 80, 82.5, 85, 85]) },
  { key: 'e1rm', label: 'e1RM', style: 'dashed', points: toPoints([90, 93, 94, 96, 97, 99, 98, 101, 103, 104]) }
]

const bars = [
  { key: 'w40', label: '40', value: 3 },
  { key: 'w41', label: '41', value: 4 },
  { key: 'w42', label: '42', value: 2 },
  { key: 'w43', label: '43', value: 4 },
  { key: 'w44', label: '44', value: 5 },
  { key: 'w45', label: '45', value: 3 },
  { key: 'w46', label: '46', value: 4 },
  { key: 'w47', label: 'Diese', value: 3 }
]

const halfYearBars = [2, 3, 4, 3, 5, 4, 2, 3, 4, 4, 5, 3, 1, 3, 4, 5, 4, 3, 4, 2, 3, 4, 5, 3]
  .map((value, index) => ({ key: `w${(index + 26) % 52 + 1}`, label: `KW ${(index + 26) % 52 + 1}`, value }))

export default defineComponent({
  name: 'TrackerChartsSection',
  title: 'Timer & Diagramme',
  components: { UiBarChart, UiLineChart, UiRestTimer, UiTimerPill },
  setup () {
    const { formatNumber } = useUiFormat()
    const total = ref(TOTAL)
    const remaining = ref(84)
    const running = ref(true)
    const lastEvent = ref('–')
    const selectedIndex = ref(9)

    const restart = () => {
      total.value = TOTAL
      remaining.value = TOTAL
      running.value = true
      lastEvent.value = 'Übersprungen'
    }

    const adjust = (delta) => {
      remaining.value = Math.max(0, remaining.value + delta)
      total.value = Math.max(total.value, remaining.value)
      lastEvent.value = `Anpassen ${delta} s`
    }

    const tick = setInterval(() => {
      if (running.value && remaining.value > 0) {
        remaining.value--
      }
    }, 1000)
    onBeforeUnmount(() => clearInterval(tick))

    return { weeks, series, bars, halfYearBars, formatNumber, total, remaining, running, lastEvent, selectedIndex, restart, adjust }
  }
})
</script>

<style lang="scss">
.tracker-charts-section__caption {
  margin: 18px 4px var(--ui-space-2);
}

.tracker-charts-section__pill {
  display: flex;
  justify-content: center;
  margin-top: var(--ui-space-4);
}

.tracker-charts-section__event {
  margin: var(--ui-space-2) 4px 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
  text-align: center;
}

.tracker-charts-section__card {
  margin-bottom: var(--ui-space-3);
  padding: 14px var(--ui-space-4) var(--ui-space-2);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
  box-shadow: inset 0 0 0 1px var(--ui-line);
}

.tracker-charts-section__title {
  font-size: var(--ui-font-15);
}

.tracker-charts-section__sub {
  margin-bottom: var(--ui-space-3);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}
</style>
