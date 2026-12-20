const path = require('node:path')
const dotenv = require('dotenv')

// Prefer explicit deployment or test settings. Never combine two projects' URLs.
const { parsed: local = {} } = process.env.NODE_ENV === 'production' ? {} : dotenv.config({
  path: path.join(__dirname, '.env'), processEnv: {}
})
if (process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED) {
  delete local.DATABASE_URL
  delete local.DATABASE_URL_UNPOOLED
}
dotenv.populate(process.env, local)
if (process.env.DATABASE_URL_UNPOOLED && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required alongside DATABASE_URL_UNPOOLED')
}

if (!['test','production'].includes(process.env.NODE_ENV)) {
  const file = path.resolve(__dirname, '..', '.env.local')
  const { parsed } = dotenv.config({ path: file, processEnv: {} })
  if (process.env.STRIPE_DEV_WEBHOOK_ID) {
    const targets = [process.env.DATABASE_URL,process.env.DATABASE_URL_UNPOOLED].filter(Boolean)
    if (!targets.length) targets.push(parsed?.DATABASE_URL)
    const devHosts = [parsed?.DATABASE_URL,parsed?.DATABASE_URL_UNPOOLED].filter(Boolean)
      .map(value=>new URL(value).hostname)
    for (const connection of targets) {
      const host = connection && new URL(connection).hostname
      if (['localhost','127.0.0.1','[::1]'].includes(host)) continue
      if (parsed?.NEON_BRANCH !== 'development' || !devHosts.includes(host)) {
        throw new Error('Select the Neon development branch before starting sandbox billing.')
      }
    }
  }
  if (!process.env.DATABASE_URL && parsed?.NEON_BRANCH_ID && parsed.DATABASE_URL) {
    for (const key of ['DATABASE_URL', 'DATABASE_URL_UNPOOLED']) {
      if (!parsed[key]) continue
      const url = new URL(parsed[key])
      url.searchParams.set('sslmode', 'verify-full')
      process.env[key] = url.toString()
    }
    process.env.DB_SSL = 'true'
    // Scope the branch credentials to this app. Do not override other AWS profiles.
    if (parsed.AWS_ENDPOINT_URL_S3) module.exports.storage = parsed
  }
}

if (process.env.SYNITH_STORAGE === 'neon') module.exports.storage = process.env

const { SMTP_HOST, SMTP_USER, SMTP_PASS, MAIL_FROM, STRIPE_SECRET_KEY, STRIPE_PRICE_ID, STRIPE_WEBHOOK_SECRET, GEMINI_API_KEY } = process.env
const { BREVO_API_KEY, BREVO_FROM_EMAIL } = process.env
const brevo = Boolean(BREVO_API_KEY?.trim() && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(BREVO_FROM_EMAIL || ''))
const smtp = Boolean(SMTP_HOST && MAIL_FROM && Boolean(SMTP_USER) === Boolean(SMTP_PASS))
module.exports.mailProvider = brevo ? 'brevo' : smtp ? 'smtp' : null
module.exports.services = {
  mail: Boolean(module.exports.mailProvider),
  billing: Boolean(STRIPE_SECRET_KEY && STRIPE_PRICE_ID && STRIPE_WEBHOOK_SECRET),
  gemini: Boolean(GEMINI_API_KEY)
}
