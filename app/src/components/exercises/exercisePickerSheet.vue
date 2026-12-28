<template>
  <ui-sheet
    :model-value="modelValue"
    :title="title"
    :close-label="t('exercises.close')"
    test-id="exercise-picker-sheet"
    @update:model-value="$emit('update:modelValue', $event)"
    @hide="$emit('hide')"
  >
    <ui-search-bar
      v-model="search"
      :placeholder="t('exercises.search')"
      test-id="exercise-picker-search"
    />
    <ui-list-group
      v-if="visibleExercises.length > 0"
      test-id="exercise-picker-list"
    >
      <ui-list-row
        v-for="exercise in visibleExercises"
        :key="exercise.id"
        :label="exercise.name"
        :description="exercise.muscleGroups.map(key => t(`muscleGroups.${key}`)).join(', ')"
        wrap
        :icon="icon"
        :test-id="`exercise-picker-row-${exercise.id}`"
        @click="pick(exercise)"
      />
    </ui-list-group>
    <ui-empty-state
      v-else
      :title="t('exercises.noResultsTitle')"
      :description="t('exercises.picker.emptyDescription')"
      :icon="icons.form.search"
      data-test="exercise-picker-empty"
    />
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiEmptyState, UiListGroup, UiListRow, UiSearchBar, UiSheet, icons } from '@schwarzentracker/ui-kit'
import { listExercises } from '../../exercises/exerciseStore.js'
import { matchesSearch } from './exerciseFilters.js'

// Choice of one exercise of the library by name and search terms (plan: add a plan exercise, workout: add an exercise,
// statistics: show an exercise): tapping a row closes the sheet and hands the exercise over with `pick`
export default defineComponent({
  name: 'ExercisePickerSheet',

  components: { UiEmptyState, UiListGroup, UiListRow, UiSearchBar, UiSheet },

  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, required: true },
    // Icon of the rows, it says what a tap does
    icon: { type: String, default: icons.action.add },
    // Ids of exercises that are not offered, e.g. those already in the workout
    excludedIds: { type: Array, default: () => [] }
  },

  emits: ['update:modelValue', 'pick', 'hide'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const exercises = ref([])
    const search = ref('')
    let picked = false

    const visibleExercises = computed(() => exercises.value.filter(exercise =>
      !props.excludedIds.includes(exercise.id) && matchesSearch(exercise, search.value)))

    // The library may have changed since the last opening (new own exercise)
    watch(() => props.modelValue, async (open) => {
      if (open) {
        picked = false
        exercises.value = await listExercises()
      }
    }, { immediate: true })

    // One pick per opening: a double tap hands over one exercise
    const pick = (exercise) => {
      if (picked) {
        return
      }
      picked = true
      emit('update:modelValue', false)
      emit('pick', exercise)
    }

    return { t, icons, search, visibleExercises, pick }
  }
})
</script>
