import { describe, expect, it } from 'vitest'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import apiErrors from '../fixtures/apiErrors.json'
import { api } from '../../src/api/client.js'
import { errorText } from '../../src/api/errorText.js'
import { setLocale } from '../../src/i18n/index.js'

// Answers GET /user/current with the given response and returns the error axios throws
async function failingRequest (response) {
  server.use(http.get(apiUrl('/user/current'), () => response))
  return api.get('/user/current').catch(error => error)
}

describe('errorText', () => {
  it('maps the error code of the server to the fixed text', async () => {
    const error = await failingRequest(HttpResponse.json(apiErrors.authenticationRequired, { status: 401 }))

    expect(errorText(error)).toBe('Bitte melde Dich an.')
  })

  it('shows the update text for an unsupported app contract', async () => {
    const error = await failingRequest(HttpResponse.json(apiErrors.appContractUnsupported, { status: 426 }))

    expect(errorText(error)).toBe('Bitte aktualisiere die App.')
  })

  it('shows the connection text when the server does not answer', async () => {
    const error = await failingRequest(HttpResponse.error())

    expect(errorText(error)).toBe('Keine Verbindung zum Server.')
  })

  it('shows the generic text for a local error without request', () => {
    expect(errorText(new Error('disk I/O error'))).toBe('Etwas ist schiefgelaufen. Bitte versuche es erneut.')
  })

  it('shows the generic text for an unknown code and never the server message', async () => {
    const error = await failingRequest(HttpResponse.json({ code: 'SOMETHING_NEW', message: 'Internal details' }, { status: 400 }))

    expect(errorText(error)).toBe('Etwas ist schiefgelaufen. Bitte versuche es erneut.')
  })

  it('shows the generic text for an answer without error body', async () => {
    const error = await failingRequest(new HttpResponse('Bad gateway', { status: 502 }))

    expect(errorText(error)).toBe('Etwas ist schiefgelaufen. Bitte versuche es erneut.')
  })

  it('follows the app language', async () => {
    const error = await failingRequest(HttpResponse.json(apiErrors.authenticationRequired, { status: 401 }))

    setLocale('en')

    expect(errorText(error)).toBe('Please sign in.')
  })
})

describe('api client', () => {
  it('sends the app contract header with the session cookie to the configured API', async () => {
    let request
    server.use(http.get(apiUrl('/user/current'), (info) => {
      request = info.request
      return HttpResponse.json({})
    }))

    await api.get('/user/current')

    expect(request.headers.get('x-app-contract')).toBe('1')
    expect(api.defaults.withCredentials).toBe(true)
  })

  it('gives up on a hanging request after 15 seconds', () => {
    expect(api.defaults.timeout).toBe(15000)
  })
})
