<template>
  <div class="field-rows-section">
    <ui-list-group caption="Details (nur lesen)">
      <ui-field-row
        label="Kategorie"
        :icon="icons.tracker.category"
        description="Verbund"
      />
      <ui-field-row
        label="Ausrüstung"
        :icon="icons.tracker.equipment"
        description="Langhantel"
      />
      <ui-field-row
        label="Empfohlene Pause"
        :icon="icons.tracker.rest"
        description="3:00 min"
      />
      <ui-field-row
        label="Pause im Plan"
        :icon="icons.tracker.rest"
        description="Standard · 3:00"
      />
      <ui-field-row
        label="Beschreibung"
        :icon="icons.data.description"
        description="Zwei Oberkörper-Tage im Wechsel: A schwer, B mit mehr Wiederholungen."
        wrap
      />
    </ui-list-group>

    <ui-list-group
      class="field-rows-section__group"
      caption="Allgemein (bearbeitbar)"
    >
      <ui-field-row
        label="Name"
        :icon="icons.action.edit"
        :description="exercise.name"
        editable
        sheet-title="Name"
        close-label="Schließen"
        test-id="name-row"
      >
        <template #default="{ close }">
          <ui-text-input
            v-model="exercise.name"
            label="Name"
            @commit="commitName(close)"
          />
        </template>
      </ui-field-row>
      <ui-select-field
        v-model="exercise.category"
        appearance="row"
        label="Kategorie"
        :icon="icons.tracker.category"
        :options="categories"
        sheet-title="Kategorie wählen"
        close-label="Schließen"
        empty-text="Keine Kategorie"
        test-id="category-row"
        @commit="lastEvent = 'Kategorie gespeichert'"
      />
      <ui-select-field
        v-model="exercise.muscleGroups"
        appearance="row"
        multiple
        label="Muskelgruppen"
        :icon="icons.tracker.muscle"
        :options="muscles"
        sheet-title="Muskelgruppen wählen"
        close-label="Schließen"
        empty-text="Keine Muskelgruppe"
        test-id="muscles-row"
        @commit="lastEvent = 'Muskelgruppen gespeichert'"
      />
      <ui-select-field
        v-model="exercise.equipment"
        appearance="row"
        label="Ausrüstung"
        :icon="icons.tracker.equipment"
        :options="equipment"
        sheet-title="Ausrüstung wählen"
        close-label="Schließen"
        empty-text="Keine Ausrüstung"
        error-message="Speichern fehlgeschlagen."
        test-id="equipment-row"
      />
    </ui-list-group>
    <p class="field-rows-section__event">
      Letztes Ereignis: {{ lastEvent }}
    </p>
  </div>
</template>

<script>
import { defineComponent, reactive, ref } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { UiTextInput } from '../../src/components/inputs/index.js'
import { UiSelectField } from '../../src/components/navigation/index.js'
import { UiFieldRow, UiListGroup } from '../../src/components/surfaces/index.js'

const categories = [
  { value: 'COMPOUND', label: 'Verbund' },
  { value: 'ISOLATION', label: 'Isolation' },
  { value: 'CARDIO', label: 'Cardio' }
]

const muscles = [
  { value: 'CHEST', label: 'Brust' },
  { value: 'SHOULDERS', label: 'Schultern' },
  { value: 'TRICEPS', label: 'Trizeps' },
  { value: 'BACK', label: 'Rücken' }
]

const equipment = [
  { value: 'NONE', label: 'Keine' },
  { value: 'BARBELL', label: 'Langhantel' },
  { value: 'DUMBBELL', label: 'Kurzhantel' }
]

export default defineComponent({
  name: 'FieldRowsSection',
  title: 'Wertzeilen',
  components: { UiFieldRow, UiListGroup, UiSelectField, UiTextInput },
  setup () {
    const exercise = reactive({
      name: 'Schrägbankdrücken eng',
      category: 'COMPOUND',
      muscleGroups: ['CHEST', 'SHOULDERS', 'TRICEPS'],
      equipment: 'BARBELL'
    })
    const lastEvent = ref('–')

    // The page closes the sheet through the slot after the input committed
    const commitName = (close) => {
      lastEvent.value = 'Name gespeichert'
      close()
    }

    return { icons, categories, muscles, equipment, exercise, lastEvent, commitName }
  }
})
</script>

<style lang="scss">
.field-rows-section__group {
  margin-top: var(--ui-space-large);
}

.field-rows-section__event {
  margin: var(--ui-space-small) var(--ui-space-small) 0;
  font-size: var(--ui-font-text);
}
</style>
