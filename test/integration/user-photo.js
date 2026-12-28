const { GET, PUT, DELETE } = server.httpOperations()
const prisma = require('../../srv/data/prisma')

const jpeg = (...bytes) => Buffer.from([0xff, 0xd8, 0xff, ...bytes]).toString('base64')

describe('User photo endpoints', () => {
  before(async function () {
    await server.checkConnection()
    server.setService('/api')
  })

  beforeEach(async () => {
    await server.reset()
    server.setAuth('standard')
  })

  it('should answer 404 without a photo', async () => {
    const result = await GET('/user/photo')
    expect(result.status).to.equal(404)
    expect(result.data.code).to.equal('NOT_FOUND')
  })

  it('should save a photo, replace it and tell since when it is current', async () => {
    const first = await PUT('/user/photo', { data: jpeg(1) })
    expect(first.status).to.equal(200)
    const second = await PUT('/user/photo', { data: jpeg(2) })
    expect(second.data.photoUpdatedAt > first.data.photoUpdatedAt).to.equal(true)

    expect((await GET('/user/photo')).data).to.deep.equal({ data: jpeg(2) })
    const user = (await GET('/user/current')).data
    expect(user.photoUpdatedAt).to.equal(second.data.photoUpdatedAt)
    expect(user).to.not.have.property('photo')
  })

  it('should keep the photos of users apart', async () => {
    await PUT('/user/photo', { data: jpeg(1) })
    server.setAuth('admin')
    expect((await GET('/user/photo')).status).to.equal(404)
  })

  it('should delete the photo, also when there is none', async () => {
    await PUT('/user/photo', { data: jpeg(1) })
    for (let run = 0; run < 2; run++) {
      const result = await DELETE('/user/photo')
      expect(result.status).to.equal(200)
      expect(result.data.photoUpdatedAt).to.equal(null)
    }
    expect((await GET('/user/photo')).status).to.equal(404)
    expect(await prisma.userPhoto.count()).to.equal(0)
  })

  for (const [name, body, code] of [
    ['no data', {}, 'REQUIRED'],
    ['data that is no JPEG', { data: Buffer.from('<svg/>').toString('base64') }, 'INVALID_TYPE'],
    ['data over 300 KB', { data: 'A'.repeat(400 * 1024 + 1) }, 'TOO_LONG']
  ]) {
    it(`should reject ${name}`, async () => {
      const result = await PUT('/user/photo', body)
      expect(result.status).to.equal(422)
      expect(result.data.fieldErrors).to.deep.equal({ data: code })
      expect(await prisma.userPhoto.count()).to.equal(0)
    })
  }
})
