<template>
  <div class="inputs-field-patch-demo">
    <ui-text-input
      v-bind="fieldPatch.bind('name')"
      label="Name der Übung"
      test-id="demo-name"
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
import { UiTextInput, UiToggleInput, useFieldPatch } from '../../src/index.js'
import { rules } from '../../src/validation.js'

const errorTexts = {
  TOO_LONG: 'Der Wert ist zu lang.',
  INTERNAL_ERROR: 'Speichern fehlgeschlagen. Versuch es noch einmal.'
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

export default defineComponent({
  name: 'InputsFieldPatchDemo',
  components: { UiTextInput, UiToggleInput },
  setup () {
    const item = ref({ name: 'Bankdrücken', warmup: false })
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
        name: [rules.required('Bitte gib einen Namen ein.'), rules.maxLength(40, 'Höchstens 40 Zeichen.')]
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
  gap: var(--ui-space-large);
  padding: var(--ui-space-large);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
}

.inputs-field-patch-demo__log {
  min-height: 60px;
  max-height: 140px;
  overflow-y: auto;
  padding: var(--ui-space-small) var(--ui-space-small);
  border-radius: var(--ui-radius);
  background: var(--ui-bg);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}
</style>
