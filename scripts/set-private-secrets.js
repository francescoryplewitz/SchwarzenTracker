const fs = require('fs')
const path = require('path')
require('dotenv').config()

const secrets = {
  db: {
    schema: process.env.DB_SCHEMA,
    type: process.env.DB_TYPE,
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_DATABASE
  },
  appleKeyId: process.env.APPLE_KEY_ID,
  appleSignInKey: process.env.APPLE_SIGN_IN_KEY,
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  domain: process.env.DOMAIN,
  stage: process.env.STAGE
}
console.log('----Setting Secrets----')
console.log(`Example secret: DB:SCHEMA = ${process.env.DB_SCHEMA}`)

fs.writeFileSync(path.resolve(__dirname, '../.env'), `DATABASE_URL=${secrets.db.type}://${secrets.db.username}:${secrets.db.password}@${secrets.db.host}:${secrets.db.port}/${secrets.db.database}?schema=${secrets.db.schema}`)
fs.writeFileSync(path.resolve(__dirname, '../.secrets-private.json'), JSON.stringify(secrets))
