import { createRouter, createWebHashHistory } from 'vue-router'
import ProfilePage from './pages/profilePage.vue'
import ExercisesPage from './pages/exercisesPage.vue'
import ExerciseDetailPage from './pages/exerciseDetailPage.vue'
import UnsentEntriesPage from './pages/unsentEntriesPage.vue'
import PlansPage from './pages/plansPage.vue'
import PlanDetailPage from './pages/planDetailPage.vue'
import PlanExercisePage from './pages/planExercisePage.vue'
import TrainingPage from './pages/trainingPage.vue'
import WorkoutPage from './pages/workoutPage.vue'
import StatisticsPage from './pages/statisticsPage.vue'

export const routes = [
  { path: '/', redirect: '/training' },
  { path: '/training', name: 'training', component: TrainingPage },
  // Running workout or its summary, without the nav pill (UI-17, UI-19)
  { path: '/training/workouts/:id', name: 'workout', component: WorkoutPage, props: true, meta: { section: 'training', hideNav: true } },
  { path: '/profile', name: 'profile', component: ProfilePage },
  { path: '/exercises', name: 'exercises', component: ExercisesPage, meta: { section: 'exercises' } },
  { path: '/exercises/:id', name: 'exercise', component: ExerciseDetailPage, props: true, meta: { section: 'exercises' } },
  { path: '/plans', name: 'plans', component: PlansPage, meta: { section: 'plans' } },
  { path: '/plans/:id', name: 'plan', component: PlanDetailPage, props: true, meta: { section: 'plans' } },
  // Sort mode of the plan detail (UI-13) without the nav pill
  {
    path: '/plans/:id/order',
    name: 'planOrder',
    component: PlanDetailPage,
    props: route => ({ id: route.params.id, sorting: true }),
    meta: { section: 'plans', hideNav: true }
  },
  { path: '/plans/:planId/exercises/:planExerciseId', name: 'planExercise', component: PlanExercisePage, props: true, meta: { section: 'plans' } },
  { path: '/unsent', name: 'unsent', component: UnsentEntriesPage, meta: { hideNav: true } },
  { path: '/statistics', name: 'statistics', component: StatisticsPage }
]

// Pages load their entries from the local store after the switch, so back waits (at most 1 s)
// until the page is tall enough for the saved position
const waitForHeight = top => new Promise((resolve) => {
  const started = Date.now()
  const check = () => {
    const tallEnough = document.documentElement.scrollHeight - window.innerHeight >= top
    if (tallEnough || Date.now() - started > 1000) {
      resolve()
      return
    }
    requestAnimationFrame(check)
  }
  check()
})

// A new page starts at the top with its large title; back returns to the position left there, like iOS
export const scrollBehavior = async (to, from, savedPosition) => {
  if (!savedPosition) {
    return { top: 0 }
  }
  await waitForHeight(savedPosition.top)
  return savedPosition
}

export function createAppRouter (history) {
  return createRouter({ history, routes, scrollBehavior })
}

export const router = createAppRouter(createWebHashHistory())
