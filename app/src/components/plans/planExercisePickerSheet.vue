<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('plans.picker.title')"
    :close-label="t('plans.close')"
    test-id="plan-picker-sheet"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <ui-search-bar
      v-model="search"
      :placeholder="t('plans.picker.search')"
      test-id="plan-picker-search"
    />
    <ui-list-group
      v-if="visibleExercises.length > 0"
      test-id="plan-picker-list"
    >
      <ui-list-row
        v-for="exercise in visibleExercises"
        :key="exercise.id"
        :label="exercise.name"
        :description="exercise.muscleGroups.map(key => t(`muscleGroups.${key}`)).join(', ')"
        :icon="icons.action.add"
        :test-id="`plan-picker-row-${exercise.id}`"
        @click="add(exercise)"
      />
    </ui-list-group>
    <ui-empty-state
      v-else
      :title="t('plans.picker.emptyTitle')"
      :description="t('plans.picker.emptyDescription')"
      :icon="icons.form.search"
      data-test="plan-picker-empty"
    />
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiEmptyState, UiListGroup, UiListRow, UiSearchBar, UiSheet, icons } from '@schwarzentracker/ui-kit'
import { listExercises } from '../../exercises/exerciseStore.js'
import { addPlanExercise } from '../../plans/planStore.js'

export default defineComponent({
  name: 'PlanExercisePickerSheet',

  components: { UiEmptyState, UiListGroup, UiListRow, UiSearchBar, UiSheet },

  props: {
    modelValue: { type: Boolean, default: false },
    plan: { type: Object, required: true }
  },

  emits: ['update:modelValue', 'added'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const exercises = ref([])
    const search = ref('')

    const visibleExercises = computed(() => exercises.value.filter(exercise =>
      exercise.name.toLowerCase().includes(search.value.trim().toLowerCase())))

    // The library may have changed since the last opening (new own exercise)
    watch(() => props.modelValue, async (open) => {
      if (open) {
        exercises.value = await listExercises()
      }
    }, { immediate: true })

    let adding = false

    // Adds with the default targets (#19); the caller opens the plan exercise
    const add = async (exercise) => {
      if (adding) {
        return
      }
      adding = true
      const planExercise = await addPlanExercise(props.plan, exercise)
      adding = false
      emit('update:modelValue', false)
      emit('added', planExercise)
    }

    return { t, icons, search, visibleExercises, add }
  }
})
</script>
