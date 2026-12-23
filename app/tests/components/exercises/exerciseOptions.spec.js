import { describe, expect, it } from 'vitest'
import de from '../../../src/i18n/de.js'
import en from '../../../src/i18n/en.js'
import { categories, equipments, lateralities, muscleGroups } from '../../../src/components/exercises/exerciseOptions.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import MuscleMap from '../../../src/components/display/muscleMap.vue'

// A new enum value must not show a raw i18n key or stay invisible on the muscle map
describe('exerciseOptions', () => {
  it.each([
    ['muscleGroups', muscleGroups, 12],
    ['equipment', equipments, 15],
    ['categories', categories, 4],
    ['laterality', lateralities, 3]
  ])('has a German and an English text for every value of %s', (section, values, count) => {
    expect(values).toHaveLength(count)
    expect(Object.keys(de[section])).toEqual(values)
    expect(Object.keys(en[section])).toEqual(values)
  })

  it('draws every muscle group on the muscle map', () => {
    const { wrapper } = mountWithQuasar(MuscleMap, {
      props: { labels: de.muscleGroups, ariaLabel: 'Muskelkarte', frontLabel: 'Vorne', backLabel: 'Hinten' }
    })

    const drawn = new Set(wrapper.findAll('[data-test^="muscle-map-front-"], [data-test^="muscle-map-back-"]')
      .map(muscle => muscle.attributes('data-test').replace(/^muscle-map-(front|back)-/, '')))

    expect(muscleGroups.filter(key => !drawn.has(key))).toEqual([])
  })
})
