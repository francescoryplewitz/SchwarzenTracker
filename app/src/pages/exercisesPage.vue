<template>
  <ui-app-page
    :title="t('exercises.title')"
    :subtitle="t('exercises.count', { shown: visibleExercises.length, total: exercises.length })"
  >
    <template #actions>
      <ui-icon-button
        variant="glass"
        :label="t('exercises.create.title')"
        :icon="icons.action.add"
        data-test="exercises-create"
        @click="createOpen = true"
      />
    </template>
    <unsent-notice />
    <ui-search-bar
      v-model="search"
      :placeholder="t('exercises.search')"
      :filter-label="t('exercises.filters.title')"
      :filter-count="chips.length"
      test-id="exercises-search"
      @filter="filterOpen = true"
    />
    <div
      v-if="chips.length > 0"
      class="row q-gutter-sm"
    >
      <ui-filter-chip
        v-for="chip in chips"
        :key="chip.key"
        :label="chip.label"
        :remove-label="t('exercises.filters.remove', { filter: chip.label })"
        :test-id="`exercises-chip-${chip.key}`"
        @remove="chip.remove"
      />
    </div>
    <exercise-list
      v-if="visibleExercises.length > 0"
      :exercises="visibleExercises"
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
import { UiActionButton, UiAppPage, UiEmptyState, UiFilterChip, UiIconButton, UiSearchBar, icons } from '@schwarzentracker/ui-kit'
import { failedExerciseIds, listExercises } from '../exercises/exerciseStore.js'
import { lastSyncedAt } from '../offline/sync.js'
import { failedCount } from '../outbox/unsentEntries.js'
import UnsentNotice from '../components/unsentNotice.vue'
import ExerciseList from '../components/exercises/exerciseList.vue'
import ExerciseFilterSheet from '../components/exercises/exerciseFilterSheet.vue'
import ExerciseCreateSheet from '../components/exercises/exerciseCreateSheet.vue'
import { activeFilterChips, createFilters, matchesFilters, resetFilters } from '../components/exercises/exerciseFilters.js'

export default defineComponent({
  name: 'ExercisesPage',

  components: {
    UiActionButton,
    UiAppPage,
    UiEmptyState,
    UiFilterChip,
    UiIconButton,
    UiSearchBar,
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
    const chips = computed(() => activeFilterChips(t, filters))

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

    return { t, icons, exercises, failedIds, loaded, search, filters, filterOpen, createOpen, visibleExercises, chips, resetAll, openExercise }
  }
})
</script>
