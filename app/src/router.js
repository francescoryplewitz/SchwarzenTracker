import { createRouter, createWebHashHistory } from 'vue-router'
import { session } from './session/session.js'
import StartPage from './pages/startPage.vue'
import ProfilePage from './pages/profilePage.vue'
import ExercisesPage from './pages/exercisesPage.vue'
import ExerciseDetailPage from './pages/exerciseDetailPage.vue'
import UnsentEntriesPage from './pages/unsentEntriesPage.vue'
import PlansPage from './pages/plansPage.vue'
import PlanDetailPage from './pages/planDetailPage.vue'
import TrainingPage from './pages/trainingPage.vue'
import WorkoutPage from './pages/workoutPage.vue'
import StatisticsPage from './pages/statisticsPage.vue'

export const routes = [
  { path: '/', redirect: '/training' },
  // Signed out, this is the only page; it fills the screen without the elements of the app frame
  { path: '/start', name: 'start', component: StartPage, meta: { signedOut: true } },
  { path: '/training', name: 'training', component: TrainingPage },
  // Detail pages hide the nav pill and have their own bar
  { path: '/training/workouts/:id', name: 'workout', component: WorkoutPage, props: true, meta: { hideNav: true } },
  { path: '/profile', name: 'profile', component: ProfilePage },
  { path: '/exercises', name: 'exercises', component: ExercisesPage },
  { path: '/exercises/:id', name: 'exercise', component: ExerciseDetailPage, props: true, meta: { hideNav: true } },
  { path: '/plans', name: 'plans', component: PlansPage },
  { path: '/plans/:id', name: 'plan', component: PlanDetailPage, props: true, meta: { hideNav: true } },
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

const guardSession = (to) => {
  if (session.value == null) {
    return to.meta.signedOut ? true : '/start'
  }
  return to.meta.signedOut ? '/training' : true
}

export function createAppRouter (history) {
  const router = createRouter({ history, routes, scrollBehavior })
  router.beforeEach(guardSession)
  return router
}

export const router = createAppRouter(createWebHashHistory())
