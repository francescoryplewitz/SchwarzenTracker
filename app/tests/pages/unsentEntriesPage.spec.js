import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import apiErrors from '../fixtures/apiErrors.json'
import currentUser from '../fixtures/currentUser.json'
import UnsentEntriesPage from '../../src/pages/unsentEntriesPage.vue'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import { setValue } from '../../src/offline/kvStore.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { deleteExercise, getExercise, patchExercise } from '../../src/exercises/exerciseStore.js'
import { failedCount, refreshFailedCount } from '../../src/outbox/unsentEntries.js'
import { icons } from '@schwarzentracker/ui-kit'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'
import '../setup/signedIn.js'

const [systemExercise, ownExercise] = exerciseSnapshot

// The page is opened from the side menu of any page, so "back" returns there
const mountPage = async () => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/training')
  await router.isReady()
  await router.push('/statistics')
  const { wrapper } = mountWithQuasar(UnsentEntriesPage, { router, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

// Lets the server reject a change of the system exercise and the delete of the own exercise
async function failTwoChanges () {
  server.use(
    http.patch(apiUrl('/exercises/:id'), () => HttpResponse.json(apiErrors.exerciseForbidden, { status: 403 })),
    http.delete(apiUrl('/exercises/:id'), () => HttpResponse.json(apiErrors.exerciseInUse, { status: 409 }))
  )
  await patchExercise(await getExercise(systemExercise.id), { name: 'Schrägbank' })
  await deleteExercise(await getExercise(ownExercise.id))
  await syncNow()
  await refreshFailedCount()
  server.resetHandlers()
  return listEntries()
}

const rowTexts = (wrapper, id) => ['label', 'description', 'note']
  .map(part => wrapper.find(`[data-test="unsent-entry-${id}-${part}"]`).text())

// The action menu is teleported to the body
const selectAction = async (wrapper, id, key) => {
  await wrapper.find(`[data-test="unsent-entry-${id}-menu-trigger"]`).trigger('click')
  await flushPromises()
  document.querySelector(`[data-test="unsent-entry-${id}-menu-item-${key}"]`).click()
  await flushPromises()
}

beforeEach(async () => {
  await setValue('me', currentUser)
  await syncNow()
  await refreshFailedCount()
})

afterEach(async () => {
  await stopSync()
})

describe('UnsentEntriesPage', () => {
  it('shows "Keine abgelehnten Änderungen" without rejected changes', async () => {
    const { wrapper } = await mountPage()

    expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Nicht übertragen')
    expect(wrapper.find('[data-test="unsent-empty"]').text()).toContain('Keine abgelehnten Änderungen')
    expect(wrapper.find('[data-test="unsent-retry-all"]').exists()).toBe(false)
  })

  it('lists the rejected changes per domain with action and reason', async () => {
    const [patchEntry, deleteEntry] = await failTwoChanges()
    const { wrapper } = await mountPage()

    expect(wrapper.find('[data-test="ui-app-page-header-subtitle"]').text()).toBe('2 Änderungen hat der Server abgelehnt')
    expect(wrapper.find('[data-test="ui-notice-banner"]').text()).toContain('Verwerfen stellt den Serverstand wieder her')
    expect(wrapper.find('[data-test="unsent-group-exercises"]').text()).toContain('Übungen')
    expect(rowTexts(wrapper, patchEntry.id)).toEqual(['Schrägbank', 'Übung geändert', 'Dafür fehlt Dir die Berechtigung.'])
    expect(rowTexts(wrapper, deleteEntry.id))
      .toEqual([ownExercise.name, 'Übung gelöscht', 'Die Übung wird in einem Plan oder in Deinem Trainingsverlauf verwendet.'])
    expect(wrapper.find(`[data-test="unsent-entry-${patchEntry.id}"]`).html()).toContain(icons.action.edit)
    expect(wrapper.find(`[data-test="unsent-entry-${deleteEntry.id}"]`).html()).toContain(icons.action.delete)
  })

  it('sends one change again and removes it from the list', async () => {
    const [patchEntry, deleteEntry] = await failTwoChanges()
    const { wrapper } = await mountPage()

    await selectAction(wrapper, patchEntry.id, 'retry')

    expect(wrapper.find(`[data-test="unsent-entry-${patchEntry.id}"]`).exists()).toBe(false)
    expect(wrapper.find(`[data-test="unsent-entry-${deleteEntry.id}"]`).exists()).toBe(true)
    expect((await listEntries()).map(({ id, state }) => ({ id, state }))).toEqual([
      { id: patchEntry.id, state: 'pending' },
      { id: deleteEntry.id, state: 'failed' }
    ])
    expect(failedCount.value).toBe(1)
  })

  it('discards one change and removes it from the list', async () => {
    const [patchEntry, deleteEntry] = await failTwoChanges()
    const { wrapper } = await mountPage()

    await selectAction(wrapper, deleteEntry.id, 'discard')

    expect(wrapper.find(`[data-test="unsent-entry-${deleteEntry.id}"]`).exists()).toBe(false)
    expect((await listEntries()).map(({ id }) => id)).toEqual([patchEntry.id])
    expect(failedCount.value).toBe(1)
  })

  it('sends all changes again', async () => {
    await failTwoChanges()
    const { wrapper } = await mountPage()

    await wrapper.find('[data-test="unsent-retry-all"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-test="unsent-empty"]').exists()).toBe(true)
    expect((await listEntries()).map(({ state }) => state)).toEqual(['pending', 'pending'])
    expect(failedCount.value).toBe(0)
  })

  it('shows changes the server rejects in a later sync run', async () => {
    const { wrapper } = await mountPage()

    const [, deleteEntry] = await failTwoChanges()
    await flushPromises()

    expect(rowTexts(wrapper, deleteEntry.id)[0]).toBe(ownExercise.name)
  })

  it('goes back with the button at the header start', async () => {
    const { wrapper, router } = await mountPage()

    await wrapper.find('[data-test="ui-app-page-header-start"] [data-test="unsent-back"]').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/training')
  })
})
