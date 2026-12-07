import { HttpResponse, http } from 'msw'
import devUsers from '../../fixtures/devUsers.json'
import devConfig from '../../fixtures/devConfig.json'
import currentUser from '../../fixtures/currentUser.json'

export const apiUrl = path => `${__APP_API_URL__}/api${path}`

// Default answers of a reachable server with a signed-in standard user; specs override them per test with server.use
export default [
  http.get(apiUrl('/dev/users'), () => HttpResponse.json(devUsers)),
  http.post(apiUrl('/dev/config'), () => HttpResponse.json(devConfig)),
  http.post(apiUrl('/dev/logout'), () => new HttpResponse(null, { status: 204 })),
  http.get(apiUrl('/user/current'), () => HttpResponse.json(currentUser)),
  http.patch(apiUrl('/user/locale'), async ({ request }) => HttpResponse.json({ ...currentUser, locale: (await request.json()).locale }))
]
