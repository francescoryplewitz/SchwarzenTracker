<template>
  <template v-if="paused">
    <ui-notice-banner
      tone="warning"
      :title="t('workout.pausedTitle')"
      :description="t('workout.pausedDescription')"
      data-test="workout-paused"
    />
    <ui-inline-group class="ui-mt-large ui-mb-large">
      <ui-action-button
        tone="secondary"
        :icon="icons.status.negative"
        :label="t('workout.cancelShort')"
        data-test="workout-paused-abandon"
        @click="$emit('abandon')"
      />
      <ui-action-button
        :icon="icons.action.play"
        :label="t('workout.resumeShort')"
        data-test="workout-paused-resume"
        @click="$emit('resume')"
      />
    </ui-inline-group>
  </template>
  <workout-guided
    v-if="view === 'guided'"
    :groups="groups"
    :steps="steps"
    :step="currentStep"
    :entered="entered"
    :editable="editable"
    :can-later="laterTarget != null"
    :side="actionSide"
    @edit="openPicker"
    @activate="activate"
    @toggle-side="toggleSet(currentStep.set, $event)"
    @switch-mode="switchMode(currentStep.group)"
    @back="back"
    @forward="forward"
    @details="detailsExercise = currentStep.group.exercise"
    @notes="notesExercise = currentStep.group.exercise"
    @later="later"
    @add-set="addSet(currentStep.group)"
    @remove-set="removeSet(currentStep.set)"
  />
  <workout-overview
    v-else
    v-model:expanded-id="expandedId"
    :groups="groups"
    :steps="steps"
    :current-exercise-id="currentStep?.group.exerciseId"
    :entered="entered"
    :editable="editable"
    @edit="openPicker"
    @toggle="toggleSet"
    @warmup="toggleWarmup"
    @add-set="addSet"
    @switch-mode="switchMode"
    @remove-last-set="removeSet($event.sets.at(-1))"
    @remove-exercise="removeExercise"
    @continue="continueAt"
    @notes="notesExercise = $event.exercise"
    @details="detailsExercise = $event.exercise"
    @reorder="reorder"
    @abandon="$emit('abandon')"
  />

  <ui-number-picker-sheet
    v-if="editing"
    :open="pickerOpen"
    :model-value="editing.set[sideField(editing.side, editing.field)] ?? 0"
    :title="withSide(t, t(`workout.picker.${editing.field}Title`, { number: editing.set.setNumber }), editing.side)"
    :unit-label="unitLabels[editing.field]"
    :hint="t('workout.picker.hint', { exercise: setExerciseName(t, editing.set), ...limits[editing.field], unit: unitLabels[editing.field] })"
    v-bind="limits[editing.field]"
    :done-label="t('workout.picker.done')"
    :close-label="t('workout.picker.close')"
    :direct-input-hint="t('workout.picker.directInput')"
    :integer-label="t('workout.picker.integer')"
    :fraction-label="t('workout.picker.fraction')"
    test-id="workout-picker"
    @update:open="pickerOpen = $event"
    @update:model-value="pickedValue = $event"
    @commit="savePicked"
  />
  <workout-feedback-sheet
    v-if="feedbackExercise"
    :model-value="feedbackExercise != null"
    :exercise="feedbackExercise"
    @update:model-value="feedbackExercise = null"
  />
  <workout-exercise-sheet
    v-if="detailsExercise"
    :model-value="detailsExercise != null"
    :exercise="detailsExercise"
    :workout-id="workout.id"
    @update:model-value="detailsExercise = null"
    @notes="notesExercise = detailsExercise"
  />
  <exercise-notes-sheet
    v-if="notesExercise"
    :model-value="notesExercise != null"
    :exercise="notesExercise"
    @update:model-value="notesExercise = null"
  />
  <exercise-picker-sheet
    v-model="exercisePickerOpen"
    :title="t('workout.actions.addExercise')"
    :excluded-ids="groups.map(group => group.exerciseId)"
    @pick="addExercise"
  />
  <ui-confirm-dialog
    v-if="pending"
    v-model="confirmOpen"
    :title="pending.title"
    :message="pending.message"
    :confirm-label="t('workout.remove.confirm')"
    :cancel-label="t('workout.remove.cancel')"
    :icon="icons.action.delete"
    test-id="workout-remove-dialog"
    @confirm="pending.run()"
  />
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  UiActionButton, UiConfirmDialog, UiInlineGroup, UiNoticeBanner, UiNumberPickerSheet, icons, useUiToast
} from '@schwarzentracker/ui-kit'
import { clearRest, restState, retargetRest, startRest } from '../../workouts/restTimer.js'
import {
  exerciseGroups, isStepDone, leftWeightFields, nextOpenSet, nextOpenStep, setExerciseName, workoutSteps
} from '../../workouts/workoutMetrics.js'
import { WORKOUT_SET_LIMITS, WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import { patchWorkoutExercise, patchWorkoutSet, toggleSetSide } from '../../workouts/workoutStore.js'
import ExerciseNotesSheet from '../exercises/exerciseNotesSheet.vue'
import ExercisePickerSheet from '../exercises/exercisePickerSheet.vue'
import { useActionSide } from './workoutActionSide.js'
import WorkoutExerciseSheet from './workoutExerciseSheet.vue'
import WorkoutFeedbackSheet from './workoutFeedbackSheet.vue'
import { isHalfDone, sideField, withSide } from './workoutFormat.js'
import WorkoutGuided from './workoutGuided.vue'
import WorkoutOverview from './workoutOverview.vue'
import { useWorkoutStructure } from './workoutStructure.js'

// Running or paused workout: state and actions of its two views, the guided view (UI-01 V1, one step at a time) and
// the overview (UI-02 V1, all exercises, always editable); the page keeps the view in the route (`view`).
// A step is the warm-up of an exercise or one set (workoutSteps). The guided view shows the step of currentKey; without
// such a step (behind the last step, after its step was removed) it shows the first open step, and once every set is
// done that the workout can be finished (`finish`, #20). A check moves on to the next open step, the check of the first
// side of a unilateral set stays on it; the main action takes the sides one by one (workoutActionSide.js).
// Weight and reps save on "Fertig" of the picker, the checks save completedAt (#13) and warmupCompletedAt and start
// the rest. Structure changes (sets, exercises, order, "Später machen") live in workoutStructure.js; after a change of
// the order a running set rest leads to the set that is next now (followRest).
// The page owns pause and resume (`resume` of the paused banner), finish, abandon, the badges and the timer bar;
// `rest` tells it to expand or collapse the rest in the bar.
export default defineComponent({
  name: 'WorkoutActive',

  components: {
    UiActionButton,
    UiConfirmDialog,
    UiInlineGroup,
    UiNoticeBanner,
    UiNumberPickerSheet,
    ExerciseNotesSheet,
    ExercisePickerSheet,
    WorkoutExerciseSheet,
    WorkoutFeedbackSheet,
    WorkoutGuided,
    WorkoutOverview
  },

  props: {
    // getWorkout record, mutated through the store
    workout: { type: Object, required: true },
    // 'guided' | 'overview'
    view: { type: String, required: true }
  },

  emits: ['abandon', 'resume', 'rest', 'update:view'],

  setup (props, { emit }) {
    const { t } = useI18n()
    // Values saved in this page session show as entered (isPrefilled in workoutFormat.js)
    const entered = reactive(new Set())
    const editing = ref(null)
    const pickerOpen = ref(false)
    const pickedValue = ref(null)
    const feedbackExercise = ref(null)
    const notesExercise = ref(null)
    const detailsExercise = ref(null)
    const exercisePickerOpen = ref(false)

    const paused = computed(() => props.workout.status === WORKOUT_STATUSES.paused)
    const groups = computed(() => exerciseGroups(props.workout.sets, props.workout.exercises))
    const steps = computed(() => workoutSteps(groups.value))
    // Starts on the first open step, within its exercise on the set with only one side done, and stays on its step when
    // the order changes
    const firstOpen = nextOpenStep(steps.value, null)
    const startStep = steps.value.find(step => step.group === firstOpen?.group && step.kind === 'set' && isHalfDone(step.set)) ?? firstOpen
    const currentKey = ref(startStep?.key ?? null)
    const currentStep = computed(() => steps.value.find(step => step.key === currentKey.value) ?? nextOpenStep(steps.value, null))
    const { actionSide, activate } = useActionSide(currentStep)
    // Exercise that shows its sets in the overview: the current one whenever the overview opens
    const expandedId = ref(currentStep.value?.group.exerciseId ?? null)
    const unitLabels = { weight: t('workout.kg'), reps: t('workout.repsUnit') }

    // A rest names the set it leads to in the timer bar and in the notification at its end
    const restTarget = (nextSet) => {
      const next = { setId: nextSet.id, setNumber: nextSet.setNumber, exerciseName: setExerciseName(t, nextSet) }
      return { next, body: t('restTimer.notificationBody', { number: next.setNumber, exercise: next.exerciseName }) }
    }

    // A set rest leads to the next open set behind its set, the set the guided view moves on to (after a warm-up, if
    // one is due); undefined behind the last open set of the workout
    const nextSetAfter = setId => nextOpenStep(steps.value.filter(step => step.kind === 'set'), setId)?.set

    // The order changed while a set rest of this workout runs: it names the set that is next now. A warm-up rest
    // leads to a set of its own exercise, which no order changes
    const followRest = async () => {
      const rest = restState.value
      const next = rest?.workoutId === props.workout.id && rest.kind === 'set' ? nextSetAfter(rest.setId) : null
      if (next != null && next.id !== rest.next.setId) {
        await retargetRest(restTarget(next))
      }
    }

    const structure = useWorkoutStructure({ props, groups, steps, currentStep, currentKey, expandedId, entered, onOrderChange: followRest })

    // The undo toasts belong to this workout page
    onBeforeUnmount(useUiToast().hide)

    // Called by the page, whose title row holds the button that switches the view
    const setView = (view) => {
      if (view === 'overview') {
        expandedId.value = currentStep.value?.group.exerciseId ?? null
      }
      emit('update:view', view)
    }

    // Back and forward walk all steps without checking; from "all done" back leads to the last step
    const back = () => {
      const index = currentStep.value ? steps.value.indexOf(currentStep.value) : steps.value.length
      currentKey.value = steps.value[index - 1].key
    }

    const forward = () => {
      currentKey.value = steps.value[steps.value.indexOf(currentStep.value) + 1]?.key ?? null
    }

    // "Hier weitermachen": the guided view on the first open step of the exercise, else on its first step
    const continueAt = (group) => {
      const own = steps.value.filter(step => step.group === group)
      currentKey.value = (own.find(step => !isStepDone(step)) ?? own[0]).key
      emit('update:view', 'guided')
    }

    // field: 'weight' | 'reps' of the side ('left' | 'right', null for a bilateral set)
    const openPicker = (set, field, side) => {
      editing.value = { set, field, side }
      pickedValue.value = set[sideField(side, field)] ?? 0
      pickerOpen.value = true
    }
    // "Fertig" confirms the shown value, so it counts as entered also when it stays the prefilled one
    const savePicked = async () => {
      const { set, side } = editing.value
      const field = sideField(side, editing.value.field)
      entered.add(`${set.id}-${field}`)
      if (pickedValue.value !== set[field]) {
        await patchWorkoutSet(set, field === 'weight' ? leftWeightFields(set, pickedValue.value) : { [field]: pickedValue.value })
      }
    }

    const startRestTo = (nextSet, { titleKey, ...rest }) =>
      startRest({ workoutId: props.workout.id, title: t(titleKey), ...restTarget(nextSet), ...rest })

    // The rest starts after every set but the last open one of the workout (#11), not while the workout is paused, and
    // leads to the next open set behind the checked one. After the last open one a rest that still runs ends: it would
    // announce a set that is done
    const startRestAfter = async (set) => {
      if (paused.value) {
        return
      }
      const next = nextSetAfter(set.id)
      if (next == null) {
        await clearRest()
        return
      }
      await startRestTo(next, { kind: 'set', setId: set.id, seconds: set.restSeconds, titleKey: 'restTimer.notificationTitle' })
    }

    // A checked step that was the current one hands over to the next open step, null once every set is done
    const moveOn = (wasCurrent, key) => {
      if (wasCurrent) {
        currentKey.value = nextOpenStep(steps.value, key)?.key ?? null
      }
    }

    // The warm-up shows only while no set of the exercise is started or the warm-up is done, so a check always
    // has a first open set to lead to. The check stores the warm-up and, unless the workout is paused, starts the
    // warm-up rest and expands it (a rest of 0 s does not start and leaves the bar as it is); removing it ends that
    // rest (#12). The bar expands only in the overview: in the guided view the panel would cover the step
    const toggleWarmup = async ({ workoutExercise, sets }) => {
      const key = `warmup-${workoutExercise.id}`
      const wasCurrent = currentStep.value?.key === key
      if (workoutExercise.warmupCompletedAt != null) {
        await patchWorkoutExercise(workoutExercise, { warmupCompletedAt: null })
        if (restState.value?.workoutExerciseId === workoutExercise.id) {
          await clearRest()
        }
        return
      }
      await patchWorkoutExercise(workoutExercise, { warmupCompletedAt: new Date().toISOString() })
      moveOn(wasCurrent, key)
      if (paused.value) {
        return
      }
      await startRestTo(nextOpenSet(sets), {
        kind: 'warmup',
        workoutExerciseId: workoutExercise.id,
        seconds: workoutExercise.warmupRestSeconds,
        titleKey: 'restTimer.warmupNotificationTitle'
      })
      if (restState.value?.workoutExerciseId === workoutExercise.id) {
        emit('rest', props.view === 'overview')
      }
    }

    // A completed set moves on and starts the rest. After the last set of an exercise the feedback sheet opens (#16),
    // the rest keeps running in the timer bar
    const afterCompleted = async (set, wasCurrent) => {
      moveOn(wasCurrent, set.id)
      await startRestAfter(set)
      const group = groups.value.find(item => item.exerciseId === set.exerciseId)
      const exerciseDone = group.sets.every(item => item.completedAt != null)
      if (exerciseDone && group.exercise != null) {
        feedbackExercise.value = group.exercise
      }
      emit('rest', props.view === 'overview' && !exerciseDone)
    }

    // Checks or unchecks a set or one side of it (null for a bilateral set). The first side ends a rest that still
    // runs, it would report its end in the middle of the set; the second side completes the set. Taking back one side of
    // a completed set ends only the rest of this set
    const toggleSet = async (set, side) => {
      const wasCurrent = currentStep.value?.key === set.id
      const wasCompleted = set.completedAt != null
      await (side == null
        ? patchWorkoutSet(set, { completedAt: wasCompleted ? null : new Date().toISOString() })
        : toggleSetSide(set, side))
      if (set.completedAt != null) {
        await afterCompleted(set, wasCurrent)
      } else if (isHalfDone(set) && (!wasCompleted || restState.value?.setId === set.id)) {
        await clearRest()
      }
    }

    // Main action of the guided view, in the timer bar of the page: checks the current step off or removes its check (#21)
    const checkStep = () => {
      const step = currentStep.value
      return step.kind === 'warmup' ? toggleWarmup(step.group) : toggleSet(step.set, actionSide.value)
    }

    // "Übung hinzufügen" of the timer bar of the page
    const pickExercise = () => {
      exercisePickerOpen.value = true
    }

    return {
      t,
      icons,
      entered,
      editing,
      pickerOpen,
      pickedValue,
      feedbackExercise,
      notesExercise,
      detailsExercise,
      exercisePickerOpen,
      pickExercise,
      paused,
      groups,
      steps,
      currentStep,
      actionSide,
      activate,
      expandedId,
      unitLabels,
      limits: WORKOUT_SET_LIMITS,
      ...structure,
      setView,
      back,
      forward,
      continueAt,
      checkStep,
      openPicker,
      savePicked,
      toggleSet,
      toggleWarmup,
      setExerciseName,
      sideField,
      withSide
    }
  }
})
</script>
