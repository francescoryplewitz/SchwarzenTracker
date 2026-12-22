<template>
  <ui-sheet
    :model-value="modelValue"
    :title="exercise.name"
    :subtitle="subtitle"
    :close-label="t('workout.details.close')"
    test-id="workout-details"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template
      v-if="rest"
      #header-actions
    >
      <ui-status-badge
        tone="info"
        :icon="icons.tracker.rest"
        :label="`${t(`workout.rest.${rest.kind}`)} ${format.formatDuration(remainingSeconds)}`"
        data-test="workout-details-rest"
      />
    </template>
    <ui-list-group
      v-if="lastSets.length > 0"
      class="ui-mb-large"
    >
      <ui-list-row
        :label="t('workout.details.lastTime')"
        :description="lastText"
        wrap
        :icon="icons.navigation.history"
        :clickable="false"
        test-id="workout-details-last"
      />
    </ui-list-group>
    <ui-card
      :title="t('exercises.detail.muscleGroups')"
      test-id="workout-details-muscles"
    >
      <muscle-map
        :labels="muscleLabels(t)"
        :aria-label="t('exercises.detail.muscleMap')"
        :front-label="t('exercises.detail.front')"
        :back-label="t('exercises.detail.backSide')"
        :values="muscleValues"
        show-legend
      />
    </ui-card>
    <exercise-execution
      :exercise="exercise"
      readonly
    />
    <ui-list-group
      :caption="t('notes.section')"
      test-id="workout-details-notes"
    >
      <ui-list-row
        v-if="latestNote"
        :label="noteDateText(latestNote.createdAt)"
        :description="latestNote.note"
        wrap
        :icon="icons.data.note"
        :clickable="false"
        test-id="workout-details-latest-note"
      />
      <ui-list-row
        v-else
        :label="t('notes.empty')"
        :icon="icons.data.note"
        :clickable="false"
        test-id="workout-details-notes-empty"
      />
      <ui-list-row
        :label="t(latestNote ? 'notes.all' : 'notes.add')"
        :icon="latestNote ? icons.data.list : icons.action.add"
        chevron
        test-id="workout-details-notes-open"
        @click="$emit('notes')"
      />
    </ui-list-group>
    <ui-list-group v-if="exercise.videoUrl">
      <ui-list-row
        :label="t('exercises.detail.video')"
        :icon="icons.action.play"
        test-id="workout-details-video"
        @click="openVideo"
      >
        <template #end>
          <ui-icon :name="icons.action.external" />
        </template>
      </ui-list-row>
    </ui-list-group>
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCard, UiIcon, UiListGroup, UiListRow, UiSheet, UiStatusBadge, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { remainingSeconds, restState } from '../../workouts/restTimer.js'
import { sidesOf } from '../../workouts/workoutMetrics.js'
import { completedSetsOfExercises } from '../../workouts/workoutStore.js'
import MuscleMap from '../display/muscleMap.vue'
import ExerciseExecution from '../exercises/exerciseExecution.vue'
import { noteDateText } from '../exercises/exerciseNoteDate.js'
import { muscleLabels } from '../exercises/exerciseOptions.js'
import { repsText, sideText, weightText } from './workoutFormat.js'

// Sets with the same weight in a row share it: [{ weight, reps: [10, 10, 9] }, ...]
function weightRuns (sets) {
  const runs = []
  for (const set of sets) {
    if (runs.at(-1)?.weight !== set.weight) {
      runs.push({ weight: set.weight, sets: [] })
    }
    runs.at(-1).sets.push(set)
  }
  return runs
}

// Details of an exercise in the running workout (UI-03 V1), read only: "Letztes Mal" (the completed sets of the
// exercise in the last completed workout, hidden without history, #15), the muscle map, the execution steps, the newest
// note (`notes` asks the caller to open the notes sheet above this one) and the video link. A rest of this workout
// shows as a badge with its countdown in the header until it ends (#28).
export default defineComponent({
  name: 'WorkoutExerciseSheet',

  components: { UiCard, UiIcon, UiListGroup, UiListRow, UiSheet, UiStatusBadge, MuscleMap, ExerciseExecution },

  props: {
    modelValue: { type: Boolean, required: true },
    // Exercise record of exerciseStore with its notes
    exercise: { type: Object, required: true },
    workoutId: { type: String, required: true }
  },

  emits: ['update:modelValue', 'notes'],

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()
    const lastSets = ref([])

    // The history is newest workout first; the running workout is not completed, so it never counts
    watch(() => props.exercise, async (exercise) => {
      const history = await completedSetsOfExercises([exercise.id], new Date().toISOString())
      lastSets.value = history.filter(set => set.workoutId === history[0].workoutId)
    }, { immediate: true })

    // Bilateral sets, then each side of the unilateral ones
    const sideParts = computed(() => [null, 'left', 'right']
      .map(side => ({ side, sets: lastSets.value.flatMap(sidesOf).filter(values => values.side === side) }))
      .filter(({ sets }) => sets.length > 0))

    const runsText = sets => weightRuns(sets)
      .map(run => t('workout.details.lastSets', { weight: weightText(format, run.sets[0]), reps: run.sets.map(repsText).join(', ') }))
      .join(' / ')

    // "80 kg × 10, 10, 9 · vor 4 Tagen"; another weight starts a new part: "80 kg × 8 / 82,5 kg × 6, 5"; unilateral sets
    // per side: "L 16 kg × 8, 8 · R 16 kg × 6, 7 · vor 4 Tagen"
    const lastText = computed(() => t('workout.details.lastText', {
      sets: sideParts.value.map(({ side, sets }) => sideText(t, runsText(sets), side)).join(' · '),
      date: noteDateText(lastSets.value[0].completedAt)
    }))

    const subtitle = computed(() => [t(`categories.${props.exercise.category}`), props.exercise.equipment && t(`equipment.${props.exercise.equipment}`)]
      .filter(Boolean).join(' · '))
    // Notes are stored newest first
    const latestNote = computed(() => props.exercise.notes[0])
    const muscleValues = computed(() => Object.fromEntries(props.exercise.muscleGroups.map(key => [key, 1])))
    const rest = computed(() => (restState.value?.workoutId === props.workoutId ? restState.value : null))

    const openVideo = () => window.open(props.exercise.videoUrl, '_blank')

    return {
      t, icons, format, lastSets, lastText, subtitle, latestNote, muscleValues, rest, remainingSeconds, openVideo,
      muscleLabels, noteDateText
    }
  }
})
</script>
