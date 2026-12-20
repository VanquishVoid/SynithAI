const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const nock = require('nock').default

Object.assign(process.env, {
  NODE_ENV:'test', BREVO_API_KEY:'test-only', BREVO_FROM_EMAIL:'music@example.org',
  SMTP_HOST:'', MAIL_FROM:''
})
nock.disableNetConnect()
after(() => {
  nock.cleanAll()
  nock.enableNetConnect()
})
const {services} = require('../environment')
const mailer = require('../services/mailer')

test('Render can send optional verification over HTTPS without SMTP', async () => {
  assert.equal(services.mail, true)
  const url = 'https://music.example.org/verify-email/test-link'
  const sent = nock('https://api.brevo.com', {reqheaders:{'api-key':'test-only'}})
    .post('/v3/smtp/email', body =>
      body.sender.email === 'music@example.org' && body.sender.name === 'Synith AI' &&
      body.to.length === 1 && body.to[0].email === 'fan@example.org' &&
      body.subject.includes('Verify') && body.textContent.includes(url))
    .reply(201, {messageId:'accepted'})
  assert.equal(await mailer.sendVerificationEmail('fan@example.org',url), true)
  sent.done()
})

test('password reset emails explain the one-hour limit and are sent only once', async () => {
  const url = 'https://music.example.org/reset-password/test-link'
  const sent = nock('https://api.brevo.com')
    .post('/v3/smtp/email', body => body.to[0].email === 'fan@example.org' &&
      body.subject.includes('Reset') && body.textContent.includes(url) &&
      body.textContent.includes('one hour'))
    .reply(201, {messageId:'accepted'})
  assert.equal(await mailer.sendPasswordResetEmail('fan@example.org',url), true)
  sent.done()
})

test('reject a quota failure or redirect without passing a recovery link to another host', async () => {
  for (const status of [429,307]) {
    const rejected = nock('https://api.brevo.com').post('/v3/smtp/email')
      .reply(status, {}, {Location:'https://another.example.org/'})
    assert.equal(await mailer.sendPasswordResetEmail('fan@example.org','https://music.example.org/reset-password/test-link'), false)
    rejected.done()
  }
})
