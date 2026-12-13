import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { icons } from '@schwarzentracker/ui-kit'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import apiErrors from '../fixtures/apiErrors.json'
import '../../src/session/currentUser.js'
import { discardEntries, listEntries, retryEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { deleteExercise, getExercise, patchExercise } from '../../src/exercises/exerciseStore.js'
import { failedCount, failureTextKey, loadFailedEntries, refreshFailedCount } from '../../src/outbox/unsentEntries.js'

const [systemExercise, ownExercise] = exerciseSnapshot

// Deletes the own exercise and lets the server reject it because a plan uses it; resolves once the count shows it
async function failDeleteOfOwnExercise () {
  server.use(http.delete(apiUrl('/exercises/:id'), () => HttpResponse.json(apiErrors.exerciseInUse, { status: 409 })))
  await deleteExercise(await getExercise(ownExercise.id))
  await syncNow()
  await vi.waitFor(() => expect(failedCount.value).toBeGreaterThan(0))
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('Unsent entries', () => {
  describe('Failed count', () => {
    it('counts the failed entries after a sync run', async () => {
      expect(failedCount.value).toBe(0)

      await failDeleteOfOwnExercise()

      expect(failedCount.value).toBe(1)
    })

    it('does not count pending entries', async () => {
      await patchExercise(await getExercise(ownExercise.id), { name: 'Hammer-Curls' })

      await refreshFailedCount()

      expect(failedCount.value).toBe(0)
    })

    it('drops a retried entry from the count and sends it with the next run', async () => {
      await failDeleteOfOwnExercise()
      const [entry] = await listEntries()
      server.resetHandlers()

      await retryEntries([entry.id])

      await vi.waitFor(() => expect(failedCount.value).toBe(0))
      await syncNow()
      expect(await listEntries()).toEqual([])
    })

    it('drops a discarded entry from the count and the next pull restores the server state', async () => {
      await failDeleteOfOwnExercise()
      const [entry] = await listEntries()

      await discardEntries([entry.id])

      await vi.waitFor(() => expect(failedCount.value).toBe(0))
      await syncNow()
      expect(await getExercise(ownExercise.id)).toEqual(ownExercise)
    })

    it('drops a failed patch that a later patch merged into pending again without a sync run', async () => {
      server.use(http.patch(apiUrl('/exercises/:id'), () => HttpResponse.json(apiErrors.exerciseForbidden, { status: 403 })))
      const exercise = await getExercise(systemExercise.id)
      await patchExercise(exercise, { name: 'Schrägbank' })
      await syncNow()
      await vi.waitFor(() => expect(failedCount.value).toBe(1))

      await patchExercise(exercise, { name: 'Schrägbank eng' })

      await vi.waitFor(() => expect(failedCount.value).toBe(0))
    })
  })

  describe('Failed entries', () => {
    it('lists the failed entries with label, status and code', async () => {
      server.use(http.patch(apiUrl('/exercises/:id'), () => HttpResponse.json(apiErrors.exerciseForbidden, { status: 403 })))
      await patchExercise(await getExercise(systemExercise.id), { name: 'Schrägbank' })
      await failDeleteOfOwnExercise()

      const entries = await loadFailedEntries()

      expect(entries.map(({ kind, entityId, payload, state, errorStatus, errorCode, domain, title, action, icon }) => ({
        kind, entityId, payload, state, errorStatus, errorCode, domain, title, action, icon
      }))).toEqual([
        {
          kind: 'exercisePatch',
          entityId: systemExercise.id,
          payload: { name: 'Schrägbank' },
          state: 'failed',
          errorStatus: 403,
          errorCode: 'FORBIDDEN',
          domain: 'exercises',
          title: 'Schrägbank',
          action: 'unsent.actions.exercisePatch',
          icon: icons.action.edit
        },
        {
          kind: 'exerciseDelete',
          entityId: ownExercise.id,
          payload: { name: ownExercise.name },
          state: 'failed',
          errorStatus: 409,
          errorCode: 'EXERCISE_IN_USE',
          domain: 'exercises',
          title: ownExercise.name,
          action: 'unsent.actions.exerciseDelete',
          icon: icons.action.delete
        }
      ])
      expect(entries[0].id).toMatch(/^[0-9a-f-]{36}$/)
    })

    it.each([
      [409, 'EXERCISE_IN_USE', 'unsent.reasons.EXERCISE_IN_USE'],
      [422, 'VALIDATION_FAILED', 'unsent.reasons.422'],
      [403, 'FORBIDDEN', 'unsent.reasons.403'],
      [404, 'NOT_FOUND', 'unsent.reasons.404'],
      [409, 'CONFLICT', 'unsent.reasons.generic'],
      [400, null, 'unsent.reasons.generic'],
      [null, null, 'unsent.reasons.unknown']
    ])('maps status %s with code %s to %s', (errorStatus, errorCode, key) => {
      expect(failureTextKey({ errorStatus, errorCode })).toBe(key)
    })
  })
})
