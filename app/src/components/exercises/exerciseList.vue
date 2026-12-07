<template>
  <ui-list-group test-id="exercise-list">
    <ui-list-row
      v-for="exercise in exercises"
      :key="exercise.id"
      :label="exercise.name"
      :description="exerciseSummary(t, exercise)"
      :to="`/exercises/${exercise.id}`"
      :test-id="`exercise-row-${exercise.id}`"
    >
      <template #badge>
        <ui-status-badge
          v-if="!exercise.isSystem"
          tone="info"
          :dot="false"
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
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiIconButton, UiListGroup, UiListRow, UiStatusBadge, icons } from '@schwarzentracker/ui-kit'
import { setFavorite } from '../../exercises/exerciseStore.js'
import { exerciseSummary } from './exerciseOptions.js'

export default defineComponent({
  name: 'ExerciseList',

  components: { UiIconButton, UiListGroup, UiListRow, UiStatusBadge },

  props: {
    exercises: { type: Array, required: true },
    // Ids of the exercises with a failed outbox entry
    failedIds: { type: Set, required: true }
  },

  setup () {
    const { t } = useI18n()

    return { t, icons, exerciseSummary, setFavorite }
  }
})
</script>
