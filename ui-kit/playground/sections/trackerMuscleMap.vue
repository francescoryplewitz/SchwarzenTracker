<template>
  <div class="tracker-muscle-map-section">
    <div class="tracker-muscle-map-section__card">
      <div class="ui-eyebrow">
        Beanspruchte Muskeln
      </div>
      <div class="tracker-muscle-map-section__title">
        Schrägbankdrücken
      </div>
      <ui-muscle-map
        :labels="labels"
        :values="{ CHEST: 1, SHOULDERS: 1, TRICEPS: 1 }"
        aria-label="Beanspruchte Muskeln: Brust, Schultern, Trizeps"
        front-label="Vorne"
        back-label="Hinten"
        show-legend
        test-id="exercise-map"
      />
    </div>

    <div class="tracker-muscle-map-section__card">
      <div class="tracker-muscle-map-section__title">
        Push/Pull Oberkörper · Sätze je Muskel
      </div>
      <ui-muscle-map
        :labels="labels"
        :values="planSets"
        aria-label="Sätze je Muskel im Plan"
        front-label="Vorne"
        back-label="Hinten"
        show-legend
        legend="bars"
        legend-title="Sätze je Muskelgruppe"
        legend-unit-label="Sätze"
        untrained-label="Nicht trainiert"
        test-id="plan-map"
      />
    </div>

    <div class="tracker-muscle-map-section__card">
      <div class="tracker-muscle-map-section__title">
        Muskelgruppe wählen
      </div>
      <ui-muscle-map
        :labels="labels"
        :selected="selected"
        aria-label="Muskelgruppe wählen"
        front-label="Vorne"
        back-label="Hinten"
        interactive
        test-id="pick-map"
        @select="selected = $event"
      />
      <p class="tracker-muscle-map-section__event">
        Ausgewählt: {{ labels[selected] }}
      </p>
    </div>
  </div>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { UiMuscleMap } from '../../src/components/tracker/index.js'

const labels = {
  CHEST: 'Brust',
  BACK: 'Rücken',
  SHOULDERS: 'Schultern',
  BICEPS: 'Bizeps',
  TRICEPS: 'Trizeps',
  FOREARMS: 'Unterarme',
  ABS: 'Bauch',
  OBLIQUES: 'Seitliche Bauchmuskeln',
  QUADS: 'Quadrizeps',
  HAMSTRINGS: 'Beinbeuger',
  GLUTES: 'Gesäß',
  CALVES: 'Waden'
}

const planSets = { CHEST: 12, BACK: 9, SHOULDERS: 6, TRICEPS: 4, BICEPS: 3, ABS: 2 }

export default defineComponent({
  name: 'TrackerMuscleMapSection',
  title: 'Muskel-Diagramm',
  components: { UiMuscleMap },
  setup () {
    return { labels, planSets, selected: ref('BACK') }
  }
})
</script>

<style lang="scss">
.tracker-muscle-map-section__card {
  margin-bottom: var(--ui-space-3);
  padding: var(--ui-space-4);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
  box-shadow: inset 0 0 0 1px var(--ui-line);
}

.tracker-muscle-map-section__title {
  margin-bottom: var(--ui-space-3);
  font-size: var(--ui-font-17);
}

.tracker-muscle-map-section__event {
  margin: var(--ui-space-3) 0 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
  text-align: center;
}
</style>
