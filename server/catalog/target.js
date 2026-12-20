const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')

module.exports = function target(mode) {
  assert.ok(['production','rehearsal'].includes(mode))
  const file = mode === 'production' ? '.env.local' : '.local-check/rehearsal.env'
  const config = require('dotenv').parse(fs.readFileSync(path.resolve(__dirname,'../..',file)))
  const branch = mode === 'production' ? 'br-snowy-sun-bifx3jd8' : process.env.SYNITH_REHEARSAL_BRANCH
  assert.ok(branch && (mode === 'production' || branch !== 'br-snowy-sun-bifx3jd8'))
  assert.equal(config.NEON_BRANCH_ID,branch)
  const url = new URL(config.DATABASE_URL_UNPOOLED)
  url.searchParams.set('sslmode','verify-full')
  process.env.DATABASE_URL = url.href
  process.env.DATABASE_URL_UNPOOLED = url.href
  process.env.DB_SSL = 'true'
  return config
}
