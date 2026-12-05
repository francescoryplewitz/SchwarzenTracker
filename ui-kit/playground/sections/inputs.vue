<template>
  <div class="inputs-section">
    <div
      v-for="group in groups"
      :key="group.caption"
    >
      <div class="ui-eyebrow inputs-section__caption">
        {{ group.caption }}
      </div>
      <div class="inputs-section__group">
        <component
          :is="item.component"
          v-for="item in group.items"
          :key="item.key"
          v-model="values[item.key]"
          :class="{ 'inputs-section__focus': item.focusStyle }"
          v-bind="item.props"
        />
      </div>
    </div>

    <div class="ui-eyebrow inputs-section__caption">
      Live: useFieldPatch
    </div>
    <inputs-field-patch-demo />
  </div>
</template>

<script>
import { defineComponent, reactive } from 'vue'
import { UiCheckboxInput, UiDateInput, UiNumberInput, UiTextInput, UiToggleInput } from '../../src/index.js'
import InputsFieldPatchDemo from '../inputs/inputsFieldPatchDemo.vue'

const dateTexts = { pickerTitle: 'Startdatum wählen', doneLabel: 'Fertig', closeLabel: 'Schließen' }

const groups = [
  {
    caption: 'Normal und Fokus',
    items: [
      { key: 'name', component: UiTextInput, focusStyle: true, props: { label: 'Name der Übung' } },
      { key: 'weight', component: UiNumberInput, props: { label: 'Arbeitsgewicht', unitLabel: 'kg', decimals: 1 } },
      { key: 'start', component: UiDateInput, props: { label: 'Startdatum', ...dateTexts } },
      { key: 'note', component: UiTextInput, props: { label: 'Notiz', placeholder: 'Mehrzeilig', autogrow: true } },
      { key: 'favorite', component: UiCheckboxInput, props: { label: 'Als Favorit markieren', description: 'Die Übung erscheint oben in deiner Auswahl beim Planen.' } },
      { key: 'warmup', component: UiToggleInput, props: { label: 'Aufwärmsätze anzeigen', description: '2 Sätze mit 50 % Gewicht' } }
    ]
  },
  {
    caption: 'Fehler',
    items: [
      { key: 'variant', component: UiTextInput, props: { label: 'Name der Variante', placeholder: 'z. B. Schrägbank', errorMessage: 'Bitte gib einen Namen ein.' } },
      { key: 'weightError', component: UiNumberInput, props: { label: 'Gewicht', unitLabel: 'kg', errorMessage: 'Gewicht muss zwischen 0 und 500 kg liegen.' } },
      { key: 'terms', component: UiCheckboxInput, props: { label: 'Hinweise gelesen', errorMessage: 'Bitte bestätige die Hinweise.' } }
    ]
  },
  {
    caption: 'Gesperrt und speichernd',
    items: [
      { key: 'nameDisabled', component: UiTextInput, props: { label: 'Name der Übung', disable: true } },
      { key: 'weightPending', component: UiNumberInput, props: { label: 'Arbeitsgewicht', unitLabel: 'kg', pending: true } },
      { key: 'startDisabled', component: UiDateInput, props: { label: 'Startdatum', disable: true, ...dateTexts } },
      { key: 'favoriteDisabled', component: UiCheckboxInput, props: { label: 'Als Favorit markieren', disable: true } },
      { key: 'warmupDisabled', component: UiToggleInput, props: { label: 'Aufwärmsätze anzeigen', disable: true } }
    ]
  }
]

export default defineComponent({
  name: 'InputsSection',
  title: 'Eingaben',
  components: { InputsFieldPatchDemo },
  setup () {
    const values = reactive({
      name: 'Bankdrücken eng',
      weight: 82.5,
      start: '2026-12-05',
      note: '',
      favorite: true,
      warmup: true,
      variant: '',
      weightError: 650,
      terms: false,
      nameDisabled: 'Bankdrücken',
      weightPending: 80,
      startDisabled: '2026-12-01',
      favoriteDisabled: true,
      warmupDisabled: false
    })

    return { groups, values }
  }
})
</script>

<style lang="scss">
.inputs-section__caption {
  margin: var(--ui-space-6) var(--ui-space-1) 10px;
}

.inputs-section__group {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-4);
  padding: var(--ui-space-4);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
}

// Playground only: shows the focus ring without real focus
.inputs-section__focus .q-field__control {
  border-color: var(--ui-accent);
  box-shadow: 0 0 0 3px var(--ui-accent-soft);
}
</style>
