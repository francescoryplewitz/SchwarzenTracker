// Live Activity of the running workout (iOS: Dynamic Island and lock screen): mirrors the workout the page holds and
// the rest of restTimer.js to the native plugin WorkoutActivity. Other platforms do nothing.
//
// setActivityWorkout(workout | null)      the workout to show: the reactive record of its page, so the activity follows
//                                         its changes; null or a finished workout ends the activity. Nothing is sent
//                                         before the first call.
// restoreActivityWorkout(workout | null)  app start: the stored running workout, unless its page already handed over
//                                         its own record (the page may load before the app start read it)
//
// Plugin contract: show({ startedAt, pausedSeconds, setsDone, setsTotal, setsText, title, elapsedTitle, nextTitle,
// nextText, rest }) starts or updates the activity, end() removes it.
//   startedAt      ISO start of the workout moved by its pauses (the activity counts up from it), null while paused
//   pausedSeconds  elapsed seconds of a paused workout, else null
//   setsText       progress as text, e.g. "5/14 Sätze"
//   elapsedTitle   caption of the elapsed time, e.g. "Training"
//   nextText       set the rest leads to, else the first open set, '' when all sets are done
//   rest           null without a rest of this workout, else { label, doneLabel, doneNextTitle, startsAt, endsAt (ISO,
//                  null while the rest is paused), pausedSeconds (seconds left of a paused rest, else null) }
// The payload holds no remaining time, so it only changes (and is only sent) when the workout or the rest changes.
import { ref, watch } from 'vue'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { i18n } from '../i18n/index.js'
import { restState } from './restTimer.js'
import { nextOpenSet, setExerciseName, setProgress, workoutDurationMs } from './workoutMetrics.js'
import { WORKOUT_STATUSES } from './workoutOptions.js'

const WorkoutActivity = registerPlugin('WorkoutActivity')
const { t } = i18n.global

// undefined until the first workout (or null) is handed over
const activityWorkout = ref(undefined)

export function setActivityWorkout (workout) {
  activityWorkout.value = workout
}

export function restoreActivityWorkout (workout) {
  if (activityWorkout.value === undefined) {
    activityWorkout.value = workout
  }
}

function restPayload (rest) {
  return {
    label: t(rest.kind === 'warmup' ? 'workoutActivity.warmupRest' : 'workoutActivity.rest'),
    doneLabel: t('workoutActivity.restDone'),
    doneNextTitle: t('workoutActivity.restDoneNext'),
    startsAt: rest.startedAt,
    endsAt: rest.endsAt,
    pausedSeconds: rest.pausedRemaining
  }
}

function nextText (workout, rest) {
  const openSet = nextOpenSet(workout.sets)
  const next = rest?.next ?? (openSet && { setNumber: openSet.setNumber, exerciseName: setExerciseName(t, openSet) })
  return next == null ? '' : t('workoutActivity.nextSet', { number: next.setNumber, exercise: next.exerciseName })
}

function activityPayload (workout) {
  const now = Date.now()
  const durationMs = workoutDurationMs(workout, now)
  const paused = workout.status === WORKOUT_STATUSES.paused
  const rest = restState.value?.workoutId === workout.id ? restState.value : null
  const { done, total } = setProgress(workout.sets)
  return {
    startedAt: paused ? null : new Date(now - durationMs).toISOString(),
    pausedSeconds: paused ? Math.floor(durationMs / 1000) : null,
    setsDone: done,
    setsTotal: total,
    setsText: t('workoutActivity.sets', { done, total }),
    title: t(paused ? 'workoutActivity.paused' : 'workoutActivity.running'),
    elapsedTitle: t('workoutActivity.elapsed'),
    nextTitle: t('workoutActivity.next'),
    nextText: nextText(workout, rest),
    rest: rest && restPayload(rest)
  }
}

const isActive = workout => workout != null && [WORKOUT_STATUSES.inProgress, WORKOUT_STATUSES.paused].includes(workout.status)

// A rejected call means the user switched Live Activities off
async function sync (payload) {
  if (Capacitor.getPlatform() !== 'ios') {
    return
  }
  try {
    await (payload === 'null' ? WorkoutActivity.end() : WorkoutActivity.show(JSON.parse(payload)))
  } catch {
    // Nothing to show then
  }
}

const payloadText = workout => JSON.stringify(isActive(workout) ? activityPayload(workout) : null)

// Compared as text, so a change that leaves the payload as it is sends nothing. Nothing runs before the first workout
// is handed over; a first one that is null or finished ends an activity that an earlier app run left behind
watch(() => (activityWorkout.value === undefined ? undefined : payloadText(activityWorkout.value)), sync)
