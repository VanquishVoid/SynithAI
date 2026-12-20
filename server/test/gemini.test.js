const {test} = require('node:test')
const assert = require('node:assert/strict')
const nock = require('nock').default

process.env.GEMINI_API_KEY = 'local'
const {generateText} = require('../services/gemini')

test('Gemini can generate when the project has no access to Flash 2.5', async t => {
  nock.disableNetConnect()
  t.after(() => {
    nock.cleanAll()
    nock.enableNetConnect()
  })
  const provider = nock('https://generativelanguage.googleapis.com')
  provider.post(/models\/gemini-2\.5-flash(-lite)?:generateContent/).optionally().twice()
    .reply(404, {error: {code: 404, status: 'NOT_FOUND', message: 'Model not found'}})
  provider.post(/models\/gemini-3\.1-flash-lite:generateContent/).reply(200, {
    candidates: [{content: {role: 'model', parts: [{text: 'Upbeat pop'}]}}]
  })
  assert.equal(await generateText('Describe the track'), 'Upbeat pop')
})
