<template>
  <ui-app-page :title="t('statistics.title')">
    <template #actions>
      <ui-icon-button
        v-if="loaded && tab === 'exercises'"
        :label="t('statistics.exercises.search')"
        :icon="icons.form.search"
        data-test="statistics-exercises-search"
        @click="searchOpen = true"
      />
      <ui-action-menu
        v-if="loaded"
        :label="t('statistics.period.title')"
        :trigger-label="periodText"
        :actions="periodActions"
        :selected="selection.preset"
        test-id="statistics-period"
        @select="selectPreset"
      />
    </template>
    <ui-tab-pill
      v-model="tab"
      class="ui-mb-small"
      :items="tabItems"
      test-id="statistics-tab"
    />
    <template v-if="loaded">
      <ui-empty-state
        v-if="workouts.length === 0"
        :title="t('statistics.emptyTitle')"
        :description="t('statistics.emptyDescription')"
        :icon="icons.tracker.workout"
        data-test="statistics-empty"
      />
      <statistics-training
        v-else-if="tab === 'training'"
        :period="period"
        :workouts="workouts"
        :sets="sets"
      />
      <statistics-exercises
        v-else-if="tab === 'exercises'"
        v-model:exercise-id="exerciseId"
        v-model:sort="exerciseSort"
        :sets="sets"
        :exercises="exercises"
        @open="openExercise"
      />
      <statistics-muscles
        v-else
        :period="period"
        :sets="sets"
        :exercises="exercises"
      />
      <ui-date-range-sheet
        v-model="calendarOpen"
        :from="period.from"
        :to="period.to"
        :min="trainedDays[0] ?? today"
        :max="today"
        :marked-dates="trainedDays"
        :title="t('statistics.period.custom')"
        :from-label="t('statistics.period.from')"
        :to-label="t('statistics.period.to')"
        :done-label="t('statistics.period.done')"
        :close-label="t('statistics.period.close')"
        :previous-label="t('statistics.period.previousMonth')"
        :next-label="t('statistics.period.nextMonth')"
        test-id="statistics-calendar"
        @select="selection = { preset: 'custom', ...$event }"
      />
      <exercise-picker-sheet
        v-model="searchOpen"
        :title="t('statistics.exercises.search')"
        :icon="icons.navigation.statistics"
        :excluded-ids="untrainedIds"
        @pick="showExercise"
      />
    </template>
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiActionMenu, UiAppPage, UiDateRangeSheet, UiEmptyState, UiIconButton, UiTabPill, icons } from '@schwarzentracker/ui-kit'
import { completedSetsBetween, completedWorkoutTimes, completedWorkoutsBetween, trainedExerciseIds } from '../workouts/workoutStore.js'
import { listExercises } from '../exercises/exerciseStore.js'
import { dayOf, presetPeriod, timeRange } from '../statistics/statisticsPeriod.js'
import { lastSyncedAt } from '../offline/sync.js'
import { rangeText } from '../components/statistics/statisticsFormat.js'
import ExercisePickerSheet from '../components/exercises/exercisePickerSheet.vue'
import StatisticsTraining from '../components/statistics/statisticsTraining.vue'
import StatisticsExercises from '../components/statistics/statisticsExercises.vue'
import StatisticsMuscles from '../components/statistics/statisticsMuscles.vue'

const presets = ['month', 'quarter', 'year', 'all']

export default defineComponent({
  name: 'StatisticsPage',

  components: { ExercisePickerSheet, UiActionMenu, UiAppPage, UiDateRangeSheet, UiEmptyState, UiIconButton, UiTabPill, StatisticsTraining, StatisticsExercises, StatisticsMuscles },

  setup () {
    const { t } = useI18n()
    const router = useRouter()
    // "Fortschritt" of an exercise opens its trend (?exercise=<id>); the choices last for the visit, openExercise adds them
    // to the query for the way back
    const { exercise = null, sort = 'workouts', ...leftSelection } = useRoute().query
    const tab = ref(exercise ? 'exercises' : 'training')
    const exerciseId = ref(exercise)
    const exerciseSort = ref(sort)
    // { preset } or { preset: 'custom', from, to }
    const selection = ref({ preset: 'quarter', ...leftSelection })
    const calendarOpen = ref(false)
    const searchOpen = ref(false)
    const period = ref(null)
    const today = ref(null)
    // Local days with a completed workout, oldest first
    const trainedDays = ref([])
    const workouts = ref([])
    const sets = ref([])
    const exercises = ref(new Map())
    // Exercises without a completed set at any time, the search leaves them out
    const untrainedIds = ref([])
    const loaded = ref(false)

    const tabItems = computed(() => ['training', 'exercises', 'muscles'].map(value => ({ value, label: t(`statistics.tabs.${value}`) })))
    const periodActions = computed(() => [
      ...presets.map(key => ({ key, label: t(`statistics.period.${key}`) })),
      { key: 'custom', label: t('statistics.period.custom'), icon: icons.form.date }
    ])
    const periodText = computed(() => (selection.value.preset === 'custom' ? rangeText(period.value, today.value) : t(`statistics.period.short.${selection.value.preset}`)))

    const selectPreset = (preset) => {
      if (preset === 'custom') {
        calendarOpen.value = true
        return
      }
      selection.value = { preset }
    }

    // An exercise of the search that was not trained in the period shows with the whole history
    const showExercise = ({ id }) => {
      exerciseId.value = id
      if (!sets.value.some(set => set.exerciseId === id)) {
        selection.value = { preset: 'all' }
      }
    }

    // Back from the exercise returns to the same view
    const openExercise = async (id) => {
      await router.replace({ query: { exercise: id, sort: exerciseSort.value, ...selection.value } })
      router.push(`/exercises/${id}`)
    }

    // A sync brings new workouts, a preset moves on with the day
    watch([selection, lastSyncedAt], async () => {
      const now = new Date()
      const days = (await completedWorkoutTimes()).map(dayOf)
      const { preset, from, to } = selection.value
      const nextPeriod = preset === 'custom' ? { from, to } : presetPeriod(preset, now, days[0] ?? dayOf(now))
      const { since, before } = timeRange(nextPeriod)
      const nextWorkouts = await completedWorkoutsBetween(since, before)
      const nextSets = await completedSetsBetween(since, before)
      const trainedIds = await trainedExerciseIds()
      const nextExercises = new Map((await listExercises()).map(exercise => [exercise.id, exercise]))
      // An exercise opened from its page may have been trained only before the first period
      if (!loaded.value && exerciseId.value && preset !== 'all' && !nextSets.some(set => set.exerciseId === exerciseId.value)) {
        selection.value = { preset: 'all' }
        return
      }
      // The new period goes in together with its rows, so the page never mixes two periods
      today.value = dayOf(now)
      trainedDays.value = days
      period.value = nextPeriod
      workouts.value = nextWorkouts
      sets.value = nextSets
      exercises.value = nextExercises
      untrainedIds.value = [...nextExercises.keys()].filter(id => !trainedIds.includes(id))
      loaded.value = true
    }, { immediate: true })

    return {
      t,
      icons,
      tab,
      exerciseId,
      exerciseSort,
      selection,
      calendarOpen,
      searchOpen,
      period,
      today,
      trainedDays,
      workouts,
      sets,
      exercises,
      untrainedIds,
      loaded,
      tabItems,
      periodActions,
      periodText,
      selectPreset,
      showExercise,
      openExercise
    }
  }
})
</script>

<style lang="scss">
// Explanation below the last card of a tab
.statistics-note {
  margin: 0;
  padding: var(--ui-space-small) var(--ui-space-large);
  color: var(--ui-text-muted);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}
</style>
