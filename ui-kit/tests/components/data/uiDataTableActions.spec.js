import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { UiDataTableActions } from '../../../src/components/data/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const row = { id: 7, plan: 'Push Day A' }

const actions = [
  { key: 'copy', label: 'Als Vorlage nutzen', icon: icons.action.copy },
  { key: 'delete', label: 'Löschen', icon: icons.action.delete, tone: 'negative' }
]

describe('UiDataTableActions', () => {
  it('opens the row menu and emits the selected key with the row', async () => {
    const { wrapper } = mountWithQuasar(UiDataTableActions, {
      attachTo: document.body,
      props: { row, label: 'Weitere Aktionen', actions, testId: 'row-7' }
    })

    const trigger = wrapper.find('[data-test="row-7-trigger"]')
    expect(trigger.attributes('aria-label')).toBe('Weitere Aktionen')
    await trigger.trigger('click')
    await flushPromises()
    document.body.querySelector('[data-test="row-7-item-delete"]').click()

    expect(wrapper.emitted('select')).toEqual([['delete', row]])
  })
})
