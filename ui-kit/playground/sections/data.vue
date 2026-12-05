<template>
  <div class="data-section">
    <div class="data-section__controls">
      <ui-choice-chip
        v-for="option in widthOptions"
        :key="option.value"
        :label="option.label"
        :selected="width === option.value"
        @update:selected="width = option.value"
      />
      <ui-choice-chip
        label="Leer"
        :selected="empty"
        @update:selected="empty = $event"
      />
    </div>

    <div class="ui-eyebrow data-section__caption">
      Trainingsverlauf
    </div>
    <div
      class="data-section__frame"
      :style="{ maxWidth: `${width}px` }"
    >
      <ui-data-table
        v-model:sort-by="sortBy"
        :rows="empty ? [] : rows"
        :columns="columns"
        :loading="loading"
        empty-title="Noch keine Trainings"
        empty-description="Starte Dein erstes Training, dann erscheint es hier."
        sort-label="Sortieren"
        sort-sheet-title="Sortieren nach"
        close-label="Schließen"
        actions-label="Aktionen"
        @update:sort-by="sortRows(rows, $event)"
        @row-click="lastEvent = `Zeile geöffnet: ${$event.plan}, ${formatDate($event.date)}`"
        @load-more="loadMore"
      >
        <template #cell-status="{ row }">
          <ui-status-badge
            :label="statusTones[row.status].label"
            :tone="statusTones[row.status].tone"
          />
        </template>
        <template #actions="{ row }">
          <ui-data-table-actions
            :row="row"
            label="Weitere Aktionen"
            :actions="rowActions"
            :test-id="`data-section-actions-${row.id}`"
            @select="selectAction"
          />
        </template>
      </ui-data-table>
    </div>
    <p class="ui-eyebrow data-section__event">
      {{ rows.length }} Einträge · {{ lastEvent }}
    </p>
  </div>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { useUiFormat } from '../../src/composables/useUiFormat.js'
import { UiChoiceChip, UiStatusBadge } from '../../src/components/actions/index.js'
import { UiDataTable, UiDataTableActions, defineColumns } from '../../src/components/data/index.js'
import { sortRows, statusTones, workoutPage } from '../data/dataWorkoutHistory.js'

const PAGE_SIZE = 12
const MAX_ROWS = 48

const widthOptions = [
  { value: 375, label: 'Handy 375px' },
  { value: 800, label: 'Tablet 800px' }
]

const rowActions = [
  { key: 'copy', label: 'Als Vorlage nutzen', icon: icons.action.copy },
  { key: 'delete', label: 'Löschen', icon: icons.action.delete, tone: 'negative' }
]

export default defineComponent({
  name: 'DataSection',
  title: 'Datentabelle',
  components: { UiChoiceChip, UiDataTable, UiDataTableActions, UiStatusBadge },
  setup () {
    const { formatDate, formatNumber } = useUiFormat()
    const width = ref(375)
    const empty = ref(false)
    const loading = ref(false)
    const lastEvent = ref('–')
    const sortBy = ref({ name: 'date', descending: true })
    const rows = ref(workoutPage(0, PAGE_SIZE))

    const columns = defineColumns([
      { name: 'date', label: 'Datum', format: formatDate, sortable: true, secondary: true },
      { name: 'plan', label: 'Plan', sortable: true, primary: true },
      { name: 'duration', label: 'Dauer', format: seconds => `${Math.round(seconds / 60)} min`, sortable: true, align: 'right' },
      { name: 'volume', label: 'Volumen', format: kg => `${formatNumber(kg)} kg`, sortable: true, align: 'right' },
      { name: 'status', label: 'Status' }
    ])

    // Simulated server page; the end of the history stops at MAX_ROWS
    const loadMore = () => {
      if (rows.value.length >= MAX_ROWS) {
        return
      }
      loading.value = true
      setTimeout(() => {
        rows.value.push(...workoutPage(rows.value.length, PAGE_SIZE))
        sortRows(rows.value, sortBy.value)
        loading.value = false
      }, 600)
    }

    const selectAction = (key, row) => {
      if (key === 'delete') {
        rows.value.splice(rows.value.indexOf(row), 1)
      }
      lastEvent.value = `${key === 'delete' ? 'Gelöscht' : 'Vorlage'}: ${row.plan}, ${formatDate(row.date)}`
    }

    return {
      widthOptions,
      rowActions,
      statusTones,
      width,
      empty,
      loading,
      lastEvent,
      sortBy,
      rows,
      columns,
      formatDate,
      sortRows,
      loadMore,
      selectAction
    }
  }
})
</script>

<style lang="scss">
.data-section__controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-2);
}

.data-section__caption {
  margin: 20px 4px var(--ui-space-2);
}

.data-section__frame {
  transition: max-width 0.2s ease;
}

.data-section__event {
  margin: var(--ui-space-3) 4px 0;
}
</style>
