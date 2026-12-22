<template>
  <div class="tracker-timer-bar-section">
    <ui-inline-group>
      <ui-action-button
        label="Pause starten"
        tone="secondary"
        @click="startRest"
      />
      <ui-action-button
        label="Mit nächstem Satz"
        tone="secondary"
        @click="startRest('Pause · danach Satz 2 · Bankdrücken')"
      />
      <ui-action-button
        :label="actions ? 'Ohne Aktionen' : 'Mit Aktionen'"
        tone="secondary"
        @click="actions = !actions"
      />
    </ui-inline-group>
    <div class="tracker-timer-bar-section__stage">
      <ui-timer-bar
        v-model:expanded="expanded"
        :duration="duration"
        :paused="paused"
        :rest-remaining-seconds="remaining"
        :rest-total-seconds="total"
        :rest-running="restRunning"
        :next-label="nextLabel"
        pause-label="Pausieren"
        resume-label="Fortsetzen"
        duration-label="Läuft seit"
        rest-label="Pause"
        total-label="von"
        minus-label="−15 s"
        plus-label="+15 s"
        skip-label="Überspringen"
        rest-pause-label="Pause anhalten"
        rest-resume-label="Pause fortsetzen"
        collapse-label="Zuklappen"
        @toggle="paused = !paused"
        @rest-pause="restRunning = false"
        @rest-resume="restRunning = true"
        @adjust="adjust"
        @skip="endRest"
      >
        <template
          v-if="actions"
          #start
        >
          <ui-icon-button
            label="Zurück"
            :icon="icons.navigation.back"
          />
        </template>
        <template
          v-if="actions"
          #action
        >
          <ui-icon-button
            variant="solid"
            label="Satz abhaken"
            :icon="icons.form.check"
          />
        </template>
      </ui-timer-bar>
    </div>
  </div>
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, ref } from 'vue'
import { UiActionButton, UiIconButton } from '../../src/components/actions/index.js'
import { icons } from '../../src/constants/icons.js'
import { UiInlineGroup } from '../../src/components/surfaces/index.js'
import { UiTimerBar } from '../../src/components/tracker/index.js'

const TOTAL = 120

export default defineComponent({
  name: 'TrackerTimerBarSection',
  title: 'Timer-Leiste',
  components: { UiActionButton, UiIconButton, UiInlineGroup, UiTimerBar },
  setup () {
    const elapsed = ref(330)
    const pad = value => String(value).padStart(2, '0')
    const duration = computed(() => `${Math.floor(elapsed.value / 3600)}:${pad(Math.floor(elapsed.value / 60) % 60)}:${pad(elapsed.value % 60)}`)
    const paused = ref(false)
    const total = ref(TOTAL)
    const remaining = ref(null)
    const restRunning = ref(false)
    const expanded = ref(false)
    const nextLabel = ref('')
    const actions = ref(false)

    const startRest = (next) => {
      total.value = TOTAL
      remaining.value = TOTAL
      restRunning.value = true
      nextLabel.value = typeof next === 'string' ? next : ''
    }

    const endRest = () => {
      remaining.value = null
      expanded.value = false
    }

    const adjust = (delta) => {
      remaining.value = Math.max(0, remaining.value + delta)
      total.value = Math.max(total.value, remaining.value)
    }

    const tick = setInterval(() => {
      if (!paused.value) {
        elapsed.value++
      }
      if (restRunning.value && remaining.value !== null) {
        remaining.value === 0 ? endRest() : remaining.value--
      }
    }, 1000)
    onBeforeUnmount(() => clearInterval(tick))

    return { icons, actions, duration, paused, total, remaining, restRunning, expanded, nextLabel, startRest, endRest, adjust }
  }
})
</script>

<style lang="scss">
.tracker-timer-bar-section__stage {
  display: flex;
  justify-content: center;
  margin-top: var(--ui-space-large);
}
</style>
