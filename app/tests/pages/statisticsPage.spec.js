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

// The menu and the calendar are teleported to the body
const clickInBody = async (selector) => {
  document.querySelector(`[data-test="${selector}"]`).click()
  await flushPromises()
}

const choosePeriod = async (wrapper, preset) => {
  await click(wrapper, 'statistics-period-trigger')
  await clickInBody(`statistics-period-item-${preset}`)
}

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

// Tap on a card: the smooth scroll of the browser ends with the card in the center
const swipeTo = async (wrapper, index) => {
  const track = find(wrapper, 'exercise-carousel')
  ;[...track.element.children].forEach((card, position) => {
    Object.defineProperty(card, 'offsetLeft', { configurable: true, value: 300 * position })
  })
  track.element.scrollLeft = 300 * index
  await track.trigger('scroll')
  await flushPromises()
}

const cardNames = wrapper => wrapper.findAll('.exercise-carousel__name').map(name => name.text())
const selectedCard = wrapper => wrapper.find('[data-test="exercise-carousel"] [aria-pressed="true"] .exercise-carousel__name').text()

describe('StatisticsPage', () => {
  describe('Training', () => {
    it('shows average, count and volume of the last three months and their weekly bars', async () => {
      const { wrapper } = await mountPage()
      const workoutsChart = find(wrapper, 'statistics-workouts-chart')

      expect(find(wrapper, 'ui-app-page-header-title').text()).toBe('Statistik')
      expect(find(wrapper, 'statistics-period-trigger').text()).toBe('3 Monate')
      // Two completed workouts; the abandoned one and the open sets do not count
      expect(find(wrapper, 'statistics-average-value').text()).toBe('0,2')
      expect(find(wrapper, 'statistics-workouts-value').text()).toBe('2')
      expect(find(wrapper, 'statistics-volume-value').text()).toBe('2.370kg')
      expect(find(wrapper, 'statistics-workouts-chart-title').text()).toBe('Workouts pro Woche')
      expect(workoutsChart.findAll('.bar-chart__bar')).toHaveLength(14)
      expect(workoutsChart.find('[data-test="chart-value"]').text()).toBe('1Workout')
      expect(workoutsChart.find('[data-test="chart-when"]').text()).toContain('KW 50')
      expect(workoutsChart.find('[data-test="chart-when"]').text()).toContain('07.12. – 10.12.')
      expect(find(wrapper, 'statistics-volume-chart').find('[data-test="chart-value"]').text()).toBe('1.547,5kg')
    })

    it('reloads after a sync with new workouts', async () => {
      const { wrapper } = await mountPage()
      const [, completed] = workoutSnapshot
      const id = '7c6b5a49-3827-4615-9e0d-1f2a3b4c5d6e'
      const later = {
        ...completed,
        id,
        completedAt: '2026-12-09T18:00:00.000Z',
        sets: completed.sets.map(set => ({ ...set, id: `${set.id.slice(0, -4)}eeee`, workoutId: id }))
      }
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([...workoutSnapshot, later])))
      // A later sync time, so lastSyncedAt changes under the frozen clock
      vi.setSystemTime(new Date(now.getTime() + 1000))

      await syncNow()
      await flushPromises()

      expect(find(wrapper, 'statistics-workouts-value').text()).toBe('3')
    })
  })

  it('keeps the selected week when a sync brings nothing new', async () => {
    const { wrapper } = await mountPage()
    const chart = () => find(wrapper, 'statistics-workouts-chart')
    await chart().find('[data-test="chart"]').trigger('keydown', { key: 'ArrowLeft' })
    expect(chart().find('[data-test="chart-when"]').text()).toContain('KW 49')
    vi.setSystemTime(new Date(now.getTime() + 1000))

    await syncNow()
    await flushPromises()

    expect(chart().find('[data-test="chart-when"]').text()).toContain('KW 49')
  })

  describe('Period', () => {
    it('names the year of a day that is not in the current year', async () => {
      vi.setSystemTime(new Date('2027-01-10T10:00:00'))
      const { wrapper } = await mountPage()

      await choosePeriod(wrapper, 'custom')
      await clickInBody('statistics-calendar-day-2027-01-05')
      await clickInBody('statistics-calendar-previous')
      await clickInBody('statistics-calendar-day-2026-12-08')
      await clickInBody('statistics-calendar-done')

      expect(find(wrapper, 'statistics-period-trigger').text()).toBe('08.12.26–05.01.')
    })

    it('shows months for the last year', async () => {
      const { wrapper } = await mountPage()

      await choosePeriod(wrapper, 'year')

      expect(find(wrapper, 'statistics-period-trigger').text()).toBe('1 Jahr')
      expect(find(wrapper, 'statistics-workouts-chart-title').text()).toBe('Workouts pro Monat')
      expect(find(wrapper, 'statistics-workouts-chart').findAll('.bar-chart__bar')).toHaveLength(13)
      expect(find(wrapper, 'statistics-workouts-chart').find('[data-test="chart-when"]').text()).toContain('Dezember 2026')
    })

    it('starts the whole history at the first workout', async () => {
      const { wrapper } = await mountPage()

      await choosePeriod(wrapper, 'all')

      expect(find(wrapper, 'statistics-workouts-chart').findAll('.bar-chart__bar')).toHaveLength(2)
      expect(find(wrapper, 'statistics-average-value').text()).toBe('1,4')
    })

    it('takes a free period from the calendar, which marks the days with a workout', async () => {
      const { wrapper } = await mountPage()

      await choosePeriod(wrapper, 'custom')
      expect(document.querySelector('[data-test="statistics-calendar-day-2026-12-08"]').className).toContain('--marked')
      await clickInBody('statistics-calendar-day-2026-12-07')
      await clickInBody('statistics-calendar-day-2026-12-01')
      await clickInBody('statistics-calendar-done')

      expect(find(wrapper, 'statistics-period-trigger').text()).toBe('01.12.–07.12.')
      // The workout of 8 December is outside
      expect(find(wrapper, 'statistics-workouts-value').text()).toBe('1')
    })

    it('shows the empty state without completed workouts in every tab', async () => {
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([])))
      await syncNow()
      const { wrapper } = await mountPage()

      for (const tab of ['training', 'exercises', 'muscles']) {
        await click(wrapper, `statistics-tab-${tab}`)
        expect(find(wrapper, 'statistics-empty').text()).toContain('Kein Training in diesem Zeitraum')
      }
    })
  })

  describe('Exercises', () => {
    it('ranks the exercises of the period and shows the trend of the first one', async () => {
      const { wrapper } = await mountPage()

      await click(wrapper, 'statistics-tab-exercises')

      expect(find(wrapper, 'statistics-exercises-count').text()).toBe('2 Übungen')
      expect(cardNames(wrapper)).toEqual([benchPress.name, curls.name])
      expect(selectedCard(wrapper)).toBe(benchPress.name)
      expect(texts(wrapper, 'chart-x-label')).toEqual(['01.12.', '08.12.'])
      expect(find(wrapper, 'chart').attributes('aria-label')).toBe(`Top-Satz und e1RM von ${benchPress.name}`)
    })

    it('moves the trend with the carousel and returns to the first card with another order', async () => {
      const { wrapper } = await mountPage()
      await click(wrapper, 'statistics-tab-exercises')

      await swipeTo(wrapper, 1)

      expect(selectedCard(wrapper)).toBe(curls.name)
      expect(texts(wrapper, 'chart-x-label')).toEqual(['01.12.'])

      await click(wrapper, 'statistics-exercises-sort')

      expect(find(wrapper, 'statistics-exercises-sort').text()).toBe('Meistes Volumen')
      expect(selectedCard(wrapper)).toBe(benchPress.name)
    })

    it('keeps exercise and order across periods and tabs', async () => {
      const { wrapper } = await mountPage()
      await click(wrapper, 'statistics-tab-exercises')
      await click(wrapper, 'statistics-exercises-sort')
      await swipeTo(wrapper, 1)

      await choosePeriod(wrapper, 'year')
      await click(wrapper, 'statistics-tab-training')
      await click(wrapper, 'statistics-tab-exercises')

      expect(selectedCard(wrapper)).toBe(curls.name)
      expect(find(wrapper, 'statistics-exercises-sort').text()).toBe('Meistes Volumen')
    })

    it('searches among all trained exercises and shows the chosen one', async () => {
      const { wrapper } = await mountPage()
      await click(wrapper, 'statistics-tab-exercises')

      await click(wrapper, 'statistics-exercises-search')
      // Leg extension was never trained
      expect(document.querySelectorAll('[data-test^="exercise-picker-row-"][data-test$="-label"]')).toHaveLength(2)
      await clickInBody(`exercise-picker-row-${curls.id}`)

      expect(selectedCard(wrapper)).toBe(curls.name)
      expect(find(wrapper, 'statistics-period-trigger').text()).toBe('3 Monate')
    })

    it('offers the search only in its tab, also without workouts in the period', async () => {
      vi.setSystemTime(new Date('2027-06-10T10:00:00'))
      const { wrapper } = await mountPage()
      expect(find(wrapper, 'statistics-exercises-search').exists()).toBe(false)

      await click(wrapper, 'statistics-tab-exercises')
      expect(find(wrapper, 'statistics-empty').exists()).toBe(true)
      await click(wrapper, 'statistics-exercises-search')
      await clickInBody(`exercise-picker-row-${curls.id}`)

      expect(selectedCard(wrapper)).toBe(curls.name)
    })

    it('shows the whole history for a found exercise without sets in the period', async () => {
      const { wrapper } = await mountPage()
      await choosePeriod(wrapper, 'custom')
      await clickInBody('statistics-calendar-day-2026-12-08')
      await clickInBody('statistics-calendar-done')
      await click(wrapper, 'statistics-tab-exercises')
      expect(cardNames(wrapper)).toEqual([benchPress.name])

      await click(wrapper, 'statistics-exercises-search')
      await clickInBody(`exercise-picker-row-${curls.id}`)

      expect(find(wrapper, 'statistics-period-trigger').text()).toBe('Gesamt')
      expect(selectedCard(wrapper)).toBe(curls.name)
    })

    it('opens the exercise with its notes and returns to the same view', async () => {
      const { wrapper, router } = await mountPage()
      await choosePeriod(wrapper, 'year')
      await click(wrapper, 'statistics-tab-exercises')
      await click(wrapper, 'statistics-exercises-sort')
      await swipeTo(wrapper, 1)

      await click(wrapper, 'statistics-exercise-details')
      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(`/exercises/${curls.id}`))
      router.back()
      await vi.waitFor(() => expect(find(wrapper, 'exercise-carousel').exists()).toBe(true))

      expect(selectedCard(wrapper)).toBe(curls.name)
      expect(find(wrapper, 'statistics-period-trigger').text()).toBe('1 Jahr')
      expect(find(wrapper, 'statistics-exercises-sort').text()).toBe('Meistes Volumen')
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
      expect(find(wrapper, 'statistics-exercise-mode-unilateral').attributes('aria-selected')).toBe('true')
      expect(texts(wrapper, 'chart-x-label')).toEqual(['08.12.'])
      expect(find(wrapper, 'statistics-exercise-weaker-side').text()).toBe('Bei einseitigen Sätzen zählt Deine schwächere Seite.')

      await click(wrapper, 'statistics-exercise-mode-bilateral')

      expect(texts(wrapper, 'chart-x-label')).toEqual(['01.12.'])
      expect(find(wrapper, 'statistics-exercise-weaker-side').exists()).toBe(false)

      await swipeTo(wrapper, 1)
      await swipeTo(wrapper, 0)

      expect(find(wrapper, 'statistics-exercise-mode-unilateral').attributes('aria-selected')).toBe('true')
    })

    it('says that an exercise without weights has no trend', async () => {
      const [abandoned, latest, earlier] = workoutSnapshot
      const withoutWeight = workout => ({ ...workout, sets: workout.sets.map(set => ({ ...set, weight: null })) })
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([abandoned, withoutWeight(latest), withoutWeight(earlier)])))
      await syncNow()
      const { wrapper } = await mountPage(`/statistics?exercise=${benchPress.id}`)

      expect(find(wrapper, 'statistics-exercise-no-weight').text()).toBe('Keine Sätze mit Gewicht in diesem Zeitraum')
    })

    it('shows the empty state when no stored exercise was trained', async () => {
      const [, latest] = workoutSnapshot
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([{ ...latest, sets: latest.sets.map(set => ({ ...set, completedAt: null })) }])))
      await syncNow()
      const { wrapper } = await mountPage()

      await click(wrapper, 'statistics-tab-exercises')

      expect(find(wrapper, 'statistics-exercises-empty').exists()).toBe(true)
    })

    it('opens the trend of the exercise of the link', async () => {
      const { wrapper } = await mountPage(`/statistics?exercise=${curls.id}`)

      expect(find(wrapper, 'statistics-tab-exercises').attributes('aria-selected')).toBe('true')
      expect(find(wrapper, 'statistics-period-trigger').text()).toBe('3 Monate')
      expect(selectedCard(wrapper)).toBe(curls.name)
    })

    it('opens the whole history for the link to an exercise that was not trained in the last three months', async () => {
      vi.setSystemTime(new Date('2027-06-10T10:00:00'))
      const { wrapper } = await mountPage(`/statistics?exercise=${curls.id}`)

      expect(find(wrapper, 'statistics-period-trigger').text()).toBe('Gesamt')
      expect(selectedCard(wrapper)).toBe(curls.name)
    })

    it('falls back to the first exercise for a link to an exercise without history', async () => {
      const { wrapper } = await mountPage(`/statistics?exercise=${exerciseSnapshot[2].id}`)

      expect(selectedCard(wrapper)).toBe(benchPress.name)
    })
  })

  describe('Muscle groups', () => {
    it('counts every completed set for each muscle group of its exercise and switches the group', async () => {
      const { wrapper } = await mountPage()
      await click(wrapper, 'statistics-tab-muscles')

      expect(find(wrapper, 'statistics-muscle-chart-title').text()).toBe('Brust · Sätze pro Woche')
      expect(find(wrapper, 'statistics-muscle-selected').text()).toBe('Brust')
      expect(find(wrapper, 'statistics-muscle-count').text()).toBe('4 Sätze')
      expect(find(wrapper, 'chart-value').text()).toBe('3Sätze')

      await click(wrapper, 'statistics-muscles-front-BICEPS')

      expect(find(wrapper, 'statistics-muscle-chart-title').text()).toBe('Bizeps · Sätze pro Woche')
      expect(find(wrapper, 'statistics-muscle-count').text()).toBe('1 Satz')
      expect(find(wrapper, 'statistics-muscles-front-BICEPS').attributes('aria-pressed')).toBe('true')
    })
  })

  it('switches the texts when the language changes', async () => {
    const { wrapper } = await mountPage()

    setLocale('en')
    await flushPromises()

    expect(find(wrapper, 'ui-app-page-header-title').text()).toBe('Statistics')
    expect(find(wrapper, 'statistics-period-trigger').text()).toBe('3 months')
    expect(find(wrapper, 'statistics-workouts-chart').text()).toContain('W50')
  })
})
