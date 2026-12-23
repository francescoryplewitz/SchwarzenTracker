global.env = require('../srv/server/enviroment')
global.Logger = require('../srv/server/logger')

const prisma = require('../srv/data/prisma')
const { seedUser } = require('../srv/data/seed/users')
const { seedExercises } = require('../srv/data/seed/exercises')
const { seedPlans } = require('../srv/data/seed/plans')
const LOG = new Logger('SEED')

const seed = async () => {
  await seedUser()
  await seedExercises()
  await seedPlans()
  LOG.info('Seed complete')
}

seed()
  .catch((e) => {
    LOG.error(`Seed failed: ${e.stack}`)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
