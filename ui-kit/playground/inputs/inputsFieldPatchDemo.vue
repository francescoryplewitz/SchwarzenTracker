<template>
  <div class="inputs-field-patch-demo">
    <ui-text-input
      v-bind="fieldPatch.bind('name')"
      label="Name der Übung"
      test-id="demo-name"
    />
    <ui-number-input
      v-bind="fieldPatch.bind('weight')"
      label="Arbeitsgewicht"
      unit-label="kg"
      :decimals="1"
      test-id="demo-weight"
    />
    <ui-date-input
      v-bind="fieldPatch.bind('startDate')"
      label="Startdatum"
      picker-title="Startdatum wählen"
      done-label="Fertig"
      close-label="Schließen"
      test-id="demo-start"
    />
    <ui-toggle-input
      v-bind="fieldPatch.bind('warmup')"
      label="Aufwärmsätze anzeigen"
      test-id="demo-warmup"
    />
    <ui-toggle-input
      v-model="failNext"
      label="Nächsten Speichervorgang scheitern lassen"
      description="Simuliert 422 mit fieldErrors für das gespeicherte Feld"
      test-id="demo-fail"
    />
    <div class="inputs-field-patch-demo__log ui-num">
      <div
        v-for="(entry, index) in log"
        :key="index"
      >
        {{ entry }}
      </div>
    </div>
  </div>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { UiDateInput, UiNumberInput, UiTextInput, UiToggleInput, useFieldPatch } from '../../src/index.js'
import { rules } from '../../src/validation.js'

const errorTexts = {
  TOO_LONG: 'Der Wert ist zu lang.',
  INTERNAL_ERROR: 'Speichern fehlgeschlagen. Versuch es noch einmal.'
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

export default defineComponent({
  name: 'InputsFieldPatchDemo',
  components: { UiDateInput, UiNumberInput, UiTextInput, UiToggleInput },
  setup () {
    const item = ref({ name: 'Bankdrücken', weight: 80, startDate: '2026-12-01', warmup: false })
    const failNext = ref(false)
    const log = ref([])

    // Fake PATCH: logs the payload, waits like a network call and fails on request
    const patch = async (payload) => {
      log.value.unshift(`PATCH ${JSON.stringify(payload)}`)
      await wait(600)
      if (failNext.value) {
        failNext.value = false
        log.value.unshift('→ 422 VALIDATION_FAILED')
        throw { code: 'VALIDATION_FAILED', fieldErrors: { [Object.keys(payload)[0]]: 'TOO_LONG' } }
      }
      log.value.unshift('→ 200')
    }

    const fieldPatch = useFieldPatch({
      model: item,
      patch,
      rules: {
        name: [rules.required('Bitte gib einen Namen ein.'), rules.maxLength(40, 'Höchstens 40 Zeichen.')],
        weight: [rules.number('Bitte gib eine Zahl ein.'), rules.max(500, 'Höchstens 500 kg.')]
      },
      errorText: code => errorTexts[code] ?? errorTexts.INTERNAL_ERROR
    })

    return { fieldPatch, failNext, log }
  }
})
</script>

<style lang="scss">
.inputs-field-patch-demo {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-4);
  padding: var(--ui-space-4);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
}

.inputs-field-patch-demo__log {
  min-height: 60px;
  max-height: 140px;
  overflow-y: auto;
  padding: var(--ui-space-2) var(--ui-space-3);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-bg);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}
</style>
