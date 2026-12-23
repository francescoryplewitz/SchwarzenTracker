const prisma = require('../prisma')
const LOG = new Logger('SEED-USERS')

// Without a login the API runs every request as one user, so an empty database needs one
async function seedUser () {
  if (await prisma.user.count()) return
  await prisma.user.create({
    data: { firstName: 'Standard', lastName: 'User', email: 'user@example.com', roles: ['user'], externalId: 'user-001' }
  })
  LOG.info('User created')
}

module.exports = { seedUser }
