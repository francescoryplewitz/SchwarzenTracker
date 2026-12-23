<template>
  <ui-app-page :title="t('exercises.title')">
    <template #search>
      <ui-search-bar
        v-model="search"
        :placeholder="t('exercises.search')"
        :filter-label="t('exercises.filters.title')"
        :filter-count="filterLabels.length"
        test-id="exercises-search"
        @filter="filterOpen = true"
      />
    </template>
    <template #actions>
      <ui-icon-button
        :label="t('exercises.create.title')"
        :icon="icons.action.add"
        data-test="exercises-create"
        @click="createOpen = true"
      />
    </template>
    <unsent-notice />
    <ui-list-group
      v-if="filterLabels.length > 0"
      class="ui-mb-large"
      cards
      test-id="exercises-active-filter"
    >
      <ui-list-row
        :label="filterLabels.join(', ')"
        test-id="exercises-filter-row"
        @click="filterOpen = true"
      >
        <template
          v-if="filters.muscleGroups.length > 0"
          #start
        >
          <muscle-figure
            :values="muscleValues(filters.muscleGroups)"
            test-id="exercises-filter-row-muscles"
          />
        </template>
        <template #end>
          <ui-icon-button
            :label="t('exercises.filters.resetAll')"
            :icon="icons.action.close"
            data-test="exercises-filter-clear"
            @click.stop="resetFilters(filters)"
          />
        </template>
      </ui-list-row>
    </ui-list-group>
    <exercise-list
      v-if="visibleExercises.length > 0"
      :exercises="visibleExercises"
      :muscle-filter="filters.muscleGroups"
      :failed-ids="failedIds"
    />
    <ui-empty-state
      v-else-if="exercises.length > 0"
      :title="t('exercises.noResultsTitle')"
      :description="t('exercises.noResultsDescription')"
      :icon="icons.form.search"
      data-test="exercises-no-results"
    >
      <template #action>
        <ui-action-button
          :label="t('exercises.filters.resetAll')"
          tone="secondary"
          data-test="exercises-reset"
          @click="resetAll"
        />
      </template>
    </ui-empty-state>
    <ui-empty-state
      v-else-if="loaded"
      :title="t('exercises.emptyTitle')"
      :description="t('exercises.emptyDescription')"
      :icon="icons.tracker.exercise"
      data-test="exercises-empty"
    />
    <exercise-filter-sheet
      v-model="filterOpen"
      :filters="filters"
    />
    <exercise-create-sheet
      v-model="createOpen"
      @created="openExercise"
    />
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiAppPage, UiEmptyState, UiIconButton, UiListGroup, UiListRow, UiSearchBar, icons } from '@schwarzentracker/ui-kit'
import { failedExerciseIds, listExercises } from '../exercises/exerciseStore.js'
import { lastSyncedAt } from '../offline/sync.js'
import { failedCount } from '../outbox/unsentEntries.js'
import MuscleFigure from '../components/display/muscleFigure.vue'
import UnsentNotice from '../components/unsentNotice.vue'
import ExerciseList from '../components/exercises/exerciseList.vue'
import ExerciseFilterSheet from '../components/exercises/exerciseFilterSheet.vue'
import ExerciseCreateSheet from '../components/exercises/exerciseCreateSheet.vue'
import { muscleValues } from '../components/exercises/exerciseOptions.js'
import { activeFilterLabels, createFilters, matchesFilters, resetFilters } from '../components/exercises/exerciseFilters.js'

export default defineComponent({
  name: 'ExercisesPage',

  components: {
    UiActionButton,
    UiAppPage,
    UiEmptyState,
    UiIconButton,
    UiListGroup,
    UiListRow,
    UiSearchBar,
    MuscleFigure,
    UnsentNotice,
    ExerciseList,
    ExerciseFilterSheet,
    ExerciseCreateSheet
  },

  setup () {
    const { t } = useI18n()
    const router = useRouter()
    const exercises = ref([])
    const failedIds = ref(new Set())
    const loaded = ref(false)
    const search = ref('')
    const filters = reactive(createFilters())
    const filterOpen = ref(false)
    const createOpen = ref(false)

    const visibleExercises = computed(() => exercises.value.filter(exercise => matchesFilters(exercise, filters, search.value)))
    const filterLabels = computed(() => activeFilterLabels(t, filters))

    // A sync brings new server data, a failed or resolved outbox entry changes the badges
    watch([lastSyncedAt, failedCount], async () => {
      exercises.value = await listExercises()
      failedIds.value = await failedExerciseIds()
      loaded.value = true
    }, { immediate: true })

    const resetAll = () => {
      search.value = ''
      resetFilters(filters)
    }

    const openExercise = exercise => router.push(`/exercises/${exercise.id}`)

    return {
      t, icons, exercises, failedIds, loaded, search, filters, filterOpen, createOpen, visibleExercises, filterLabels, muscleValues, resetFilters, resetAll, openExercise
    }
  }
})
</script>
