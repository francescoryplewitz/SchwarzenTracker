<template>
  <div class="tracker-workout-section">
    <div>
      <ui-choice-chip
        label="Pausiert"
        :selected="paused"
        @update:selected="paused = $event"
      />
    </div>

    <ui-workout-status-card
      title="Oberkörper A/B"
      :status-label="paused ? 'Pausiert' : 'Läuft'"
      :paused="paused"
      started-text="gestartet 9:12 Uhr"
      duration="0:42:15"
      :done="doneCount"
      :total="sets.length"
      sets-label="Sätze"
      next-text="Als Nächstes: Bankdrücken · Satz 4 von 4"
      paused-text="Uhr angehalten seit 9:55 Uhr"
      action-label="Fortsetzen"
      @action="log.unshift('Karte: action')"
    >
      <template #badges>
        <ui-status-badge
          label="Tag B"
          tone="info"
          :dot="false"
        />
      </template>
    </ui-workout-status-card>

    <div class="tracker-workout-section__head">
      <ui-duration-display
        duration="0:24:37"
        :subtitle="`${doneCount} von ${sets.length} Sätzen`"
        :paused="paused"
        pause-label="Pausieren"
        resume-label="Fortsetzen"
        @toggle="paused = !paused"
      />
    </div>

    <ui-set-legend
      sample="80"
      prefilled-label="vorbelegt (letztes Workout)"
      entered-label="eingetragen"
    />

    <ui-card
      title="Bankdrücken"
    >
      <template #badge>
        <ui-status-badge
          :label="`${doneCount}/${sets.length}`"
          tone="info"
          :dot="false"
        />
      </template>
      <template #meta>
        <span>4 Sätze · Pause 2:30</span>
      </template>
      <ui-set-row
        v-for="set in sets"
        :key="set.number"
        :number="set.number"
        target-label="Ziel"
        target-text="6–8 × 80 kg"
        :weight-text="formatNumber(set.weight)"
        weight-unit="kg"
        :reps-text="String(set.reps)"
        reps-unit="Wdh."
        :weight-prefilled="set.prefilled"
        :reps-prefilled="set.prefilled"
        :complete="set.complete"
        :weight-label="`Gewicht Satz ${set.number}`"
        :reps-label="`Wiederholungen Satz ${set.number}`"
        :complete-label="`Satz ${set.number} abhaken`"
        :test-id="`tracker-workout-set-${set.number}`"
        @edit-weight="set.prefilled = false; log.unshift(`Satz ${set.number}: edit-weight`)"
        @edit-reps="set.prefilled = false; log.unshift(`Satz ${set.number}: edit-reps`)"
        @toggle="set.complete = !set.complete"
      />
    </ui-card>

    <ui-action-button
      label="Beenden"
      block
      @click="finishOpen = true"
    />

    <div class="ui-eyebrow tracker-workout-section__caption">
      Ereignisse
    </div>
    <ol class="tracker-workout-section__log">
      <li
        v-for="(entry, index) in log"
        :key="index"
      >
        {{ entry }}
      </li>
    </ol>

    <ui-confirm-dialog
      v-model="finishOpen"
      title="Workout beenden?"
      message="2 Sätze sind noch offen. Sie bleiben offen und zählen nicht."
      confirm-label="Trotzdem beenden"
      cancel-label="Weiter trainieren"
      tone="primary"
      :icon="icons.tracker.finish"
      stacked
      @confirm="log.unshift('Dialog: confirm')"
    >
      <ui-list-group>
        <ui-list-row
          v-for="open in openSets"
          :key="open.label"
          :label="open.label"
          :value="open.value"
          :clickable="false"
        />
      </ui-list-group>
    </ui-confirm-dialog>
  </div>
</template>

<script>
import { computed, defineComponent, reactive, ref } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { useUiFormat } from '../../src/composables/useUiFormat.js'
import { UiActionButton, UiChoiceChip, UiStatusBadge } from '../../src/components/actions/index.js'
import { UiCard, UiConfirmDialog, UiListGroup, UiListRow } from '../../src/components/surfaces/index.js'
import { UiDurationDisplay, UiSetLegend, UiSetRow, UiWorkoutStatusCard } from '../../src/components/tracker/index.js'

export default defineComponent({
  name: 'TrackerWorkoutSection',
  title: 'Workout',
  components: {
    UiActionButton,
    UiCard,
    UiChoiceChip,
    UiConfirmDialog,
    UiDurationDisplay,
    UiListGroup,
    UiListRow,
    UiSetLegend,
    UiSetRow,
    UiStatusBadge,
    UiWorkoutStatusCard
  },
  setup () {
    const { formatNumber } = useUiFormat()
    const paused = ref(false)
    const finishOpen = ref(false)
    const log = reactive([])
    const sets = reactive([
      { number: 1, weight: 80, reps: 8, prefilled: false, complete: true },
      { number: 2, weight: 80, reps: 7, prefilled: false, complete: true },
      { number: 3, weight: 82.5, reps: 6, prefilled: false, complete: true },
      { number: 4, weight: 82.5, reps: 6, prefilled: true, complete: false }
    ])
    const doneCount = computed(() => sets.filter(set => set.complete).length)
    const openSets = [
      { label: 'Seitheben', value: 'Satz 3' },
      { label: 'Trizeps Pushdown', value: 'Satz 3' }
    ]

    return { icons, formatNumber, paused, finishOpen, log, sets, doneCount, openSets }
  }
})
</script>

<style lang="scss">
.tracker-workout-section {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-4);
}

.tracker-workout-section__head {
  display: flex;
  justify-content: flex-end;
}

.tracker-workout-section__caption {
  margin: var(--ui-space-2) 4px 0;
}

.tracker-workout-section__log {
  min-height: 24px;
  margin: 0;
  padding: 0 0 0 var(--ui-space-5);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}
</style>
