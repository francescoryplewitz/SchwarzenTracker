import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import apiErrors from '../fixtures/apiErrors.json'
import UnsentNotice from '../../src/components/unsentNotice.vue'
import '../../src/session/currentUser.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { deleteExercise, getExercise, patchExercise } from '../../src/exercises/exerciseStore.js'
import { refreshFailedCount } from '../../src/outbox/unsentEntries.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'

const [systemExercise, ownExercise] = exerciseSnapshot

const mountNotice = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: UnsentNotice },
      { path: '/unsent', component: { name: 'UnsentStub', template: '<p>unsent</p>' } }
    ]
  })
  router.push('/')
  await router.isReady()
  const { wrapper } = mountWithQuasar(UnsentNotice, { router })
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
}

beforeEach(async () => {
  await syncNow()
  await refreshFailedCount()
})

afterEach(async () => {
  await stopSync()
})

describe('UnsentNotice', () => {
  it('shows nothing while every change was sent', async () => {
    const { wrapper } = await mountNotice()

    expect(wrapper.find('[data-test="unsent-notice"]').exists()).toBe(false)
  })

  it('shows the number of rejected changes', async () => {
    await failTwoChanges()
    const { wrapper } = await mountNotice()

    const notice = wrapper.find('[data-test="unsent-notice"]')
    expect(notice.text()).toContain('2 Änderungen nicht übertragen')
    expect(notice.text()).toContain('Der Server hat sie abgelehnt. Prüfe sie, bevor Du weitermachst.')
  })

  it('opens the unsent entries', async () => {
    await failTwoChanges()
    const { wrapper, router } = await mountNotice()

    await wrapper.find('[data-test="unsent-notice-show"]').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/unsent')
  })
})
