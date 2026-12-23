<template>
  <section data-test="exercise-list">
    <ui-list-group
      v-for="group in groupExercises(exercises, muscleFilter)"
      :key="group.key"
      class="ui-mb-large"
      cards
      :caption="`${t(group.key === 'NONE' ? 'exercises.noMuscleGroup' : `muscleGroups.${group.key}`)} · ${group.exercises.length}`"
      :test-id="`exercise-group-${group.key}`"
    >
      <ui-list-row
        v-for="exercise in group.exercises"
        :key="exercise.id"
        :label="exercise.name"
        :description="exerciseSummary(t, exercise)"
        wrap
        :to="`/exercises/${exercise.id}`"
        :test-id="`exercise-row-${exercise.id}`"
      >
        <template #start>
          <muscle-figure
            :values="muscleValues(exercise.muscleGroups)"
            :test-id="`exercise-row-${exercise.id}-muscles`"
          />
        </template>
        <template #badge>
          <ui-status-badge
            v-if="!exercise.isSystem"
            tone="info"
            :label="t('exercises.own')"
            :data-test="`exercise-row-${exercise.id}-own`"
          />
          <ui-status-badge
            v-if="failedIds.has(exercise.id)"
            tone="negative"
            :label="t('exercises.unsent')"
            :data-test="`exercise-row-${exercise.id}-unsent`"
          />
        </template>
        <template #end>
          <ui-icon-button
            :label="t(exercise.isFavorite ? 'exercises.unfavorite' : 'exercises.favorite')"
            :icon="exercise.isFavorite ? icons.action.favorite : icons.action.favoriteOutline"
            :active="exercise.isFavorite"
            :data-test="`exercise-row-${exercise.id}-favorite`"
            @click.stop.prevent="setFavorite(exercise, !exercise.isFavorite)"
          />
        </template>
      </ui-list-row>
    </ui-list-group>
  </section>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiIconButton, UiListGroup, UiListRow, UiStatusBadge, icons } from '@schwarzentracker/ui-kit'
import { setFavorite } from '../../exercises/exerciseStore.js'
import MuscleFigure from '../display/muscleFigure.vue'
import { exerciseSummary, groupExercises, muscleValues } from './exerciseOptions.js'

// Exercises as cards like the plans, grouped by muscle group
export default defineComponent({
  name: 'ExerciseList',

  components: { MuscleFigure, UiIconButton, UiListGroup, UiListRow, UiStatusBadge },

  props: {
    exercises: { type: Array, required: true },
    // Muscle groups of the filter, they decide the group of an exercise with several muscles
    muscleFilter: { type: Array, required: true },
    // Ids of the exercises with a failed outbox entry
    failedIds: { type: Set, required: true }
  },

  setup () {
    const { t } = useI18n()

    return { t, icons, exerciseSummary, groupExercises, muscleValues, setFavorite }
  }
})
</script>
