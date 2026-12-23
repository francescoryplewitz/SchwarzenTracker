<template>
  <section
    class="workout-step"
    data-test="workout-step"
  >
    <div class="workout-step__head">
      <button
        v-if="step.group.exercise"
        type="button"
        class="workout-step__muscles"
        :aria-label="t('workout.actions.details')"
        data-test="workout-step-details"
        @click="$emit('details')"
      >
        <muscle-map
          compact
          :labels="muscleLabels(t)"
          :aria-label="t('exercises.detail.muscleMap')"
          :front-label="t('exercises.detail.front')"
          :back-label="t('exercises.detail.backSide')"
          :values="muscleValues"
          test-id="workout-step-muscle-map"
        />
      </button>
      <div class="workout-step__exercise">
        <h2
          class="workout-step__title"
          data-test="workout-step-title"
        >
          {{ groupName(t, step.group) }}
        </h2>
        <span
          v-if="step.group.exercise"
          class="workout-step__muted"
          data-test="workout-step-muscles"
        >{{ step.group.exercise.muscleGroups.map(key => t(`muscleGroups.${key}`)).join(' · ') }}{{ unilateral ? ` · ${t('workout.unilateral')}` : '' }}</span>
        <span
          class="workout-step__muted"
          data-test="workout-step-meta"
        >{{ t('workout.exerciseMeta', { rest: format.formatDuration(step.group.sets[0].restSeconds) }, step.group.sets.length) }}</span>
        <span
          v-if="step.group.exercise?.executionFeedback"
          class="workout-step__muted"
          data-test="workout-step-feedback"
        >
          <ui-icon
            :class="`workout-feedback--${step.group.exercise.executionFeedback}`"
            :name="feedbackIcons[step.group.exercise.executionFeedback]"
          />
          {{ t('workout.feedback.last', { feedback: t(`workout.feedback.${step.group.exercise.executionFeedback}`) }) }}
        </span>
      </div>
      <ui-action-menu
        v-if="menuActions.length > 0"
        class="workout-step__menu"
        :label="t('workout.actions.more')"
        :actions="menuActions"
        test-id="workout-step-menu"
        @select="select"
      />
    </div>
    <div class="workout-step__body ui-mt-large">
      <ui-step-dots
        class="ui-mt-large"
        :items="stepDots(step)"
        :label="dotsLabel(t, title, step.group.sets)"
        :icon="warmupStep && icons.tracker.rest"
        :icon-state="warmupState"
        test-id="workout-step-dots"
      />
      <div class="workout-step__swipe ui-mt-small">
        <ui-icon
          v-if="canStepBack(steps, step)"
          class="workout-step__swipe-hint"
          :name="icons.navigation.chevronLeft"
          data-test="workout-step-swipe-back"
        />
        <div
          class="workout-step__title workout-step__title--center workout-step__swipe-title"
          data-test="workout-step-heading"
        >
          {{ title }}
        </div>
        <ui-icon
          class="workout-step__swipe-hint workout-step__swipe-hint--forward"
          :name="icons.navigation.chevronRight"
          data-test="workout-step-swipe-forward"
        />
      </div>
      <div
        class="workout-step__muted workout-step__muted--center"
        data-test="workout-step-target"
      >
        {{ target }}
      </div>
      <workout-step-sides
        v-if="step.set?.unilateral"
        class="ui-mt-large ui-mb-large"
        :set="step.set"
        :side="side"
        :entered="entered"
        @edit="(field, side) => $emit('edit', step.set, field, side)"
        @activate="$emit('activate', $event)"
        @toggle="$emit('toggle-side', $event)"
      />
      <div
        v-else-if="step.kind === 'set'"
        class="workout-step__values ui-mt-large ui-mb-large"
      >
        <span class="workout-step__muted workout-step__muted--center">{{ t('workout.weight') }}</span>
        <span class="workout-step__muted workout-step__muted--center workout-step__label--reps">{{ t('workout.reps') }}</span>
        <ui-value-button
          size="large"
          plain
          :value="weightText(format, step.set)"
          :unit="t('workout.kg')"
          :label="t('workout.weight')"
          :prefilled="isPrefilled(entered, step.set, sidesOf(step.set)[0], 'weight')"
          test-id="workout-step-weight"
          @click="$emit('edit', step.set, 'weight', null)"
        />
        <span
          class="workout-step__muted"
          aria-hidden="true"
        >×</span>
        <ui-value-button
          size="large"
          plain
          :value="repsText(step.set)"
          :unit="t('workout.repsUnit')"
          :label="t('workout.reps')"
          :prefilled="isPrefilled(entered, step.set, sidesOf(step.set)[0], 'reps')"
          test-id="workout-step-reps"
          @click="$emit('edit', step.set, 'reps', null)"
        />
      </div>
      <div
        v-else
        class="workout-step__muted workout-step__muted--center ui-mt-large ui-mb-large"
        data-test="workout-step-hint"
      >
        {{ t('workout.guided.warmupHint') }}
      </div>
    </div>
    <div class="workout-step__next">
      <span class="workout-step__muted">{{ t('workout.guided.next') }}</span>
      <span
        class="workout-step__next-text"
        data-test="workout-step-next"
      >{{ nextStepText(t, format, step, next, side) }}</span>
    </div>
    <button
      v-if="step.group.exercise"
      type="button"
      class="workout-step__note"
      data-test="workout-step-note"
      @click="$emit('notes')"
    >
      <span class="workout-step__muted">{{ latestNote ? t('workout.guided.note', { date: noteDateText(latestNote.createdAt) }) : t('notes.section') }}</span>
      <span
        class="workout-step__note-text"
        :class="{ 'workout-step__muted': !latestNote }"
        data-test="workout-step-note-text"
      >{{ latestNote ? latestNote.note : t('notes.add') }}</span>
    </button>
  </section>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionMenu, UiIcon, UiStepDots, UiValueButton, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { canAddSet, canStepBack, isStepDone, nextOpenStep, sidesOf } from '../../workouts/workoutMetrics.js'
import MuscleMap from '../display/muscleMap.vue'
import { noteDateText } from '../exercises/exerciseNoteDate.js'
import { muscleLabels } from '../exercises/exerciseOptions.js'
import {
  dotsLabel, feedbackIcons, groupName, isGroupUnilateral, isPrefilled, nextStepText, repsText, stepDots, switchActions, targetLine, weightText
} from './workoutFormat.js'
import WorkoutStepSides from './workoutStepSides.vue'

// The one step of the guided view, flat on the page (UI-04 V1 "Übung als Kopf"): the exercise as head in title size
// with a small muscle figure that opens the exercise details, its muscles, sets and rest, the execution feedback
// stored at the exercise (the last one given, there is no history) and the menu; below a
// hairline the sets of the exercise as dots (the warm-up as icon before them while it is a step), the step in title
// size between quiet arrows that hint at swiping to the previous and next step (no buttons; the left one is missing
// on the first step), its target, weight and reps as large values without a frame (UI-05 V1; a warm-up shows a hint instead) and, below a second
// hairline, "Danach" with the step that follows the check, and below a third the latest note of the exercise (three
// lines at most; a tap opens the notes sheet, also to add the first one). An exercise that is gone has no figure, no
// muscles and no note.
// A unilateral set shows its two sides instead (workoutStepSides.vue), the head then adds "einseitig".
// Menu: "Später machen" (only while another exercise has open sets, #17), "Einseitig/Beidseitig trainieren" (switchTarget), "Satz hinzufügen" (up to the highest set
// number) and "Satz N entfernen" (not on the warm-up and not for the only set of the exercise, #16). A workout that is
// not editable (started before workout exercises were stored) has no menu.
export default defineComponent({
  name: 'WorkoutStep',

  components: { UiActionMenu, UiIcon, UiStepDots, UiValueButton, MuscleMap, WorkoutStepSides },

  props: {
    // Step of workoutSteps: { key, kind: 'warmup' | 'set', group, set? }
    step: { type: Object, required: true },
    steps: { type: Array, required: true },
    // Set of "<setId>-<field>" saved in this page session (isPrefilled)
    entered: { type: Set, required: true },
    // Sets can be added and removed (useWorkoutStructure)
    editable: { type: Boolean, required: true },
    canLater: { type: Boolean, required: true },
    // Side the main action checks or unchecks, null without sides
    side: { type: String, default: null }
  },

  emits: ['edit', 'activate', 'toggle-side', 'switch-mode', 'details', 'notes', 'later', 'add-set', 'remove-set'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const format = useUiFormat()

    const muscleValues = computed(() => Object.fromEntries(props.step.group.exercise.muscleGroups.map(key => [key, 1])))
    const unilateral = computed(() => (props.step.set ? props.step.set.unilateral : isGroupUnilateral(props.step.group)))
    // Warm-up step of the exercise, undefined once it is no step (workoutSteps)
    const warmupStep = computed(() => props.steps.find(step => step.kind === 'warmup' && step.group === props.step.group))
    const warmupState = computed(() => {
      if (warmupStep.value === props.step) {
        return 'current'
      }
      return warmupStep.value && isStepDone(warmupStep.value) ? 'done' : 'open'
    })
    const title = computed(() => (props.step.kind === 'warmup'
      ? t('workout.warmup.label')
      : t('workout.guided.set', { number: props.step.set.setNumber, total: props.step.group.sets.length })))
    const target = computed(() => (props.step.kind === 'warmup'
      ? t('workout.guided.warmupMeta', { time: format.formatDuration(props.step.group.workoutExercise.warmupRestSeconds) })
      : t('workout.guided.target', { target: targetLine(t, format, props.step.set) })))
    // The step that follows the check; the step itself is the last open one
    const next = computed(() => {
      const found = nextOpenStep(props.steps, props.step.key)
      return found === props.step ? null : found
    })

    const menuActions = computed(() => [
      ...(props.canLater ? [{ key: 'later', label: t('workout.actions.later'), icon: icons.action.skip }] : []),
      ...(props.editable ? switchActions(t, props.step.group) : []),
      ...(props.editable && canAddSet(props.step.group) ? [{ key: 'add-set', label: t('workout.actions.addSet'), icon: icons.action.add }] : []),
      ...(props.editable && props.step.kind === 'set' && props.step.group.sets.length > 1
        ? [{ key: 'remove-set', label: t('workout.actions.removeSet', { number: props.step.set.setNumber }), icon: icons.action.delete, tone: 'negative' }]
        : [])
    ])

    // Notes are stored newest first
    const latestNote = computed(() => props.step.group.exercise.notes[0])

    const select = key => emit(key)

    return {
      t, icons, format, muscleValues, unilateral, warmupStep, warmupState, title, target, next, menuActions, latestNote, select,
      canStepBack, dotsLabel, feedbackIcons, groupName, isPrefilled, muscleLabels, nextStepText, noteDateText, repsText, sidesOf, stepDots, weightText
    }
  }
})
</script>

<style lang="scss">
// Figure, exercise and menu; the menu stays at the top when the name wraps
.workout-step__head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--ui-space-large);
  font-family: var(--ui-font-family);
}

.workout-step__muscles {
  grid-column: 1;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}

.workout-step__exercise {
  display: flex;
  grid-column: 2;
  flex-direction: column;
  min-width: 0;
}

.workout-step__menu {
  grid-column: 3;
  align-self: start;
}

.workout-step__title {
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-title);
  font-weight: var(--ui-weight-regular);
  line-height: 1.2;
}

.workout-feedback--POSITIVE {
  color: var(--ui-positive);
}

.workout-feedback--NEGATIVE {
  color: var(--ui-warning);
}

.workout-step__title--center,
.workout-step__muted--center {
  text-align: center;
}

.workout-step__muted {
  color: var(--ui-text-muted);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

// Hairlines instead of a card: above the step, above "Danach" and above the note
.workout-step__body,
.workout-step__next,
.workout-step__note {
  border-top: 1px solid var(--ui-line);
}

// The step title between the two swipe hints at the page edges
.workout-step__swipe {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) 22px;
  align-items: center;
}

.workout-step__swipe-title {
  grid-column: 2;
}

.workout-step__swipe-hint {
  color: var(--ui-text-muted);
  font-size: 22px;
  opacity: 0.7;
}

.workout-step__swipe-hint--forward {
  grid-column: 3;
}

// Labels above the two values, the "×" between the values
.workout-step__values {
  display: grid;
  grid-template-columns: auto auto auto;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-small) var(--ui-space-large);
}

.workout-step__label--reps {
  grid-column: 3;
}

.workout-step__next {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-small);
  min-height: var(--ui-touch-min);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.workout-step__note {
  display: flex;
  flex-direction: column;
  gap: calc(var(--ui-space-small) / 2);
  width: 100%;
  padding: var(--ui-space-small) 0;
  border-right: 0;
  border-bottom: 0;
  border-left: 0;
  background: none;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  text-align: left;
  cursor: pointer;
}

.workout-step__note-text {
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.workout-step__next-text {
  min-width: 0;
  overflow: hidden;
  color: var(--ui-text);
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
