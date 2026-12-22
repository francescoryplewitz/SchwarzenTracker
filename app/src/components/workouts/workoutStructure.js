// Structure changes of the running workout for workoutActive.vue: add and remove sets and exercises, reorder the
// exercises, "Später machen" and the switch between bilateral and unilateral sets. The plan is only the basis (#4): everything here changes the workout alone, through
// the store (workout.sets and workout.exercises are mutated, groups and steps follow as computeds).
//
// useWorkoutStructure({ props, groups, steps, currentStep, currentKey, expandedId, entered, onOrderChange }) → {
//   editable          computed: the structure can be changed (sets and exercises added and removed, exercises sorted,
//                     "Später machen"). A workout started before workout exercises were stored has none and keeps its
//                     structure: the callers offer none of these actions there
//   laterTarget       computed: the next exercise with open sets after the current one (then the earlier ones), null
//                     without one: "Später machen" is not offered (#17)
//   pending           ref: question of the confirm dialog { title, message, run } before something checked is removed
//   confirmOpen       ref: the dialog is open
//   addSet(group)
//   removeSet(set)    any set but the only one of its exercise (#16, the caller does not offer that); a checked set,
//                     also one with only one side done, asks first. The guided view then shows the set that took its place, else the next open step
//   removeExercise(group)
//                     any exercise but the only one (#9, the caller does not offer that); asks first when it has
//                     checked sets (#8)
//   addExercise(exercise)
//                     appends the exercise and expands it in the overview; toast with "Rückgängig"
//   reorder(exerciseIds, { index })
//                     new order of the overview; toast "<Übung> auf Platz N" with "Rückgängig"
//   later()           moves the exercise of the current step behind laterTarget and continues with its first open
//                     step; toast with "Rückgängig", which restores order and step
//   switchMode(group) switches the sets that are not started to the other mode (switchTarget of workoutFormat.js, the
//                     caller does not offer it without one); the values of the switched sets are suggestions again
// }
// A running rest ends when the removed set or exercise is the one it belongs to, or when it leads to a set that is
// removed or gets another number (#24): the rest names exercise and number of the set it leads to (next.setId).
// After every change of the order onOrderChange() runs: workoutActive.vue lets a running rest lead to the set that is
// next now.
// A removal hides the toast first: its "Rückgängig" belongs to the structure before the removal (an added exercise that
// is gone, an order with other exercises).
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUiToast } from '@schwarzentracker/ui-kit'
import { clearRest, restState } from '../../workouts/restTimer.js'
import { isSetStarted, isStepDone, nextOpenStep } from '../../workouts/workoutMetrics.js'
import {
  addWorkoutExercise, addWorkoutSet, removeWorkoutExercise, removeWorkoutSet, reorderWorkoutExercises,
  setExerciseUnilateral
} from '../../workouts/workoutStore.js'
import { groupName, switchTarget } from './workoutFormat.js'

export function useWorkoutStructure ({ props, groups, steps, currentStep, currentKey, expandedId, entered, onOrderChange }) {
  const { t } = useI18n()
  const toast = useUiToast()
  const pending = ref(null)
  const confirmOpen = ref(false)

  const editable = computed(() => groups.value.every(group => group.workoutExercise != null))
  const groupOf = exerciseId => groups.value.find(group => group.exerciseId === exerciseId)
  const order = () => groups.value.map(group => group.workoutExercise.id)

  const ask = (question) => {
    pending.value = question
    confirmOpen.value = true
  }

  const undoToast = (message, onAction) => toast.show({ message, tone: 'positive', actionLabel: t('workout.undo'), onAction })

  const rest = () => (restState.value?.workoutId === props.workout.id ? restState.value : null)

  const restLeadsTo = sets => sets.some(set => set.id === rest()?.next?.setId)

  const applyOrder = async (ids) => {
    await reorderWorkoutExercises(props.workout, ids)
    await onOrderChange()
  }

  const addSet = group => addWorkoutSet(props.workout, group)

  const dropSet = async (set) => {
    const group = groupOf(set.exerciseId)
    const index = group.sets.indexOf(set)
    const wasCurrent = currentStep.value?.set === set
    const endsRest = rest()?.setId === set.id || restLeadsTo(group.sets.slice(index))
    await removeWorkoutSet(props.workout, set)
    if (endsRest) {
      await clearRest()
    }
    if (wasCurrent) {
      const { sets } = groupOf(set.exerciseId)
      currentKey.value = sets[index]?.id ?? nextOpenStep(steps.value, sets.at(-1).id)?.key ?? null
    }
  }

  const removeSet = (set) => {
    toast.hide()
    if (!isSetStarted(set)) {
      return dropSet(set)
    }
    ask({
      title: t('workout.remove.setTitle', { number: set.setNumber }),
      message: t('workout.remove.setMessage'),
      run: () => dropSet(set)
    })
  }

  const dropExercise = async (group) => {
    const endsRest = rest() != null && (rest().workoutExerciseId === group.workoutExercise.id ||
      group.sets.some(set => set.id === rest().setId) || restLeadsTo(group.sets))
    await removeWorkoutExercise(props.workout, group.workoutExercise)
    if (endsRest) {
      await clearRest()
    }
  }

  const removeExercise = (group) => {
    toast.hide()
    const checked = group.sets.filter(isSetStarted).length
    if (checked === 0) {
      return dropExercise(group)
    }
    ask({
      title: t('workout.remove.exerciseTitle', { name: groupName(t, group) }),
      message: t('workout.remove.exerciseMessage', checked),
      run: () => dropExercise(group)
    })
  }

  const addExercise = async (exercise) => {
    await addWorkoutExercise(props.workout, exercise)
    expandedId.value = exercise.id
    undoToast(t('workout.overview.added', { name: exercise.name }), () => dropExercise(groupOf(exercise.id)))
  }

  // The list names the rows by exercise, the store orders by workout exercise. The list always shows its drag handles,
  // so a drop also arrives for a workout that is not editable
  const reorder = async (exerciseIds, { index }) => {
    if (!editable.value) {
      return
    }
    const previous = order()
    await applyOrder(exerciseIds.map(id => groupOf(id).workoutExercise.id))
    undoToast(t('workout.overview.moved', { name: groupName(t, groups.value[index]), position: index + 1 }), () => applyOrder(previous))
  }

  const laterTarget = computed(() => {
    if (currentStep.value == null || !editable.value) {
      return null
    }
    const index = groups.value.indexOf(currentStep.value.group)
    return [...groups.value.slice(index + 1), ...groups.value.slice(0, index)]
      .find(group => group.sets.some(set => set.completedAt == null)) ?? null
  })

  const later = async () => {
    const { key, group } = currentStep.value
    const target = laterTarget.value
    const previous = order()
    const ids = previous.filter(id => id !== group.workoutExercise.id)
    ids.splice(ids.indexOf(target.workoutExercise.id) + 1, 0, group.workoutExercise.id)
    await applyOrder(ids)
    currentKey.value = steps.value.find(step => step.group.exerciseId === target.exerciseId && !isStepDone(step)).key
    undoToast(t('workout.guided.laterMoved', { name: groupName(t, group), after: groupName(t, target) }), async () => {
      await applyOrder(previous)
      currentKey.value = key
    })
  }

  const switchMode = async (group) => {
    const unilateral = switchTarget(group)
    const switched = await setExerciseUnilateral(group, unilateral)
    switched.flatMap(({ id }) => ['weight', 'reps', 'rightWeight', 'rightReps'].map(field => `${id}-${field}`)).forEach(key => entered.delete(key))
    toast.show({
      message: t(unilateral ? 'workout.overview.switchedUnilateral' : 'workout.overview.switchedBilateral', { name: groupName(t, group) }),
      tone: 'positive'
    })
  }

  return { editable, laterTarget, pending, confirmOpen, addSet, removeSet, removeExercise, addExercise, reorder, later, switchMode }
}
