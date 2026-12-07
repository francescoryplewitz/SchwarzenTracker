import { HttpResponse, http } from 'msw'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import currentUser from '../../fixtures/currentUser.json'
import { apiUrl } from './session.js'

export const serverUpdatedAt = '2026-12-07T10:00:00.000Z'

// Record the server stores for a create body (defaults of the service, owner = signed-in user)
const createdRecord = body => ({
  description: '',
  muscleGroups: [],
  equipment: null,
  videoUrl: null,
  recommendedRestSeconds: null,
  forkedFromId: null,
  ...body,
  isSystem: false,
  createdById: currentUser.id,
  isFavorite: false,
  updatedAt: serverUpdatedAt
})

// Patches an exercise of the snapshot, any other id is answered like the own exercise of the snapshot
const patchedRecord = (id, body) => ({
  ...(exerciseSnapshot.find(exercise => exercise.id === id) ?? exerciseSnapshot[1]),
  ...body,
  id,
  updatedAt: serverUpdatedAt
})

// Default answers of the exercise endpoints; specs override them per test with server.use
export default [
  http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json(exerciseSnapshot)),
  http.post(apiUrl('/exercises'), async ({ request }) => HttpResponse.json(createdRecord(await request.json()), { status: 201 })),
  http.patch(apiUrl('/exercises/:id'), async ({ params, request }) => HttpResponse.json(patchedRecord(params.id, await request.json()))),
  http.delete(apiUrl('/exercises/:id'), () => new HttpResponse(null, { status: 204 })),
  http.put(apiUrl('/exercises/:id/favorite'), async ({ params, request }) => HttpResponse.json({ exerciseId: params.id, isFavorite: (await request.json()).isFavorite }))
]
