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
import { UiTextInput, UiToggleInput } from '../../src/index.js'
import InputsFieldPatchDemo from '../inputs/inputsFieldPatchDemo.vue'

const groups = [
  {
    caption: 'Normal und Fokus',
    items: [
      { key: 'name', component: UiTextInput, focusStyle: true, props: { label: 'Name der Übung' } },
      { key: 'note', component: UiTextInput, props: { label: 'Notiz', placeholder: 'Mehrzeilig', autogrow: true } },
      { key: 'warmup', component: UiToggleInput, props: { label: 'Aufwärmsätze anzeigen', description: '2 Sätze mit 50 % Gewicht' } }
    ]
  },
  {
    caption: 'Fehler',
    items: [
      { key: 'variant', component: UiTextInput, props: { label: 'Name der Variante', placeholder: 'z. B. Schrägbank', errorMessage: 'Bitte gib einen Namen ein.' } }
    ]
  },
  {
    caption: 'Gesperrt und speichernd',
    items: [
      { key: 'nameDisabled', component: UiTextInput, props: { label: 'Name der Übung', disable: true } },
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
      note: '',
      warmup: true,
      variant: '',
      nameDisabled: 'Bankdrücken',
      warmupDisabled: false
    })

    return { groups, values }
  }
})
</script>

<style lang="scss">
.inputs-section__caption {
  margin: var(--ui-space-large) var(--ui-space-small) var(--ui-space-small);
}

.inputs-section__group {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-large);
  padding: var(--ui-space-large);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
}

// Playground only: shows the focus ring without real focus
.inputs-section__focus .q-field__control {
  border-color: var(--ui-accent);
  box-shadow: 0 0 0 3px var(--ui-accent-soft);
}
</style>
