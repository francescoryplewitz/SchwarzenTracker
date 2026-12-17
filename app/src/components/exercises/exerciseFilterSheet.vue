<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('exercises.filters.title')"
    :close-label="t('exercises.close')"
    test-id="exercise-filter-sheet"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <ui-inline-group
      v-for="group in groups"
      :key="group.section"
      class="ui-mb-large"
      :caption="group.title"
      :test-id="`exercise-filter-group-${group.section}`"
    >
      <ui-choice-chip
        v-for="value in group.values"
        :key="value"
        :label="t(`${group.section}.${value}`)"
        :selected="group.selected.includes(value)"
        :data-test="`exercise-filter-${value}`"
        @update:selected="toggleValue(group.selected, value)"
      />
    </ui-inline-group>
    <ui-toggle-input
      v-model="state.onlyFavorites"
      :label="t('exercises.filters.onlyFavorites')"
      test-id="exercise-filter-favorites"
    />
    <ui-toggle-input
      v-model="state.onlyOwn"
      :label="t('exercises.filters.onlyOwn')"
      test-id="exercise-filter-own"
    />
    <template #footer>
      <ui-action-button
        :label="t('exercises.filters.reset')"
        tone="secondary"
        block
        data-test="exercise-filter-reset"
        @click="resetFilters(state)"
      />
    </template>
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiChoiceChip, UiInlineGroup, UiSheet, UiToggleInput } from '@schwarzentracker/ui-kit'
import { categories, equipments, muscleGroups } from './exerciseOptions.js'
import { resetFilters, toggleValue } from './exerciseFilters.js'

export default defineComponent({
  name: 'ExerciseFilterSheet',

  components: { UiActionButton, UiChoiceChip, UiInlineGroup, UiSheet, UiToggleInput },

  props: {
    modelValue: { type: Boolean, default: false },
    // Filter state of the list page, changed in place so the list follows at once
    filters: { type: Object, required: true }
  },

  emits: ['update:modelValue'],

  setup (props) {
    const { t } = useI18n()
    const state = toRef(props, 'filters')

    const groups = computed(() => [
      { section: 'muscleGroups', title: t('exercises.filters.muscleGroups'), values: muscleGroups, selected: state.value.muscleGroups },
      { section: 'equipment', title: t('exercises.filters.equipment'), values: equipments, selected: state.value.equipment },
      { section: 'categories', title: t('exercises.filters.category'), values: categories, selected: state.value.categories }
    ])

    return { t, state, groups, toggleValue, resetFilters }
  }
})
</script>
