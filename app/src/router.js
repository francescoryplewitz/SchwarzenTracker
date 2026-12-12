import { createRouter, createWebHashHistory } from 'vue-router'
import { getValue } from './offline/kvStore.js'
import { syncBlocked } from './offline/sync.js'
import PlaceholderPage from './pages/placeholderPage.vue'
import DevLoginPage from './pages/devLoginPage.vue'
import ProfilePage from './pages/profilePage.vue'
import ExercisesPage from './pages/exercisesPage.vue'
import ExerciseDetailPage from './pages/exerciseDetailPage.vue'
import UnsentEntriesPage from './pages/unsentEntriesPage.vue'
import PlansPage from './pages/plansPage.vue'
import PlanDetailPage from './pages/planDetailPage.vue'
import PlanExercisePage from './pages/planExercisePage.vue'
import TrainingPage from './pages/trainingPage.vue'
import WorkoutPage from './pages/workoutPage.vue'

export const routes = [
  { path: '/', redirect: '/training' },
  { path: '/login', name: 'login', component: DevLoginPage, meta: { public: true } },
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
  { path: '/statistics', name: 'statistics', component: PlaceholderPage, props: { section: 'statistics' } }
]

// Without a stored user or after the server session ended only the login is reachable;
// offline the stored user keeps the app usable
async function requireUser (to) {
  if (!to.meta.public && (syncBlocked.value === 'auth' || await getValue('me') == null)) {
    return '/login'
  }
}

export function createAppRouter (history) {
  const router = createRouter({ history, routes })
  router.beforeEach(requireUser)
  return router
}

export const router = createAppRouter(createWebHashHistory())
