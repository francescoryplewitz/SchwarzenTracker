import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ExerciseCarousel from '../../../src/components/statistics/exerciseCarousel.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const ranking = ['bench', 'squat', 'curls'].map((id, index) => ({
  exercise: { id, name: `Übung ${id}`, muscleGroups: ['CHEST'] }, workouts: 3 - index, sets: 9, volume: 1234.5
}))

const property = name => Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)
const original = Object.fromEntries(['offsetLeft', 'offsetWidth', 'scrollTo'].map(name => [name, property(name)]))

// Cards of 300 px with a gap of 10 px in a track of 340 px; jsdom has no layout
beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetLeft', { configurable: true, get () { return 20 + 310 * [...this.parentElement.children].indexOf(this) } })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 300 })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 340 })
  HTMLElement.prototype.scrollTo = vi.fn()
})

afterEach(() => {
  for (const [name, descriptor] of Object.entries(original)) {
    Object.defineProperty(HTMLElement.prototype, name, descriptor)
  }
  // Element.prototype provides it again
  delete HTMLElement.prototype.clientWidth
})

const mountCarousel = props => mountWithQuasar(ExerciseCarousel, { props: { ranking, sort: 'workouts', exerciseId: 'bench', ...props } }).wrapper
const find = (wrapper, name) => wrapper.find(`[data-test="exercise-carousel${name}"]`)

const swipeTo = async (wrapper, left) => {
  find(wrapper, '').element.scrollLeft = left
  await find(wrapper, '').trigger('scroll')
}

describe('ExerciseCarousel', () => {
  it('shows place, name, muscles and numbers of an exercise and highlights the sorted number', () => {
    const wrapper = mountCarousel()
    const card = find(wrapper, '-bench')

    expect(card.text()).toContain('Übung bench')
    expect(card.text()).toContain('1/3')
    expect(card.attributes('aria-label')).toBe('Übung bench, 1/3, 3 Workouts, 9 Sätze, 1.235 kg')
    expect(card.findAll('.exercise-carousel__value').map(value => value.text())).toEqual(['3', '9', '1.235'])
    expect(find(wrapper, '-bench-muscles-front-CHEST').classes()).toContain('muscle-map__muscle--active')
    expect(find(wrapper, '-workouts').classes()).toContain('exercise-carousel__value--sort')
    expect(find(wrapper, '-volume').classes()).not.toContain('exercise-carousel__value--sort')
  })

  it('selects the card that is swiped to the center', async () => {
    const wrapper = mountCarousel()

    await swipeTo(wrapper, 100)
    expect(wrapper.emitted('update:exerciseId')).toBe(undefined)
    await swipeTo(wrapper, 290)

    expect(wrapper.emitted('update:exerciseId')).toEqual([['squat']])
  })

  it('starts at the chosen exercise and scrolls to a tapped neighbour', async () => {
    const wrapper = mountCarousel({ exerciseId: 'squat' })
    const { scrollTo } = HTMLElement.prototype

    expect(scrollTo).toHaveBeenLastCalledWith({ left: 310, behavior: 'instant' })
    expect(find(wrapper, '-squat').attributes('aria-pressed')).toBe('true')

    await find(wrapper, '-curls').trigger('click')

    expect(scrollTo).toHaveBeenLastCalledWith({ left: 620, behavior: 'smooth' })
  })

  it('scrolls to an exercise chosen elsewhere, but not to the card a swipe has centered', async () => {
    const wrapper = mountCarousel()
    HTMLElement.prototype.scrollTo.mockClear()

    await swipeTo(wrapper, 310)
    await wrapper.setProps({ exerciseId: 'squat' })
    expect(HTMLElement.prototype.scrollTo).not.toHaveBeenCalled()

    await wrapper.setProps({ exerciseId: 'curls' })
    expect(HTMLElement.prototype.scrollTo).toHaveBeenLastCalledWith({ left: 620, behavior: 'instant' })
  })

  it('follows the chosen exercise into another order', async () => {
    const wrapper = mountCarousel()
    HTMLElement.prototype.scrollTo.mockClear()

    // The same order after a sync does not interrupt a swipe
    await wrapper.setProps({ ranking: [...ranking] })
    expect(HTMLElement.prototype.scrollTo).not.toHaveBeenCalled()

    await wrapper.setProps({ ranking: [ranking[2], ranking[1], ranking[0]] })

    expect(HTMLElement.prototype.scrollTo).toHaveBeenLastCalledWith({ left: 620, behavior: 'instant' })
  })
})
