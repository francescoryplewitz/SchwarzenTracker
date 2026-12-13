import { describe, expect, it } from 'vitest'
import { UiFilterChip } from '../../../src/components/actions/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

describe('UiFilterChip', () => {
  it('renders the label and emits remove from the labelled remove button', async () => {
    const { wrapper } = mountWithQuasar(UiFilterChip, {
      props: { label: 'Muskelgruppe: Brust', removeLabel: 'Filter entfernen', testId: 'muscle-filter' }
    })
    const remove = wrapper.find('[data-test="muscle-filter-remove"]')

    expect(wrapper.find('[data-test="muscle-filter"]').text()).toContain('Muskelgruppe: Brust')
    expect(remove.attributes('aria-label')).toBe('Filter entfernen')

    await remove.trigger('click')

    expect(wrapper.emitted('remove')).toHaveLength(1)
  })
})
