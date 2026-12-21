const {test} = require('node:test')
const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const {OAuth2Client} = require('google-auth-library')
process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = 'postgres://localhost:1/unused'
process.env.GOOGLE_CLIENT_ID = 'test.apps.googleusercontent.com'
const {sequelize, User} = require('../models')
const {authenticate} = require('../services/googleListener')

test('Google grants listener sessions only after verification and explicit linking', async t => {
  const profile = {email:'test@gmail.com', sub:'subject', email_verified:true}
  let claims = null, existing = null, linked = null
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({audience}) => {
    assert.equal(audience, process.env.GOOGLE_CLIENT_ID)
    if (!claims) throw Error('invalid')
    return {getPayload:()=>claims}
  })
  t.mock.method(sequelize,'transaction', async fn => fn({}))
  t.mock.method(sequelize.models.GoogleListener,'findByPk', async () => linked)
  t.mock.method(sequelize.models.GoogleListener,'create', async data => { linked = data })
  t.mock.method(User,'findOne',async ({where}) => where.role && existing?.role !== where.role ? null : existing)
  t.mock.method(User,'create',async data => { existing = {id:42,...data}; return existing })
  const attempt = async password => {
    const res = {status(code){this.code=code;return this},json(data){return {status:this.code,...data}}}
    return authenticate({is:()=>true,body:{credential:'test',password}},res,(_,user)=>({status:200,role:user.role}))
  }
  assert.equal((await attempt()).status,401)
  claims = {...profile,email_verified:false}
  assert.equal((await attempt()).status,403)
  claims = profile
  for(const role of ['artist','admin']) {
    existing = {role}
    assert.equal((await attempt()).status,403)
  }
  existing = {role:'user',id:7,email:profile.email,password:await bcrypt.hash('sample',4)}
  assert.equal((await attempt()).code,'LINK_REQUIRED')
  assert.equal((await attempt('wrong')).status,401)
  assert.equal(linked,null)
  assert.equal((await attempt('sample')).role,'user')
  assert.deepEqual(linked,{subject:profile.sub,userId:7})
  assert.equal((await attempt()).role,'user')
  existing.role='artist'
  assert.equal((await attempt()).status,403)
  linked = existing = null
  claims = {...profile,email:'test@example.org'}
  assert.equal((await attempt()).status,403)
  claims = profile
  assert.equal((await attempt()).role,'user')
  assert.equal(existing.isVerified,true)
  assert.equal(linked.userId,42)
  delete process.env.GOOGLE_CLIENT_ID
  assert.equal((await attempt()).status,503)
})
