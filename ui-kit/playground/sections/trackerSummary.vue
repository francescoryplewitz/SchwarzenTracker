<template>
  <div class="tracker-summary-section">
    <ui-card
      title="2 neue Bestleistungen"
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
              tone="positive"
              :icon="icons.data.trend"
            />
          </template>
        </ui-list-row>
      </ui-list-group>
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
import { UiStatusBadge } from '../../src/components/actions/index.js'
import { UiCard, UiListGroup, UiListRow } from '../../src/components/surfaces/index.js'

export default defineComponent({
  name: 'TrackerSummarySection',
  title: 'Zusammenfassung',
  components: { UiCard, UiListGroup, UiListRow, UiStatusBadge },
  setup () {
    const records = [
      { label: 'Bankdrücken', description: '85 kg · bisher 82,5 kg', delta: '+2,5 kg' },
      { label: 'Seitheben', description: '15 Wdh. bei 10 kg · bisher 13 Wdh.', delta: '+2 Wdh.' }
    ]

    return { icons, records }
  }
})
</script>

<style lang="scss">
.tracker-summary-section {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-large);
}
</style>
