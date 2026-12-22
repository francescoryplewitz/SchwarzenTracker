<template>
  <muscle-map
    class="muscle-figure"
    mini
    :labels="labels"
    :aria-label="names || t('plans.detail.untrained')"
    :front-label="t('plans.detail.front')"
    :back-label="t('plans.detail.backSide')"
    :values="values"
    :test-id="testId"
  />
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { muscleGroups, muscleLabels } from '../exercises/exerciseOptions.js'
import MuscleMap from './muscleMap.vue'

// Mini muscle figure of a plan or workout for the start slot of a UiListRow; it reads out the trained muscle groups
export default defineComponent({
  name: 'MuscleFigure',

  components: { MuscleMap },

  props: {
    // Muscle group → number of sets
    values: { type: Object, required: true },
    testId: { type: String, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const labels = computed(() => muscleLabels(t))
    const names = computed(() => muscleGroups.filter(key => props.values[key] > 0).map(key => labels.value[key]).join(', '))

    return { t, labels, names }
  }
})
</script>

<style lang="scss">
// The figure is higher than the row, so it brings its own distance to the edge of the card
.muscle-figure {
  flex: none;
  margin: var(--ui-space-small) 0;
}
</style>
