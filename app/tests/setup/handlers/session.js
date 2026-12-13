import { HttpResponse, http } from 'msw'
import currentUser from '../../fixtures/currentUser.json'

export const apiUrl = path => `${__APP_API_URL__}/api${path}`

// Default answers of a reachable server for the configured user; specs override them per test with server.use
export default [
  http.get(apiUrl('/user/current'), () => HttpResponse.json(currentUser)),
  http.patch(apiUrl('/user/locale'), async ({ request }) => HttpResponse.json({ ...currentUser, locale: (await request.json()).locale }))
]
