<template>
  <div class="tracker-summary-section">
    <ui-card
      title="2 neue Bestleistungen"
      highlight
    >
      <template #badge>
        <ui-status-badge
          label="Abgeschlossen"
          tone="positive"
        />
      </template>
      <template #meta>
        <span>Stark – besser als in allen bisherigen Workouts.</span>
      </template>
      <ui-list-group>
        <ui-list-row
          v-for="record in records"
          :key="record.label"
          :label="record.label"
          :description="record.description"
          :icon="icons.tracker.record"
          :clickable="false"
        >
          <template #end>
            <ui-status-badge
              :label="record.delta"
              tone="accent"
              :icon="icons.data.trend"
            />
          </template>
        </ui-list-row>
      </ui-list-group>
    </ui-card>

    <ui-stat-grid>
      <ui-stat-tile
        label="Dauer"
        description="ohne Pausen"
        value="1:02:15"
        :icon="icons.data.duration"
        wide
      />
      <ui-stat-tile
        label="Sätze"
        value="13"
        unit="/15"
        :icon="icons.tracker.sets"
      />
      <ui-stat-tile
        label="Volumen"
        :value="formatNumber(5345)"
        unit="kg"
        :icon="icons.tracker.weight"
      />
      <ui-stat-tile
        label="Übungen"
        :value="4"
        :icon="icons.tracker.exercise"
      />
      <ui-stat-tile
        label="Bestleistungen"
        :value="2"
        :icon="icons.tracker.record"
        accent
      />
    </ui-stat-grid>

    <ui-card title="Bankdrücken">
      <template #badge>
        <ui-icon-button
          label="Feedback: Sauber"
          :icon="icons.tracker.feedbackClean"
          tone="positive"
        />
      </template>
      <ui-set-row
        v-for="set in sets"
        :key="set.number"
        readonly
        :number="set.number"
        :weight-text="formatNumber(set.weight)"
        weight-unit="kg"
        :reps-text="String(set.reps)"
        reps-unit="Wdh."
        :record="set.record"
        record-label="Bestleistung"
        :missed="set.missed"
        missed-label="nicht erledigt"
      />
    </ui-card>

    <ui-list-group caption="Verlauf · iconTone">
      <ui-list-row
        label="Unterkörper"
        description="Gestern · 1:04 h · 18/18 Sätze"
        :icon="icons.status.positive"
        icon-tone="positive"
        chevron
      />
      <ui-list-row
        label="Ganzkörper"
        description="So., 6. Dez. · 21 min · 6/16 Sätze"
        :icon="icons.status.negative"
        icon-tone="negative"
        chevron
      >
        <template #badge>
          <ui-status-badge
            label="Abgebrochen"
            tone="negative"
            :dot="false"
          />
        </template>
      </ui-list-row>
      <ui-list-row
        label="Trizepsdrücken"
        description="Problematisch"
        :icon="icons.tracker.feedbackIssue"
        icon-tone="warning"
        :clickable="false"
      />
    </ui-list-group>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { useUiFormat } from '../../src/composables/useUiFormat.js'
import { UiIconButton, UiStatusBadge } from '../../src/components/actions/index.js'
import { UiStatGrid, UiStatTile } from '../../src/components/data/index.js'
import { UiCard, UiListGroup, UiListRow } from '../../src/components/surfaces/index.js'
import { UiSetRow } from '../../src/components/tracker/index.js'

export default defineComponent({
  name: 'TrackerSummarySection',
  title: 'Zusammenfassung',
  components: { UiCard, UiIconButton, UiListGroup, UiListRow, UiSetRow, UiStatGrid, UiStatTile, UiStatusBadge },
  setup () {
    const { formatNumber } = useUiFormat()
    const records = [
      { label: 'Bankdrücken', description: '85 kg · bisher 82,5 kg', delta: '+2,5 kg' },
      { label: 'Seitheben', description: '15 Wdh. bei 10 kg · bisher 13 Wdh.', delta: '+2 Wdh.' }
    ]
    const sets = [
      { number: 1, weight: 80, reps: 8 },
      { number: 2, weight: 82.5, reps: 8 },
      { number: 3, weight: 85, reps: 6, record: true },
      { number: 4, weight: 85, reps: 5, missed: true }
    ]

    return { icons, formatNumber, records, sets }
  }
})
</script>

<style lang="scss">
.tracker-summary-section {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-4);
}
</style>
