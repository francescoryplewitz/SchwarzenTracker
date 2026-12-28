import { HttpResponse, http } from 'msw'
import apiErrors from '../../fixtures/apiErrors.json'
import currentUser from '../../fixtures/currentUser.json'
import { apiUrl } from './session.js'

export const sessionKey = 'new-session-key'

// The account has an Apple login: without the confirmation nothing is deleted
export const appleAccountDeletion = http.delete(apiUrl('/user/current'), async ({ request }) => (await request.text()) === ''
  ? HttpResponse.json(apiErrors.accountDeletionForbidden, { status: 403 })
  : new HttpResponse(null, { status: 204 }))

export default [
  http.post(apiUrl('/auth/login/:provider'), () => HttpResponse.json({ sessionKey, user: currentUser })),
  http.delete(apiUrl('/auth/session'), () => new HttpResponse(null, { status: 204 })),
  http.delete(apiUrl('/user/current'), () => new HttpResponse(null, { status: 204 }))
]
