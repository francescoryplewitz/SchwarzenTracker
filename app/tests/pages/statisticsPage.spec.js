import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { RouterView, createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import workoutSnapshot from '../fixtures/workoutSnapshot.json'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { setLocale } from '../../src/i18n/index.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'
import '../setup/signedIn.js'

const [benchPress, curls] = exerciseSnapshot
// Thursday of the week of the newest completed snapshot workout (local time)
const now = new Date('2026-12-10T10:00:00')

const mountPage = async (path = '/statistics') => {
  const router = createAppRouter(createMemoryHistory())
  router.push(path)
  await router.isReady()
  const { wrapper } = mountWithQuasar(RouterView, { router, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

const find = (wrapper, selector) => wrapper.find(`[data-test="${selector}"]`)
const texts = (wrapper, selector) => wrapper.findAll(`[data-test="${selector}"]`).map(item => item.text())

const click = async (wrapper, selector) => {
  await find(wrapper, selector).trigger('click')
  await flushPromises()
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(now)
  await syncNow()
})

afterEach(async () => {
  await stopSync()
  vi.useRealTimers()
  setLocale('de')
})

describe('StatisticsPage', () => {
  describe('Training', () => {
    it('shows average, count and volume of the completed workouts of 12 weeks and their weekly bars', async () => {
      const { wrapper } = await mountPage()

      expect(find(wrapper, 'ui-app-page-header-title').text()).toBe('Statistik')
      // Two completed workouts; the abandoned one and the open sets do not count
      expect(find(wrapper, 'statistics-average-value').text()).toBe('0,2')
      expect(find(wrapper, 'statistics-workouts-value').text()).toBe('2')
      expect(find(wrapper, 'statistics-volume-value').text()).toBe('2.370kg')
      expect(find(wrapper, 'statistics-volume-unit').text()).toBe('kg')
      const workoutBars = find(wrapper, 'statistics-workouts-chart').findAll('rect')
      expect(workoutBars).toHaveLength(12)
      expect(find(wrapper, 'statistics-workouts-chart').find('[data-test="bar-chart-bar-2026-12-07"]').classes())
        .toContain('bar-chart__bar--highlight')
      expect(find(wrapper, 'statistics-volume-chart').find('[data-test="bar-chart-value"]').text()).toBe('1.547,5')
      expect(find(wrapper, 'statistics-workouts-chart').text()).toContain('KW 50')
    })

    it('reloads after a sync with new workouts', async () => {
      const { wrapper } = await mountPage()
      const [, completed] = workoutSnapshot
      const later = {
        ...completed,
        id: '7c6b5a49-3827-4615-9e0d-1f2a3b4c5d6e',
        completedAt: '2026-12-09T18:00:00.000Z',
        sets: completed.sets.map(set => ({ ...set, id: `${set.id.slice(0, -4)}eeee`, workoutId: '7c6b5a49-3827-4615-9e0d-1f2a3b4c5d6e' }))
      }
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([...workoutSnapshot, later])))
      // A later sync time, so lastSyncedAt changes under the frozen clock
      vi.setSystemTime(new Date(now.getTime() + 1000))

      await syncNow()
      await flushPromises()

      expect(find(wrapper, 'statistics-workouts-value').text()).toBe('3')
    })

    it('averages over the chosen range', async () => {
      const { wrapper } = await mountPage()

      await click(wrapper, 'statistics-range-8')

      expect(find(wrapper, 'statistics-average-value').text()).toBe('0,3')
      expect(find(wrapper, 'statistics-workouts-chart').findAll('rect')).toHaveLength(8)
    })

    it('shows the empty state without completed workouts', async () => {
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([])))
      await syncNow()
      const { wrapper } = await mountPage()

      expect(find(wrapper, 'statistics-training-empty').text()).toContain('Noch keine Workouts')
      await click(wrapper, 'statistics-tab-exercises')
      expect(find(wrapper, 'statistics-exercise-empty').text()).toContain('Noch kein Verlauf')
    })
  })

  describe('Exercises', () => {
    it('preselects the latest trained exercise and shows top set and e1RM per workout', async () => {
      const { wrapper } = await mountPage()

      await click(wrapper, 'statistics-tab-exercises')

      expect(find(wrapper, 'statistics-exercise-description').text()).toBe(benchPress.name)
      expect(texts(wrapper, 'line-chart-x-label')).toEqual(['01.12.', '08.12.'])
      expect(find(wrapper, 'line-chart-svg').attributes('aria-label')).toBe(`Top-Satz und e1RM von ${benchPress.name}`)
    })

    it('offers only exercises with a completed set and switches the trend', async () => {
      const { wrapper } = await mountPage()
      await click(wrapper, 'statistics-tab-exercises')

      await click(wrapper, 'statistics-exercise')
      const options = [...document.querySelectorAll('[data-test^="statistics-exercise-option-"]')]
        .map(option => option.getAttribute('data-test'))
        .filter(id => !id.endsWith('-check') && !id.endsWith('-label'))
      expect(options).toEqual([`statistics-exercise-option-${curls.id}`, `statistics-exercise-option-${benchPress.id}`])
      document.querySelector(`[data-test="statistics-exercise-option-${curls.id}"]`).click()
      await flushPromises()

      expect(find(wrapper, 'statistics-exercise-description').text()).toBe(curls.name)
      expect(texts(wrapper, 'line-chart-x-label')).toEqual(['01.12.'])
    })

    it('shows no switch for an exercise trained in one mode', async () => {
      const { wrapper } = await mountPage(`/statistics?exercise=${benchPress.id}`)

      expect(find(wrapper, 'statistics-exercise-mode').exists()).toBe(false)
      expect(find(wrapper, 'statistics-exercise-weaker-side').exists()).toBe(false)
    })

    it('switches between the modes of an exercise, starts with the latest trained and resets with the exercise', async () => {
      const [abandoned, latest, earlier] = workoutSnapshot
      const unilateralSets = latest.sets.map(set => ({ ...set, unilateral: true, rightWeight: 60, rightReps: 5 }))
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([abandoned, { ...latest, sets: unilateralSets }, earlier])))
      await syncNow()
      const { wrapper } = await mountPage(`/statistics?exercise=${benchPress.id}`)

      expect(find(wrapper, 'statistics-exercise-mode-bilateral').text()).toBe('Beidseitig')
      expect(find(wrapper, 'statistics-exercise-mode-unilateral').text()).toBe('Einseitig')
      expect(find(wrapper, 'statistics-exercise-mode-unilateral').attributes('aria-selected')).toBe('true')
      expect(texts(wrapper, 'line-chart-x-label')).toEqual(['08.12.'])
      expect(find(wrapper, 'statistics-exercise-weaker-side').text()).toBe('Bei einseitigen Sätzen zählt Deine schwächere Seite.')

      await click(wrapper, 'statistics-exercise-mode-bilateral')

      expect(texts(wrapper, 'line-chart-x-label')).toEqual(['01.12.'])
      expect(find(wrapper, 'statistics-exercise-weaker-side').exists()).toBe(false)

      for (const { id } of [curls, benchPress]) {
        await click(wrapper, 'statistics-exercise')
        document.querySelector(`[data-test="statistics-exercise-option-${id}"]`).click()
        await flushPromises()
      }

      expect(find(wrapper, 'statistics-exercise-mode-unilateral').attributes('aria-selected')).toBe('true')
    })

    it('opens the trend of the exercise of the link', async () => {
      const { wrapper } = await mountPage(`/statistics?exercise=${curls.id}`)

      expect(find(wrapper, 'statistics-tab-exercises').attributes('aria-selected')).toBe('true')
      expect(find(wrapper, 'statistics-exercise-description').text()).toBe(curls.name)
    })
  })

  it('falls back to the latest trained exercise for a link to an exercise without history', async () => {
    const { wrapper } = await mountPage(`/statistics?exercise=${exerciseSnapshot[2].id}`)

    expect(find(wrapper, 'statistics-exercise-description').text()).toBe(benchPress.name)
  })

  describe('Muscle groups', () => {
    it('counts every completed set for each muscle group of its exercise and switches the group', async () => {
      const { wrapper } = await mountPage()
      await click(wrapper, 'statistics-tab-muscles')

      expect(find(wrapper, 'statistics-muscle-chart-title').text()).toBe('Sätze pro Woche – Brust')
      expect(find(wrapper, 'statistics-muscle-chart').find('[data-test="bar-chart-value"]').text()).toBe('3')

      await click(wrapper, 'statistics-muscles-front-BICEPS')

      expect(find(wrapper, 'statistics-muscle-chart-title').text()).toBe('Sätze pro Woche – Bizeps')
      expect(find(wrapper, 'statistics-muscles-front-BICEPS').attributes('aria-pressed')).toBe('true')
    })
  })

  it('switches the texts when the language changes', async () => {
    const { wrapper } = await mountPage()

    setLocale('en')
    await flushPromises()

    expect(find(wrapper, 'ui-app-page-header-title').text()).toBe('Statistics')
    expect(find(wrapper, 'statistics-workouts-chart').text()).toContain('W50')
  })
})
