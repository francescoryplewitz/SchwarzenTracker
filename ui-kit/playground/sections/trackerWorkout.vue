<template>
  <div class="tracker-workout-section">
    <div class="ui-eyebrow tracker-workout-section__caption">
      Wertfeld · eingetragen, vorbelegt, leer
    </div>
    <div class="tracker-workout-section__row">
      <ui-value-button
        v-for="field in fields"
        :key="field.key"
        :value="field.value"
        unit="kg"
        label="Gewicht"
        :prefilled="field.prefilled"
        @click="field.prefilled = false; log.unshift(`Wertfeld ${field.key}: click`)"
      />
    </div>

    <div class="ui-eyebrow tracker-workout-section__caption">
      Wertfeld groß · ein Satz als Schritt
    </div>
    <div class="tracker-workout-section__row">
      <ui-value-button
        value="60"
        unit="kg"
        label="Gewicht"
        size="large"
        prefilled
        @click="log.unshift('Wertfeld groß Gewicht: click')"
      />
      <ui-value-button
        value="11"
        unit="Wdh."
        label="Wiederholungen"
        size="large"
        @click="log.unshift('Wertfeld groß Wiederholungen: click')"
      />
    </div>

    <div class="ui-eyebrow tracker-workout-section__caption">
      Wertfeld groß, kompakt · mehrere Werte in einer Zeile
    </div>
    <div class="tracker-workout-section__row">
      <ui-value-button
        value="60"
        unit="kg"
        label="Gewicht"
        size="large"
        plain
        compact
        @click="log.unshift('Wertfeld kompakt Gewicht: click')"
      />
      <ui-value-button
        value="11"
        unit="Wdh."
        label="Wiederholungen"
        size="large"
        plain
        compact
        @click="log.unshift('Wertfeld kompakt Wiederholungen: click')"
      />
    </div>

    <div class="ui-eyebrow tracker-workout-section__caption">
      Schrittpunkte · erledigt, aktuell, halb erledigt, offen
    </div>
    <ui-step-dots
      :items="['done', 'current', 'open', 'open']"
      :icon="icons.tracker.rest"
      icon-state="done"
      label="Satz 2 von 4"
    />
    <ui-step-dots
      :items="['open', 'open', 'open']"
      :icon="icons.tracker.rest"
      icon-state="current"
      label="Aufwärmen, danach 3 Sätze"
    />
    <ui-step-dots
      :items="['done', 'done', 'current']"
      label="Satz 3 von 3"
    />
    <ui-step-dots
      :items="['done', 'half', 'open']"
      label="Satz 2 von 3, halb erledigt"
    />

    <div class="ui-eyebrow tracker-workout-section__caption">
      Wertfeld als Anzeige · Legende
    </div>
    <div class="tracker-workout-section__row tracker-workout-section__legend">
      <ui-value-button
        value="80"
        unit="kg"
        static
        prefilled
      />
      vorbelegt
    </div>

    <div class="ui-eyebrow tracker-workout-section__caption">
      Abhaken
    </div>
    <div class="tracker-workout-section__row">
      <ui-check-button
        v-for="(checked, index) in checks"
        :key="index"
        :checked="checked"
        :label="`Satz ${index + 1} abhaken`"
        @toggle="checks[index] = !checked"
      />
    </div>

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
      @confirm="log.unshift('Dialog: confirm')"
    >
      <ui-list-group>
        <ui-list-row
          v-for="open in openSets"
          :key="open.label"
          :label="open.label"
          :description="open.value"
          :clickable="false"
        />
      </ui-list-group>
    </ui-confirm-dialog>
  </div>
</template>

<script>
import { defineComponent, reactive, ref } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { UiActionButton, UiStepDots } from '../../src/components/actions/index.js'
import { UiCheckButton, UiValueButton } from '../../src/components/inputs/index.js'
import { UiConfirmDialog, UiListGroup, UiListRow } from '../../src/components/surfaces/index.js'

export default defineComponent({
  name: 'TrackerWorkoutSection',
  title: 'Workout',
  components: {
    UiActionButton,
    UiCheckButton,
    UiConfirmDialog,
    UiListGroup,
    UiListRow,
    UiStepDots,
    UiValueButton
  },
  setup () {
    const finishOpen = ref(false)
    const log = reactive([])
    const fields = reactive([
      { key: 'entered', value: '80', prefilled: false },
      { key: 'prefilled', value: '82,5', prefilled: true },
      { key: 'empty', value: '–', prefilled: true }
    ])
    const checks = reactive([false, true])
    const openSets = [
      { label: 'Seitheben', value: 'Satz 3' },
      { label: 'Trizeps Pushdown', value: 'Satz 3' }
    ]

    return { icons, finishOpen, log, fields, checks, openSets }
  }
})
</script>

<style lang="scss">
.tracker-workout-section {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-large);
}

.tracker-workout-section__row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-small);
}

.tracker-workout-section__legend {
  align-items: center;
  color: var(--ui-text-muted);
}

.tracker-workout-section__caption {
  margin: var(--ui-space-small) var(--ui-space-small) 0;
}

.tracker-workout-section__log {
  min-height: 24px;
  margin: 0;
  padding: 0 0 0 var(--ui-space-large);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}
</style>
