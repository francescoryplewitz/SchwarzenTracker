<template>
  <div class="tracker-rest-timer-section">
    <div class="ui-eyebrow tracker-rest-timer-section__caption">
      Timer
    </div>
    <ui-rest-timer
      :remaining-seconds="remaining"
      :total-seconds="total"
      :running="running"
      :expanded="expanded"
      label="Pause"
      total-label="von"
      minus-label="−15 s"
      plus-label="+15 s"
      skip-label="Überspringen"
      pause-label="Pausieren"
      resume-label="Fortsetzen"
      collapse-label="Zuklappen"
      @update:expanded="expanded = $event"
      @pause="running = false"
      @resume="running = true"
      @adjust="adjust"
      @skip="restart"
    />
    <div class="tracker-rest-timer-section__event">
      Letztes Ereignis: {{ lastEvent }}
    </div>
  </div>
</template>

<script>
import { defineComponent, onBeforeUnmount, ref } from 'vue'
import { UiRestTimer } from '../../src/components/tracker/index.js'

const TOTAL = 120

export default defineComponent({
  name: 'TrackerRestTimerSection',
  title: 'Pause',
  components: { UiRestTimer },
  setup () {
    const total = ref(TOTAL)
    const remaining = ref(84)
    const running = ref(true)
    const lastEvent = ref('–')
    const expanded = ref(true)

    const restart = () => {
      total.value = TOTAL
      remaining.value = TOTAL
      running.value = true
      lastEvent.value = 'Übersprungen'
    }

    const adjust = (delta) => {
      remaining.value = Math.max(0, remaining.value + delta)
      total.value = Math.max(total.value, remaining.value)
      lastEvent.value = `Anpassen ${delta} s`
    }

    const tick = setInterval(() => {
      if (running.value && remaining.value > 0) {
        remaining.value--
      }
    }, 1000)
    onBeforeUnmount(() => clearInterval(tick))

    return { total, remaining, running, expanded, lastEvent, restart, adjust }
  }
})
</script>

<style lang="scss">
.tracker-rest-timer-section__caption {
  margin: var(--ui-space-large) var(--ui-space-small) var(--ui-space-small);
}

.tracker-rest-timer-section__event {
  margin: var(--ui-space-small) var(--ui-space-small) 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  text-align: center;
}
</style>
