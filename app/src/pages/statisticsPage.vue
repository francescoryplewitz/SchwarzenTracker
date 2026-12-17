<template>
  <ui-app-page :title="t('statistics.title')">
    <ui-tab-pill
      v-model="tab"
      :items="tabItems"
      test-id="statistics-tab"
    />
    <ui-tab-pill
      v-model="rangeWeeks"
      class="ui-mt-small ui-mb-large"
      :items="rangeItems"
      test-id="statistics-range"
    />
    <template v-if="loaded">
      <statistics-training
        v-if="tab === 'training'"
        :weeks="weeks"
        :workouts="workouts"
        :sets="sets"
      />
      <statistics-exercise
        v-else-if="tab === 'exercises'"
        v-model:exercise-id="exerciseId"
        :sets="sets"
        :exercises="exercises"
        :trained-ids="trainedIds"
      />
      <statistics-muscles
        v-else
        :weeks="weeks"
        :sets="sets"
        :exercises="exercises"
      />
    </template>
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiAppPage, UiTabPill } from '@schwarzentracker/ui-kit'
import { completedSetsSince, completedWorkoutsSince, trainedExerciseIds } from '../workouts/workoutStore.js'
import { listExercises } from '../exercises/exerciseStore.js'
import { weekStarts } from '../statistics/statisticsMetrics.js'
import { lastSyncedAt } from '../offline/sync.js'
import StatisticsTraining from '../components/statistics/statisticsTraining.vue'
import StatisticsExercise from '../components/statistics/statisticsExercise.vue'
import StatisticsMuscles from '../components/statistics/statisticsMuscles.vue'

const ranges = [8, 12, 24]

export default defineComponent({
  name: 'StatisticsPage',

  components: { UiAppPage, UiTabPill, StatisticsTraining, StatisticsExercise, StatisticsMuscles },

  setup () {
    const { t } = useI18n()
    const route = useRoute()
    // "Fortschritt" of an exercise opens its trend (?exercise=<id>); the choices last for the visit
    const tab = ref(route.query.exercise ? 'exercises' : 'training')
    const exerciseId = ref(route.query.exercise ?? null)
    const rangeWeeks = ref(12)
    const weeks = ref([])
    const workouts = ref([])
    const sets = ref([])
    const exercises = ref(new Map())
    const trainedIds = ref([])
    const loaded = ref(false)

    const tabItems = computed(() => ['training', 'exercises', 'muscles'].map(value => ({ value, label: t(`statistics.tabs.${value}`) })))
    const rangeItems = computed(() => ranges.map(value => ({ value, label: t('statistics.range', { n: value }) })))

    // A sync brings new workouts; the range starts at local midnight of its first Monday
    watch([rangeWeeks, lastSyncedAt], async () => {
      // The new weeks go in together with their rows, so the page never mixes two ranges
      const nextWeeks = weekStarts(rangeWeeks.value)
      const since = new Date(`${nextWeeks[0]}T00:00:00`).toISOString()
      const nextWorkouts = await completedWorkoutsSince(since)
      const nextSets = await completedSetsSince(since)
      const nextExercises = new Map((await listExercises()).map(exercise => [exercise.id, exercise]))
      trainedIds.value = await trainedExerciseIds()
      weeks.value = nextWeeks
      workouts.value = nextWorkouts
      sets.value = nextSets
      exercises.value = nextExercises
      loaded.value = true
    }, { immediate: true })

    return { t, tab, exerciseId, rangeWeeks, weeks, workouts, sets, exercises, trainedIds, loaded, tabItems, rangeItems }
  }
})
</script>
