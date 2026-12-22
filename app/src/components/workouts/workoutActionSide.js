// Side of a unilateral set the main action of the guided view works on.
//
// useActionSide(currentStep) → {
//   actionSide      computed: 'left' | 'right' of the set of the current step, null for a warm-up or a bilateral set. While
//                   the set is open it is the active side that gets checked: the one chosen by a tap, else the first
//                   open one, left first. On a completed set it is the side checked last, whose check gets removed
//   activate(side)  makes an open side of the set of the current step the active one
// }
import { computed, ref } from 'vue'
import { sidesOf } from '../../workouts/workoutMetrics.js'

const lastCheckedSide = set => (set.leftCompletedAt > set.rightCompletedAt ? 'left' : 'right')

export function useActionSide (currentStep) {
  // "<setId>-<side>"
  const chosen = ref(null)

  const actionSide = computed(() => {
    const set = currentStep.value?.set
    if (!set?.unilateral) {
      return null
    }
    const open = sidesOf(set).filter(({ completedAt }) => completedAt == null).map(({ side }) => side)
    return open.find(side => `${set.id}-${side}` === chosen.value) ?? open[0] ?? lastCheckedSide(set)
  })

  const activate = (side) => {
    chosen.value = `${currentStep.value.set.id}-${side}`
  }

  return { actionSide, activate }
}
