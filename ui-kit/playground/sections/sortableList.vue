<template>
  <div class="sortable-list-section">
    <!-- Header row of the sort mode: title in the middle, "Fertig" as pill on the right -->
    <div class="sortable-list-section__head">
      <span />
      <span class="sortable-list-section__head-title">Reihenfolge</span>
      <ui-action-button
        pill
        label="Fertig"
        @click="lastEvent = 'Fertig'"
      />
    </div>

    <ui-sortable-list
      :items="exercises"
      :caption="`${exercises.length} Übungen`"
      handle-label="Ziehen zum Sortieren"
      test-id="plan-order"
      @reorder="reorder"
    >
      <template #default="{ item, index }">
        <ui-list-row
          :label="item.name"
          :number="index + 1"
          :clickable="false"
        >
          <template
            v-if="item.day"
            #badge
          >
            <ui-status-badge
              :label="item.day"
              tone="info"
            />
          </template>
        </ui-list-row>
      </template>
    </ui-sortable-list>

    <p class="sortable-list-section__event">
      Letztes Ereignis: {{ lastEvent }}
    </p>

    <ui-sortable-list
      class="sortable-list-section__rows"
      :items="exercises"
      :expanded-id="expandedId"
      caption="Aufklappbar · Zeile antippen · nach links wischen entfernt"
      handle-label="Ziehen zum Sortieren"
      removable
      test-id="workout-order"
      @reorder="reorder"
      @remove="lastEvent = `Entfernen: ${$event}`"
    >
      <template #default="{ item, index }">
        <ui-list-row
          :label="item.name"
          :number="index + 1"
          description="3 Sätze · Pause 1:30"
          @click="expandedId = expandedId === item.id ? null : item.id"
        />
      </template>
      <template #expanded="{ item }">
        <ui-list-row
          v-for="set in 3"
          :key="set"
          :label="`Satz ${set}`"
          :description="`${item.name} · 8–10 Wdh.`"
          :clickable="false"
        />
      </template>
    </ui-sortable-list>

    <ui-list-group
      class="sortable-list-section__rows"
      caption="Nummerierte Zeilen"
    >
      <ui-list-row
        v-for="(item, index) in exercises.slice(0, 3)"
        :key="item.id"
        :label="item.name"
        :number="index + 1"
        description="3 × 8–12 · 1:30 Pause"
        chevron
      />
    </ui-list-group>

    <ui-action-button
      class="sortable-list-section__toast-button"
      tone="secondary"
      label="Toast ohne Aktion zeigen"
      @click="toast.show({ message: 'Gespeichert', tone: 'positive' })"
    />

    <ui-toast />
  </div>
</template>

<script>
import { defineComponent, reactive, ref } from 'vue'
import { UiActionButton, UiStatusBadge, UiToast } from '../../src/components/actions/index.js'
import { UiListGroup, UiListRow, UiSortableList } from '../../src/components/surfaces/index.js'
import { useUiToast } from '../../src/composables/useUiToast.js'

export default defineComponent({
  name: 'SortableListSection',
  title: 'Sortieren & Toast',
  components: { UiActionButton, UiListGroup, UiListRow, UiSortableList, UiStatusBadge, UiToast },
  setup () {
    const toast = useUiToast()
    const lastEvent = ref('–')
    const expandedId = ref('p2')
    const exercises = reactive([
      { id: 'p1', name: 'Bankdrücken', day: 'Tag A' },
      { id: 'p2', name: 'Schulterdrücken', day: 'Tag A' },
      { id: 'p3', name: 'Rudern vorgebeugt', day: null },
      { id: 'p4', name: 'Klimmzüge', day: 'Tag B' },
      { id: 'p5', name: 'Seitheben', day: 'Tag B' }
    ])

    // Like the app: reorder the list in place, then offer to undo
    const applyOrder = (ids) => {
      exercises.sort((first, second) => ids.indexOf(first.id) - ids.indexOf(second.id))
    }

    const reorder = (ids, moved) => {
      const previous = exercises.map(item => item.id)
      applyOrder(ids)
      lastEvent.value = `reorder(${ids.join(', ')})`
      toast.show({
        message: `${exercises[moved.index].name} auf Platz ${moved.index + 1}`,
        tone: 'positive',
        actionLabel: 'Rückgängig',
        onAction: () => {
          applyOrder(previous)
          lastEvent.value = 'Rückgängig'
        }
      })
    }

    return { toast, lastEvent, expandedId, exercises, reorder }
  }
})
</script>

<style lang="scss">
.sortable-list-section__head {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  margin-bottom: var(--ui-space-large);

  > :last-child {
    justify-self: end;
  }
}

.sortable-list-section__head-title {
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
}

.sortable-list-section__event {
  margin: var(--ui-space-small) var(--ui-space-small) 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.sortable-list-section__rows,
.sortable-list-section__toast-button {
  margin-top: var(--ui-space-large);
}
</style>
