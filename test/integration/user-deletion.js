const { randomUUID } = require('crypto')
const { execFile } = require('child_process')
const { promisify } = require('util')
const prisma = require('../../srv/data/prisma')
const identityProvider = require('../identity-provider')

const { GET, POST, PUT, DELETE } = server.httpOperations()

const AUTHORIZATION_CODE = 'apple-code'
const withKey = (sessionKey) => ({ ...server.headers, authorization: `Bearer ${sessionKey}` })

const login = async (provider, sub) => {
  const idToken = await identityProvider.signToken(provider, { sub })
  const { data } = await POST(`/auth/login/${provider}`, { idToken, nonce: identityProvider.nonce, locale: 'de' })
  return { id: data.user.id, headers: withKey(data.sessionKey) }
}
const confirmation = async (sub, claims) => ({
  idToken: await identityProvider.signToken('apple', { sub, ...claims }),
  nonce: identityProvider.nonce,
  authorizationCode: AUTHORIZATION_CODE
})
// The server answers before it revokes the access
const waitForAppleCalls = async (count) => {
  while (identityProvider.requests.length < count) await new Promise(resolve => setTimeout(resolve, 10))
}
const deleteAccount = ({ headers }, body) => DELETE('/user/current', body, '/api', headers)

// Own exercise, used in an own plan and an own workout, plus favorite and note on a system exercise
const createTrainingData = async ({ headers }) => {
  const system = await prisma.exercise.findFirst({ where: { isSystem: true } })
  const ids = { exercise: randomUUID(), plan: randomUUID(), workout: randomUUID() }
  const planExercise = { id: randomUUID(), exerciseId: ids.exercise, sortOrder: 0 }
  const set = { id: randomUUID(), exerciseId: ids.exercise, setNumber: 1, targetMinReps: 8, targetMaxReps: 12, restSeconds: 90, sortOrder: 0 }
  const startedAt = new Date().toISOString()

  const results = [
    await POST('/exercises', { id: ids.exercise, name: 'Own', muscleGroups: ['CHEST'], category: 'COMPOUND' }, '/api', headers),
    await POST('/plans', { id: ids.plan, name: 'Own', exercises: [planExercise] }, '/api', headers),
    await POST('/workouts', {
      id: ids.workout,
      planId: ids.plan,
      planName: 'Own',
      startedAt,
      sets: [set],
      exercises: [{ id: randomUUID(), exerciseId: ids.exercise, warmupRestSeconds: 60 }]
    }, '/api', headers),
    await PUT(`/exercises/${system.id}/favorite`, { isFavorite: true }, '/api', headers),
    await POST(`/exercises/${system.id}/notes`, { id: randomUUID(), note: 'Own', createdAt: startedAt }, '/api', headers)
  ]
  expect(results.map(result => result.status), JSON.stringify(results.map(result => result.data.fieldErrors))).to.deep.equal([201, 201, 201, 200, 201])
}

const countData = async () => ({
  users: await prisma.user.count(),
  logins: await prisma.userLogin.count(),
  sessions: await prisma.userSession.count(),
  exercises: await prisma.exercise.count(),
  plans: await prisma.trainingPlan.count(),
  planExercises: await prisma.planExercise.count(),
  workouts: await prisma.workout.count(),
  sets: await prisma.workoutSet.count(),
  workoutExercises: await prisma.workoutExercise.count(),
  favorites: await prisma.userExerciseFavorite.count(),
  notes: await prisma.exerciseNote.count()
})

describe('Account deletion', () => {
  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    server.resetAuth()
    await createTrainingData(await login('google', 'bystander'))
  })

  beforeEach(() => {
    identityProvider.reset()
  })

  it('should delete everything of a Google user and nothing of others', async () => {
    const before = await countData()
    const user = await login('google', 'google-delete')
    await createTrainingData(user)

    expect((await deleteAccount(user)).status).to.equal(204)
    expect(await countData()).to.deep.equal(before)
    expect((await GET('/user/current', '/api', user.headers)).status).to.equal(401)
    expect(identityProvider.requests).to.deep.equal([])
  })

  it('should delete an Apple user after a fresh login and revoke the access at Apple', async () => {
    const before = await countData()
    const user = await login('apple', 'apple-delete')
    await createTrainingData(user)

    const result = await deleteAccount(user, await confirmation('apple-delete', { aud: env.appleServiceId }))
    expect(result.status).to.equal(204)
    expect(await countData()).to.deep.equal(before)

    await waitForAppleCalls(2)
    const [token, revoke] = identityProvider.requests
    expect(token.path).to.equal('/auth/token')
    expect(token.body).to.include({
      client_id: env.appleServiceId,
      redirect_uri: env.appleRedirectUrl,
      grant_type: 'authorization_code',
      code: AUTHORIZATION_CODE
    })
    expect(revoke.path).to.equal('/auth/revoke')
    expect(revoke.body).to.include({ client_id: env.appleServiceId, token: 'apple-refresh-token', token_type_hint: 'refresh_token' })

    const { payload, protectedHeader } = await identityProvider.verifyClientSecret(revoke.body.client_secret)
    expect(payload).to.include({ iss: env.appleTeamId, sub: env.appleServiceId })
    expect(protectedHeader.kid).to.equal(env.appleKeyId)
  })

  it('should delete the account although the revocation at Apple fails', async () => {
    const user = await login('apple', 'apple-no-revocation')
    identityProvider.revocationAvailable = false
    expect((await deleteAccount(user, await confirmation('apple-no-revocation'))).status).to.equal(204)
    expect(await prisma.user.count({ where: { id: user.id } })).to.equal(0)
    await waitForAppleCalls(1)

    // A code from iOS belongs to the bundle id and has no redirect URL
    const [token] = identityProvider.requests
    expect(token.path).to.equal('/auth/token')
    expect(token.body).to.include({ client_id: env.appleBundleId, code: AUTHORIZATION_CODE })
    expect(token.body).to.not.have.property('redirect_uri')
  })

  it('should delete nothing without a valid fresh login of the same Apple ID', async () => {
    const user = await login('apple', 'apple-keep')
    await login('apple', 'apple-other')
    await createTrainingData(user)
    const before = await countData()
    const valid = await confirmation('apple-keep')

    const bodies = [
      {},
      { ...valid, authorizationCode: undefined },
      { ...valid, nonce: 'other' },
      await confirmation('apple-other'),
      await confirmation('apple-keep', { exp: 1 }),
      await confirmation('apple-keep', { iat: Math.floor(Date.now() / 1000) - 10 * 60 })
    ]
    for (const body of bodies) {
      const result = await deleteAccount(user, body)
      expect(result.status).to.equal(403)
      expect(result.data.code).to.equal('FORBIDDEN')
    }
    expect(await countData()).to.deep.equal(before)
    expect(identityProvider.requests).to.deep.equal([])
  })

  it('should not delete the mock user', async () => {
    const result = await DELETE('/user/current')
    expect(result.status).to.equal(403)
    expect(await prisma.user.count({ where: { id: 1 } })).to.equal(1)
  })

  describe('Script link-login', () => {
    const linkLogin = (...args) => promisify(execFile)('node', ['scripts/link-login.js', ...args.map(String)])
      .then(() => 0, e => e.code)

    it('should move login and session to the existing user and delete the empty one', async () => {
      const user = await login('google', 'link')
      expect(await linkLogin(user.id, 1)).to.equal(0)
      expect((await GET('/user/current', '/api', user.headers)).data.id).to.equal(1)
      expect((await login('google', 'link')).id).to.equal(1)
      expect(await prisma.user.count({ where: { id: user.id } })).to.equal(0)
    })

    it('should change nothing for a user who has only a favorite', async () => {
      const user = await login('google', 'link-favorite')
      const exercise = await prisma.exercise.findFirst({ where: { isSystem: true } })
      await PUT(`/exercises/${exercise.id}/favorite`, { isFavorite: true }, '/api', user.headers)
      expect(await linkLogin(user.id, 1)).to.equal(1)
      expect((await login('google', 'link-favorite')).id).to.equal(user.id)
    })

    it('should change nothing for a user with training data, a missing or the same target', async () => {
      const user = await login('google', 'link-refused')
      expect(await linkLogin(user.id, 999999)).to.equal(1)
      expect(await linkLogin(user.id, user.id)).to.equal(1)
      await createTrainingData(user)
      expect(await linkLogin(user.id, 1)).to.equal(1)
      expect((await login('google', 'link-refused')).id).to.equal(user.id)
    })
  })
})
