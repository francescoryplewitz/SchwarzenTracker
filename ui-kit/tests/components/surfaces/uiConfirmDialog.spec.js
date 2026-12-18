import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { UiConfirmDialog } from '../../../src/components/surfaces/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.body.querySelector(selector)

const mountDialog = async (props, slots) => {
  const { wrapper } = mountWithQuasar(UiConfirmDialog, {
    attachTo: document.body,
    slots,
    props: {
      modelValue: true,
      title: 'Übung löschen?',
      message: 'Deine bisherigen Sätze bleiben erhalten.',
      confirmLabel: 'Löschen',
      cancelLabel: 'Abbrechen',
      icon: icons.action.delete,
      ...props
    }
  })
  await vi.waitFor(() => expect(query('.ui-confirm-dialog')).not.toBe(null))
  return wrapper
}

describe('UiConfirmDialog', () => {
  it('renders icon, title, message and both buttons in the negative tone by default', async () => {
    await mountDialog()

    const icon = query('[data-test="ui-confirm-dialog-icon"]')
    expect(icon.classList).toContain('ui-confirm-dialog__icon--negative')
    expect(icon.querySelector('.q-icon').classList).toContain(icons.action.delete)
    expect(query('[data-test="ui-confirm-dialog-title"]').textContent.trim()).toBe('Übung löschen?')
    expect(query('[data-test="ui-confirm-dialog-message"]').textContent.trim()).toBe('Deine bisherigen Sätze bleiben erhalten.')
    const cancel = query('[data-test="ui-confirm-dialog-cancel"]')
    const confirm = query('[data-test="ui-confirm-dialog-confirm"]')
    expect(cancel.textContent).toContain('Abbrechen')
    expect(cancel.classList).toContain('ui-action-button--secondary')
    expect(confirm.textContent).toContain('Löschen')
    expect(confirm.classList).toContain('ui-action-button--negative')
  })

  it('renders no content by default and the confirm button above cancel', async () => {
    await mountDialog()

    expect(query('[data-test="ui-confirm-dialog-content"]')).toBe(null)
    const actions = query('[data-test="ui-confirm-dialog-actions"]')
    expect(actions.firstElementChild).toBe(query('[data-test="ui-confirm-dialog-confirm"]'))
    expect(actions.lastElementChild).toBe(query('[data-test="ui-confirm-dialog-cancel"]'))
  })

  it('renders the default slot below the message', async () => {
    await mountDialog({ tone: 'warning' }, { default: '<ul data-test="open-sets"><li>Seitheben · Satz 3</li></ul>' })

    const content = query('[data-test="ui-confirm-dialog-content"]')
    expect(content.previousElementSibling).toBe(query('[data-test="ui-confirm-dialog-message"]'))
    expect(content.querySelector('[data-test="open-sets"]').textContent).toBe('Seitheben · Satz 3')
    expect(query('[data-test="ui-confirm-dialog-icon"]').classList).toContain('ui-confirm-dialog__icon--warning')
    expect(query('[data-test="ui-confirm-dialog-confirm"]').classList).toContain('ui-action-button--warning')
  })

  it('uses the primary tone for icon and confirm button', async () => {
    await mountDialog({ tone: 'primary', testId: 'finish' })

    expect(query('[data-test="finish-icon"]').classList).toContain('ui-confirm-dialog__icon--primary')
    expect(query('[data-test="finish-confirm"]').classList).toContain('ui-action-button--primary')
  })

  it('emits confirm and closes on confirm', async () => {
    const wrapper = await mountDialog()

    query('[data-test="ui-confirm-dialog-confirm"]').click()

    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('closes without confirm on cancel', async () => {
    const wrapper = await mountDialog()

    query('[data-test="ui-confirm-dialog-cancel"]').click()

    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('cancels without confirm on a tap beside it', async () => {
    const wrapper = await mountDialog()

    // Quasar dismisses on the primary-button press, not on click
    query('.ui-confirm-dialog-root .q-dialog__backdrop').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    await flushPromises()

    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('renders nothing while closed', () => {
    mountWithQuasar(UiConfirmDialog, {
      attachTo: document.body,
      props: { title: 'T', message: 'M', confirmLabel: 'Ja', cancelLabel: 'Nein', icon: icons.action.delete }
    })

    expect(query('[data-test="ui-confirm-dialog"]')).toBe(null)
  })
})
