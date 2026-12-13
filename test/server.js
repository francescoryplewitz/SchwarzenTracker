const axios = require('axios').default
const env = require('../srv/server/enviroment')
const dataGenerator = require('../srv/data/data-generator')
const users = require('../srv/data/structuredata/user.json')

global.env = env

// The dev auth runs a request as the user of x-dev-user-id, without it as env.devUserId
const authPresets = {}
for (const user of users) {
  authPresets[user.firstName.toLowerCase()] = user.id
}

module.exports = new (class {
  constructor () {
    this.url = env.url || env.domain
    this.service = '/api'
    this.headers = { 'Content-Type': 'application/json', 'x-app-contract': '1' }
    this.client = axios.create()
  }

  httpOperations () {
    return {
      GET: async (path, service = this.service, headers = this.headers) => {
        const url = `${this.url}${service ? service : ''}${path}`
        return await this.client({ url, method: 'GET', headers }).catch(e => {
          if (e.response) return e.response
          return { status: 500, data: { error: e.message } }
        })
      },
      POST: async (path, data, service = this.service, headers = this.headers) => {
        const url = `${this.url}${service ? service : ''}${path}`
        return await this.client({ url, method: 'POST', data, headers }).catch(e => {
          if (e.response) return e.response
          return { status: 500, data: { error: e.message } }
        })
      },
      PATCH: async (path, data, service = this.service, headers = this.headers) => {
        const url = `${this.url}${service ? service : ''}${path}`
        return await this.client({ url, method: 'PATCH', data, headers }).catch(e => {
          if (e.response) return e.response
          return { status: 500, data: { error: e.message } }
        })
      },
      PUT: async (path, data, service = this.service, headers = this.headers) => {
        const url = `${this.url}${service ? service : ''}${path}`
        return await this.client({ url, method: 'PUT', data, headers }).catch(e => {
          if (e.response) return e.response
          return { status: 500, data: { error: e.message } }
        })
      },
      DELETE: async (path, data = {}, service = this.service, headers = this.headers) => {
        const url = `${this.url}${service ? service : ''}${path}`
        return await this.client({ url, method: 'DELETE', data, headers }).catch(e => {
          if (e.response) return e.response
          return { status: 500, data: { error: e.message } }
        })
      }
    }
  }

  async checkConnection () {
    const result = await axios.get(`${this.url}/api/health`).catch(_e => {
      return { status: 500 }
    })
    if (result.status === 500) {
      throw new Error('Could not find running server')
    }
  }

  async reset () {
    await dataGenerator.resetMockdata()
  }

  resetAuth () {
    delete this.headers['x-dev-user-id']
  }

  setUser (userId) {
    this.headers['x-dev-user-id'] = String(userId)
  }

  setAuth (preset) {
    const userId = authPresets[preset]
    if (!userId) {
      throw new Error(`Unknown auth preset: ${preset}. Available: ${Object.keys(authPresets).join(', ')}`)
    }
    this.setUser(userId)
  }

  setService (service) {
    this.service = service
  }

  addHeader (header) {
    Object.assign(this.headers, header)
  }

  setHeaders (headers) {
    this.headers = headers
  }

  async shutdownServer () {
    return axios({ method: 'GET', url: `${this.url}/shutdown` }).catch(_ => null)
  }
})()
