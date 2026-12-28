import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { HttpResponse, http } from 'msw'
import { server } from '../../setup/server.js'
import { apiUrl } from '../../setup/handlers/session.js'
import { mockImages } from '../../setup/imageFile.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import currentUser from '../../fixtures/currentUser.json'
import AccountMenuHeader from '../../../src/components/session/accountMenuHeader.vue'
import { setValue } from '../../../src/offline/kvStore.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { refreshCurrentUser } from '../../../src/session/currentUser.js'
import { clearAll } from '../../../src/offline/database.js'
import '../../../src/workouts/workoutStore.js'

const storeUser = async (user) => {
  await setValue('me', user)
  await refreshCurrentUser()
  await flushPromises()
}

const mountHeader = async () => {
  const { wrapper } = mountWithQuasar(AccountMenuHeader, { props: { open: true }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

// The sheet is teleported to the body
const find = selector => document.querySelector(`[data-test="${selector}"]`)

const chooseFile = async (wrapper) => {
  const input = wrapper.find('[data-test="account-photo-input"]')
  Object.defineProperty(input.element, 'files', { value: [new File(['image'], 'me.png')], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

// The sync after a change loads the user, like from a server that stored the change
const answerUser = photoUpdatedAt => server.use(http.get(apiUrl('/user/current'), () => HttpResponse.json({ ...currentUser, photoUpdatedAt })))

const mountWithPhoto = async () => {
  answerUser('2026-12-28T10:00:00.000Z')
  const wrapper = await mountHeader()
  await chooseFile(wrapper)
  await vi.waitFor(() => expect(wrapper.find('[data-test="account-photo-image"]').exists()).toBe(true))
  return wrapper
}

beforeEach(async () => {
  await clearAll()
  await storeUser(currentUser)
  mockImages()
})

afterEach(async () => {
  await stopSync()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('AccountMenuHeader', () => {
  it('shows the initials without a picture and an icon without a name', async () => {
    const wrapper = await mountHeader()
    expect(wrapper.find('[data-test="account-photo-initials"]').text()).toBe('SU')

    await storeUser({ ...currentUser, firstName: null, lastName: null })
    expect(wrapper.find('[data-test="account-photo-initials"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="account-photo-icon"]').exists()).toBe(true)
  })

  it('counts the finished workouts in total and in the current month', async () => {
    const wrapper = await mountHeader()
    expect(wrapper.find('[data-test="account-workouts-total"]').text()).toBe('0')
    expect(wrapper.find('[data-test="account-workouts-month"]').text()).toBe('0')

    await syncNow()
    vi.useFakeTimers({ now: new Date('2026-01-15T12:00:00Z'), toFake: ['Date'] })
    await wrapper.setProps({ open: false })
    await vi.waitFor(() => expect(wrapper.find('[data-test="account-workouts-total"]').text()).toBe('3'))
  })

  it('opens the file picker at once without a picture', async () => {
    const wrapper = await mountHeader()
    const click = vi.spyOn(wrapper.find('[data-test="account-photo-input"]').element, 'click')

    await wrapper.find('[data-test="account-photo"]').trigger('click')

    expect(click).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-test="account-photo"]').attributes('aria-label')).toBe('Profilbild hinzufügen')
  })

  it('offers changing and removing with a picture', async () => {
    const wrapper = await mountWithPhoto()
    const click = vi.spyOn(wrapper.find('[data-test="account-photo-input"]').element, 'click')

    await wrapper.find('[data-test="account-photo"]').trigger('click')
    await flushPromises()
    expect(click).not.toHaveBeenCalled()
    find('account-photo-choose').click()
    expect(click).toHaveBeenCalledTimes(1)

    answerUser(null)
    find('account-photo-remove').click()
    await vi.waitFor(() => expect(wrapper.find('[data-test="account-photo-image"]').exists()).toBe(false))
  })

  it('names the reason when the image is unreadable or the upload fails', async () => {
    mockImages({ readable: false })
    const wrapper = await mountHeader()
    await chooseFile(wrapper)
    expect(wrapper.find('[data-test="account-photo-error"]').text()).toContain('Dieses Bild kann nicht gelesen werden.')

    mockImages()
    server.use(http.put(apiUrl('/user/photo'), () => HttpResponse.error()))
    await chooseFile(wrapper)
    await vi.waitFor(() => expect(wrapper.find('[data-test="account-photo-error"]').text()).toContain('Keine Verbindung zum Server.'))
  })
})
