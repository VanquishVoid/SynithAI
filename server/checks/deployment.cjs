const {test} = require('node:test')
const assert = require('node:assert/strict')
const {once} = require('node:events')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')

// Use the real compiled client. No provider or database requests are needed.
for (const key of Object.keys(process.env)) {
  if (/^(STRIPE_|BREVO_|SMTP_|GEMINI_|GENIUS_|SYNITH_|DATABASE_URL|MAIL_FROM)/.test(key)) delete process.env[key]
}
Object.assign(process.env, {
  NODE_ENV:'production', SERVE_CLIENT:'true', CLIENT_URL:'https://test.example.org',
  DATABASE_URL:'postgres://127.0.0.1:1/unused', JWT_SECRET:'local-test-only'
})
const app = require('../app')
const index = readFileSync(join(__dirname,'../../client/dist/index.html'),'utf8')

test('deployed origin serves the client, its assets and browser deep links',async t=>{
  const server = app.listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  for (const path of ['/','/home','/login','/artist/apply','/admin','/verify-email/example',
    '/reset-password/example','/subscription/success?session_id=example','/subscription/cancel']) {
    const res = await fetch(base+path,{headers:{Accept:'text/html'}})
    assert.equal(res.status,200,path)
    assert.equal(await res.text(),index,path)
  }
  const assets = Array.from(index.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g),m=>m[1])
  assert.ok(assets.some(path=>path.endsWith('.js')))
  for (const path of assets) {
    const res = await fetch(base+path)
    assert.equal(res.status,200,path)
    assert.doesNotMatch(res.headers.get('content-type'),/text\/html/)
    await res.arrayBuffer()
  }
  for (const path of ['/api/not-a-route','/uploads/missing','/assets/missing.js','/.env','/server/.env']) {
    assert.equal((await fetch(base+path,{headers:{Accept:'text/html'}})).status,404,path)
  }
  assert.equal((await fetch(base+'/api/auth/me')).status,401)
  assert.deepEqual(await (await fetch(base+'/api/health')).json(),{status:'ok'})
  assert.deepEqual(await (await fetch(base+'/api/services')).json(),
    {billing:false,mail:false,gemini:false,storage:'disk'})
})
