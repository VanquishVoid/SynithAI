const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { SMTPServer } = require('smtp-server')
const { once } = require('node:events')
const fs = require('node:fs')
const path = require('node:path')
assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a local disposable PostgreSQL database. See README.md.')
const url = new URL(process.env.TEST_DATABASE_URL)
assert.equal(url.search, '', 'Test URLs cannot override connection settings')
assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname), 'Use disposable local PostgreSQL')
const schema = 'test_' + require('node:crypto').randomBytes(8).toString('hex')
Object.assign(process.env, {
  DATABASE_URL: url.href, PGOPTIONS: '-c search_path=' + schema, DB_SSL:'false',
  JWT_SECRET: 'only-for-local-integration-tests', NODE_ENV:'test',
  CLIENT_URL:'http://localhost:5173', STRIPE_SECRET_KEY:'sk_test_local',
  STRIPE_PRICE_ID:'price_local', STRIPE_WEBHOOK_SECRET:'whsec_test',
  GEMINI_API_KEY:'local', GENIUS_ACCESS_TOKEN:'local', SYNITH_STORAGE:'', UPLOAD_DIR:fs.mkdtempSync(path.join(require('node:os').tmpdir(),'synith-')),
  SMTP_HOST:'127.0.0.1', SMTP_USER:'', SMTP_PASS:'', MAIL_FROM:'dev@example.org',
})
const inbox = []
let offline = false
const smtp = new SMTPServer({
  disableReverseLookup:true, closeTimeout:100, disabledCommands:['AUTH','STARTTLS'],
  onData(stream, session, done) {
    let text = ''
    stream.on('data', chunk => text += chunk)
    stream.on('end', () => {
      if (offline) return done(new Error('Unavailable'))
      inbox.push(text.replace(/=\r?\n/g,''))
      done()
    })
  }
})
let server, db, base
before(async () => {
  await new Promise(resolve => smtp.listen(0,'127.0.0.1',resolve))
  process.env.SMTP_PORT = String(smtp.server.address().port)
  db = require('../models')
  await db.sequelize.createSchema(schema)
  const [[row]] = await db.sequelize.query('SELECT current_schema() AS name')
  assert.equal(row.name,schema)
  const migrate = require('../migrate')
  await migrate()
  await migrate()
  server = require('../app').listen(0,'127.0.0.1')
  await once(server,'listening')
  base = 'http://127.0.0.1:' + server.address().port + '/api/'
})
after(async () => {
  server?.close()
  smtp.close()
  if (db) {
    await db.sequelize.query('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE')
    await db.sequelize.close()
  }
  fs.rmSync(process.env.UPLOAD_DIR,{recursive:true})
})
async function api(route, body, token, status=200, method=body?'POST':'GET') {
  const res = await fetch(base+route, {method,headers:{
    'Content-Type':'application/json', Authorization:'Bearer '+(token || '')
  },body:JSON.stringify(body)})
  const data = await res.json()
  assert.equal(res.status,status,route + ' ' + (data.message || ''))
  return data
}
const credentials = {username:'listener',email:'listener@example.org',password:'sample-password'}
async function register(user) {
  await api('auth/register',user,null,201)
  await api('auth/login',user,null,403)
  const token = inbox.at(-1).match(/verify-email\/([a-f0-9]+)/)[1]
  await api('auth/verify-email',{token})
  await api('auth/verify-email',{token},null,400)
  return api('auth/login', user)
}
test('registration requires a delivered verification link and password reset is single use',async()=>{
  await register(credentials)
  await api('auth/forgot-password',{email:credentials.email})
  const token = inbox.at(-1).match(/reset-password\/([a-f0-9]+)/)[1]
  const body = {token,newPassword:'replacement-pass'}
  await api('auth/reset-password',body)
  await api('auth/reset-password',body,null,400)
  await api('auth/login',{...credentials,password:body.newPassword})
  offline = true
  try {
    const known = await api('auth/forgot-password',{email:credentials.email})
    const unknown = await api('auth/forgot-password',{email:'missing@example.org'})
    assert.deepEqual(known,unknown)
    await api('auth/register',{...credentials,email:'offline@example.org'},null,503)
  } finally { offline = false }
  const email = 'offline@example.org'
  await api('auth/resend-verification',{email})
  await api('auth/verify-email',{token:inbox.at(-1).split('verify-email/')[1].trim()})
  const login = await api('auth/login',{...credentials,email})
  await api('auth/profile',{bio:'New bio'},login.token,200,'PUT')
  assert.equal((await api('auth/me',undefined,login.token)).bio,'New bio')
  await api('auth/change-password',{currentPassword:credentials.password,newPassword:'second-password'},login.token,200,'PUT')
  await api('auth/login',{email,password:'second-password'})
})

const nock = require('nock').default
nock.disableNetConnect()
nock.enableNetConnect('127.0.0.1')
const stripe = require('stripe')('sk_test_local')
const subscription = {id:'sub_1',customer:'cus_1',status:'active',items:{data:[{
  price:{id:'price_local'},current_period_end:2000000000
}]}}
async function webhook(type, object, status=200) {
  const payload = JSON.stringify({type,data:{object}})
  const signature = stripe.webhooks.generateTestHeaderString({payload,secret:'whsec_test'})
  const res = await fetch(base+'stripe/webhook',{method:'POST',body:payload,
    headers:{'Content-Type':'application/json','Stripe-Signature':signature}})
  assert.equal(res.status,status)
}
test('billing checks account ownership, reconciles paid and canceled plans and retries failures',async()=>{
  const {token,user} = await register({...credentials,email:'billing@example.org',username:'billing'})
  const billing = nock('https://api.stripe.com')
  billing.post('/v1/customers').matchHeader('idempotency-key','synith-customer-'+user.id)
    .twice().delay(75).reply(200,{id:'cus_1'})
  billing.post('/v1/checkout/sessions').twice().reply(200,{url:'https://checkout.example.org'})
  await Promise.all([1,2].map(() => api('stripe/create-checkout-session',{},token)))
  function session(customer) {
    nock('https://api.stripe.com').get('/v1/checkout/sessions/cs_1').query(true).reply(200,{
      mode:'subscription',payment_status:'paid',status:'complete',customer,subscription,metadata:{userId:String(user.id)}
    })
  }
  billing.post('/v1/billing_portal/sessions').reply(200,{url:'https://portal.example.org'})
  assert.equal((await api('stripe/portal',{},token)).url,'https://portal.example.org')
  session('cus_other')
  await api('stripe/verify-session',{sessionId:'cs_1'},token,403)
  session('cus_1')
  await api('stripe/verify-session',{sessionId:'cs_1'},token)
  assert.equal((await api('stripe/status',undefined,token)).status,'premium')
  const unsigned = await fetch(base+'stripe/webhook',{method:'POST',body:'{}',headers:{'Content-Type':'application/json'}})
  assert.equal(unsigned.status,400)
  await api('stripe/verify-session',{},token,400)
  billing.get('/v1/subscriptions/sub_1').twice().reply(200,subscription)
  const checkout = {customer:'cus_1',subscription:'sub_1',mode:'subscription',
    payment_status:'paid',metadata:{userId:String(user.id)}}
  await webhook('checkout.session.completed',checkout)
  await webhook('checkout.session.completed',checkout)
  assert.equal((await api('stripe/status',undefined,token)).status,'premium')
  billing.get('/v1/subscriptions/sub_1').reply(200,{...subscription,status:'unpaid'})
  await webhook('customer.subscription.updated',subscription)
  assert.equal((await api('stripe/status',undefined,token)).status,'free')
  billing.get('/v1/subscriptions/sub_1').reply(200,subscription)
  await webhook('customer.subscription.updated',subscription)
  assert.equal((await api('stripe/status',undefined,token)).status,'premium')
  billing.get('/v1/subscriptions/sub_1').reply(200,{...subscription,status:'past_due'})
  await webhook('invoice.payment_failed',{customer:'cus_1',subscription:'sub_1'})
  assert.equal((await api('stripe/status',undefined,token)).status,'free')
  nock('https://api.stripe.com').get('/v1/subscriptions/sub_1').reply(404,{error:{message:'missing'}})
  await webhook('invoice.paid',{customer:'cus_1',parent:{subscription_details:{subscription:'sub_1'}}},500)
  billing.get('/v1/subscriptions/sub_1').reply(200,subscription)
  await webhook('invoice.paid',{customer:'cus_1',parent:{subscription_details:{subscription:'sub_1'}}})
  assert.equal((await api('stripe/status',undefined,token)).status,'premium')
  await webhook('customer.subscription.deleted',subscription)
  assert.equal((await api('stripe/status',undefined,token)).status,'free')
})

test('moderation publishes an uploaded track, public catalog, library, playlist and usage limits',async()=>{
  const artist = await register({...credentials,username:'Artist',email:'artist@example.org'})
  const admin = await register({...credentials,username:'Admin',email:'admin@example.org'})
  await db.User.update({role:'admin'},{where:{id:admin.user.id}})
  const {token:staff} = await api('auth/login',{...credentials,email:'admin@example.org'})
  await api('admin/stats',undefined,artist.token,403)
  await api('artist/apply',{realName:'Example',artistName:'Artist',bio:'bio',genre:'Pop',reason:'release music'},artist.token,201)
  const [app] = await api('admin/applications',undefined,staff)
  await api('admin/applications/'+app.id+'/approve',{},staff)
  const form = new FormData()
  form.set('title','First track')
  form.set('genre','Pop')
  form.set('lyrics','[00:03.00]First line')
  form.set('audio',new Blob(['ID3test'],{type:'audio/mpeg'}),'clip.mp3')
  const upload = await fetch(base+'artist/upload',{method:'POST',headers:{Authorization:'Bearer '+artist.token},body:form})
  assert.equal(upload.status,201)
  const [song] = await api('admin/pending-songs',undefined,staff)
  await api('admin/song/'+song.id+'/approve',{},staff)
  const catalog = await api('catalog')
  assert.equal(catalog.songs[0].title,'First track')
  assert.equal(catalog.artists[0].username,'Artist')
  const {token,user} = await register({...credentials,email:'player@example.org'})
  const like = 'library/likes/'+song.id
  await api(like,{},token)
  assert.deepEqual(await api('library/likes',undefined,token),[song.id])
  await api(like,{},token)
  assert.deepEqual(await api('library/likes',undefined,token),[])
  await api('playlist',{name:'Mix'},token,201)
  const [mix] = await api('playlist/my',undefined,token)
  await api('playlist/'+mix.id+'/songs',{songId:song.id},token,201)
  const play = 'songs/'+song.id
  await db.User.update({skipsUsed:6,dailyPlays:19,lastResetDate:new Date().toISOString().slice(0,10),
    skipWindow:new Date(Date.now()-3600000)},{where:{id:user.id}})
  const stats = await api('songs/my-usage',undefined,token)
  assert.equal(stats.skipsRemaining,6)
  assert.equal(stats.playsRemaining,1)
  for(let i=0;i<6;i++) await api(play+'/skip',{},token)
  await api(play+'/skip',{},token,403)
  const {album} = await api('albums',{title:'First'},artist.token,201)
  const albumPath = 'albums/'+album.id
  await api(albumPath+'/songs',{songId:song.id},artist.token,201)
  await api('artist/'+artist.user.id+'/follow',{},token)
  const wait = fetch(base+'auth/notifications/wait',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(4000)})
  await api(albumPath+'/publish',{},artist.token)
  assert.equal((await wait).status,204)
  const [notice] = await api('auth/notifications',undefined,token)
  assert.ok(notice)
  await api('auth/notifications/'+notice.id+'/read',{},token,200,'PUT')
  assert.ok((await api('auth/notifications',undefined,token))[0].isRead)
  await api('auth/notifications/'+notice.id,undefined,token,200,'DELETE')
  const profile = await api('auth/artist/Artist',undefined,token)
  assert.equal(profile.followerCount,1)
  assert.equal(profile.albums[0].id,album.id)
  assert.equal((await api('artist/'+artist.user.id+'/notifications',{},token,200,'PUT')).notifications,false)
  await api('artist/'+artist.user.id+'/follow',undefined,token,200,'DELETE')
  await api(albumPath+'/unpublish',{},artist.token)
  assert.equal((await api('albums/published',undefined,token)).length,0)
  await api(albumPath+'/publish',{},artist.token)
  await api('library/save-album/'+album.id,{},token)
  assert.deepEqual(await api('library/saved',undefined,token),{albums:[album.id],playlists:[]})
  const requests = await Promise.all([1,2].map(() => fetch(base+play+'/play',{
    method:'POST',headers:{Authorization:'Bearer '+token}
  })))
  assert.deepEqual(requests.map(r=>r.status).sort(),[200,403])
  const result = await requests.find(r=>r.ok).json()
  assert.equal((await api('songs/history',undefined,token))[0].id,song.id)
  assert.equal((await api('artist/insights',undefined,artist.token)).listeners,1)
  assert.equal(result.dailyPlays,20)
  assert.ok(result.streamUrl)
  const partial = await fetch(new URL(result.streamUrl,base),{headers:{Range:'bytes=0-2'}})
  assert.equal(partial.status,206)
  assert.equal(await partial.text(),'ID3')
  await api('ai/for-you',{},token,403)
  await db.User.update({subscriptionStatus:'premium'},{where:{id:artist.user.id}})
  const lyrics = await api('songs/lyrics?songId='+song.id,undefined,artist.token)
  assert.equal(lyrics.lyrics,'[00:03.00]First line')
  const external = 'songs/lyrics?artist=Studio&title=Demo'
  await api(external,undefined,token,403)
  nock('https://api.lyrics.ovh').get('/v1/Studio/Demo').reply(200,{lyrics:'Verse one\r\nVerse two'})
  const fromProvider = await api(external,undefined,artist.token)
  assert.equal(fromProvider.lyrics,'Verse one\nVerse two')
  assert.equal(fromProvider.source,'lyrics.ovh')
  nock('https://api.lyrics.ovh').get('/v1/Studio/Demo').reply(200,{lyrics:null})
  nock('https://api.genius.com').get('/search').query({q:'Studio Demo'}).reply(200,{
    response:{hits:[{result:{url:'https://genius.com/studio-demo',title:'Demo',primary_artist:{name:'Studio'}}}]}
  })
  nock('https://genius.com').get('/studio-demo').reply(200,'<div data-lyrics-container="true">Test verse</div>')
  const fromFallback = await api(external,undefined,artist.token)
  assert.equal(fromFallback.source,'genius')
  assert.equal(fromFallback.lyrics,'Test verse')
  await api('ai/mood-queue',{},artist.token,400)
  await api('ai/write-description',{title:'Demo'},artist.token,400)
  for (const endpoint of ['for-you','mood-queue','write-description']) {
    const answer = {songs:[{id:song.id}],reason:'Example',description:'Test description'}
    nock('https://generativelanguage.googleapis.com').post(/generateContent/).reply(200,{
      candidates:[{content:{role:'model',parts:[{text:JSON.stringify(answer)}]}}]
    })
    const data = await api('ai/'+endpoint,{mood:'Relaxed',title:'Demo',genre:'Pop'},artist.token)
    if (endpoint === 'write-description') assert.equal(data.description,answer.description)
    else assert.equal(data.songs[0].id,song.id)
  }
  for (const endpoint of ['for-you','mood-queue','write-description']) {
    nock('https://generativelanguage.googleapis.com').post(/generateContent/).twice().reply(503,{error:{message:'Offline'}})
    const fallback = await api('ai/'+endpoint,{mood:'Chill',title:'Demo',genre:'Pop'},artist.token)
    assert.equal(fallback.source,'local')
    if (endpoint==='write-description') assert.match(fallback.description,/Demo/)
    else assert.equal(fallback.songs[0].id,song.id)
  }
  assert.equal((await api('admin/stats',undefined,staff)).revenue,199)
  assert.ok(nock.isDone())
  await api(play+'/play',{},token,403)
  await api(like,{},token)
  await api('artist/song/'+song.id,undefined,artist.token,200,'DELETE')
  assert.equal((await api('admin/delete-requests',undefined,staff))[0].id,song.id)
  await api('admin/song/'+song.id,undefined,staff,200,'DELETE')
  assert.deepEqual(await api('library/likes',undefined,token),[])
  await api(albumPath,undefined,artist.token,200,'DELETE')
  await api('playlist/'+mix.id,undefined,token,200,'DELETE')
})

test('playlist validation preserves the previous cover, name and visibility on invalid edits',async()=>{
  const {token} = await register({...credentials,email:'cover@example.org',username:'Cover'})
  const {playlist} = await api('playlist',{name:'With cover'},token,201)
  async function edit(name) {
    const form = new FormData()
    form.set('name',name)
    form.set('cover',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'cover.png')
    return fetch(base+'playlist/'+playlist.id,{method:'PUT',body:form,headers:{Authorization:'Bearer '+token}})
  }
  await api('playlist',{name:'x'.repeat(101)},token,400)
  const limit = '🎵'.repeat(100)
  const max = await api('playlist',{name:' '+limit+' ',visibility:'public'},token,201)
  assert.equal(max.playlist.name,limit)
  const route = 'playlist/'+max.playlist.id
  await api(route,{name:'  '},token,400,'PUT')
  await api(route,{name:limit+'x'},token,400,'PUT')
  const changed = await api(route,{description:'Details'},token,200,'PUT')
  assert.equal(changed.playlist.visibility,'public')
  assert.equal(changed.playlist.name,limit)
  const updated = await (await edit('New title')).json()
  const url = new URL('/uploads/covers/'+updated.playlist.coverPath,base)
  assert.equal((await fetch(url)).status,200)
  assert.equal((await edit('a'.repeat(600))).status,400)
  assert.equal((await fetch(url)).status,200)
  await edit('Replacement')
  assert.equal((await fetch(url)).status,404)
})

test('catalog recovery is repeatable and preserves each uploaded file and album relationship',async()=>{
  const { readCatalog, importCatalog } = require('../catalog/import')
  const rows = await readCatalog()
  assert.equal(rows.length,45)
  assert.equal(new Set(rows.map(r=>r.sha256)).size,42)
  await importCatalog(rows)
  await importCatalog(rows)
  const catalog = await api('catalog')
  assert.equal(catalog.songs.length,45)
  assert.equal(catalog.artists.filter(a=>a.username==='Radiohead').length,1)
  await api('auth/login',{email:'radiohead@catalog.invalid',password:'!'},null,401)
  const {token} = await register({...credentials,email:'library@example.org',username:'Reader'})
  const albums = await api('albums/published',undefined,token)
  const bends = albums.find(album=>album.title==='The Bends')
  assert.equal(bends.tracks.length,12)
  assert.equal(albums.flatMap(a=>a.tracks).length,45)
  assert.equal(new Set(albums.flatMap(a=>a.tracks.map(t=>t.songId))).size,45)
  await assert.rejects(importCatalog(rows.slice(0,2)))
  const yellow = rows.find(row=>row.title==='Yellow')
  const location = path.join(process.env.UPLOAD_DIR,'songs',yellow.filePath)
  fs.mkdirSync(path.dirname(location),{recursive:true})
  fs.copyFileSync(path.join(require('../catalog/import').directory,'songs',yellow.filePath),location)
  const local = await fetch(new URL(require('../media').streamUrl(yellow.filePath),base),{headers:{Range:'bytes=0-9'}})
  assert.equal(local.headers.get('content-type'),'audio/mp4')
  assert.equal(local.status,206)
  await local.arrayBuffer()
  const track = bends.tracks[0].song
  const {streamUrl} = await api('songs/'+track.id+'/play',{},token)
  const audio = new URL(streamUrl,base)
  const store = require('../cloud')({
    AWS_ENDPOINT_URL_S3:'https://storage.example.org', AWS_REGION:'ap-southeast-1',
    AWS_ACCESS_KEY_ID:'local', AWS_SECRET_ACCESS_KEY:'local'
  })
  nock('https://storage.example.org').get('/synith-media/songs/'+track.filePath)
    .query(true).matchHeader('range','bytes=0-2')
    .reply(206,'ID3',{'Content-Type':'audio/mpeg','Content-Range':'bytes 0-2/100','Content-Length':'3'})
  const app = require('../app')
  app.locals.synithStorage = store
  try {
    const res = await fetch(audio,{headers:{Range:'bytes=0-2'}})
    assert.equal(res.status,206)
    assert.equal(res.headers.get('content-range'),'bytes 0-2/100')
    assert.equal(await res.text(),'ID3')
    assert.ok(nock.isDone())
  } finally {
    delete app.locals.synithStorage
  }
})

test('admin bootstrap creates a verified login and never replaces an account', async () => {
  const createAdmin = require('../catalog/administrator')
  const login = {email:'bootstrap@example.org', password:require('node:crypto').randomBytes(24).toString('base64')}
  await createAdmin(login)
  const {token,user} = await api('auth/login',login)
  assert.equal(user.role,'admin')
  await api('admin/stats',undefined,token)
  await assert.rejects(createAdmin({...login,password:login.password+'2'}))
  await assert.rejects(createAdmin({...login,email:credentials.email.toUpperCase()}))
  await api('auth/login',login)
  assert.equal((await db.User.findOne({where:{email:credentials.email}})).role,'user')
})
test('a direct URL without a matching pooled setting cannot silently select another branch', () => {
  const {spawnSync} = require('node:child_process')
  const child = spawnSync(process.execPath,['-e',"require('./environment')"],{
    cwd:path.resolve(__dirname,'..'), encoding:'utf8',
    env:{...process.env,DATABASE_URL:'',DATABASE_URL_UNPOOLED:'postgres://localhost/isolated'}
  })
  assert.notEqual(child.status,0)
  assert.match(child.stderr,/DATABASE_URL is required/)
})

test('health, public catalog and account settings work with real HTTP and image uploads',async()=>{
  assert.deepEqual(await api('services'),{mail:true,billing:true,gemini:true,storage:'disk'})
  assert.deepEqual(await api('health'),{status:'ok'})
  const {token} = await register({...credentials,username:'Picture',email:'picture@example.org'})
  await api('auth/me',undefined,null,401)
  await api('admin/users',undefined,token,403)
  await api('auth/profile',{username:'  '},token,400,'PUT')
  await api('auth/change-password',{currentPassword:'wrong',newPassword:'updated-password'},token,401,'PUT')
  const form = new FormData()
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')
  form.set('avatar',new Blob([png],{type:'image/png'}),'avatar.png')
  form.set('username','Photo Listener')
  const response = await fetch(base+'auth/profile',{method:'PUT',body:form,headers:{Authorization:'Bearer '+token}})
  assert.equal(response.status,200)
  const profile = await api('auth/me',undefined,token)
  assert.equal(profile.username,'Photo Listener')
  const avatar = await fetch(new URL('/uploads/avatars/'+profile.avatarPath,base))
  assert.equal(avatar.headers.get('content-type'),'image/png')
  assert.deepEqual(Buffer.from(await avatar.arrayBuffer()),png)
  const catalog = await api('catalog')
  assert.ok(catalog.songs.every(s=>!s.filePath && !s.streamUrl))
  assert.ok(catalog.artists.every(a=>!a.email && !a.password))
})

test('an applicant can reapply, revise rejected music and receive moderation decisions',async()=>{
  const account = {...credentials,username:'Editor',email:'editor@example.org'}
  const candidate = await register(account)
  const staffLogin = {email:'staff@example.org',password:require('node:crypto').randomBytes(24).toString('hex')}
  await require('../catalog/administrator')(staffLogin)
  const {token:staff} = await api('auth/login',staffLogin)
  const users = await api('admin/users',undefined,staff)
  assert.ok(users.some(u=>u.id===candidate.user.id))
  assert.ok(users.every(u=>!u.password && !u.email.endsWith('@catalog.invalid')))
  const application = {realName:'Editor',artistName:'Studio',genre:'Jazz',bio:'bio',reason:'share'}
  const status = () => api('artist/apply/status',undefined,candidate.token)
  await api('artist/apply',application,candidate.token,201)
  await api('artist/apply',application,candidate.token,409)
  await api('admin/applications/'+(await status()).id+'/reject',{note:'Update bio'},staff)
  assert.equal((await status()).status,'rejected')
  await api('artist/apply',{...application,bio:'Jazz singer'},candidate.token,201)
  await api('admin/applications/'+(await status()).id+'/approve',{},staff)
  const {token} = await api('auth/login',account)
  const body = new FormData()
  body.set('title','Demo')
  body.set('audio',new Blob(['ID3demo'],{type:'audio/mpeg'}),'demo.mp3')
  body.set('cover',new Blob(['cover'],{type:'image/png'}),'cover.png')
  const uploaded = await fetch(base+'artist/upload',{method:'POST',body,headers:{Authorization:'Bearer '+token}})
  assert.equal(uploaded.status,201)
  const {song} = await uploaded.json()
  const cover = await fetch(base+'songs/cover/'+song.coverPath)
  assert.equal(cover.status,200)
  assert.equal(await cover.text(),'cover')
  const review = 'admin/song/'+song.id
  const edit = 'artist/song/'+song.id
  const mine = async () => (await api('artist/my-songs',undefined,token))[0]
  await api(review+'/reject',{note:'Revise'},staff)
  assert.equal((await mine()).status,'rejected')
  await api(edit,{title:'Remastered'},token,200,'PUT')
  assert.equal((await mine()).status,'pending')
  await api(review,{genre:'Jazz'},staff,200,'PUT')
  await api(review+'/approve',{},staff)
  const approved = (await api('songs/approved',undefined,token)).find(s=>s.id===song.id)
  assert.equal(approved.title,'Remastered')
  assert.equal(approved.genre,'Jazz')
  const listener = await register({...credentials,username:'Fan',email:'fan@example.org'})
  const fan = listener.token
  const artistPath = 'artist/'+candidate.user.id
  await api(artistPath+'/follow',{},fan)
  assert.equal((await api(artistPath+'/follow-status',undefined,fan)).isFollowing,true)
  assert.equal((await api('artist/following/all',undefined,fan))[0].id,candidate.user.id)
  assert.equal((await api('artist/my-followers-count',undefined,token)).count,1)
  await api(artistPath+'/follow',{},fan,409)
  await api('albums',{title:'No artist profile'},fan,403)
  const {album} = await api('albums',{title:'Session'},token,201)
  const record = 'albums/'+album.id
  await api(record+'/publish',{},token,400)
  await api(record,{title:'Live session'},token,200,'PUT')
  assert.equal((await api('albums/my',undefined,token))[0].title,'Live session')
  await api(record+'/songs',{songId:song.id},token,201)
  await api(record+'/songs',{songId:song.id},token,409)
  await api(record+'/publish',{},token)
  assert.equal((await api(record,undefined,fan)).tracks[0].song.title,'Remastered')
  const {playlist} = await api('playlist',{name:'Songs to share'},fan,201)
  const mix = 'playlist/'+playlist.id
  const shared = async () => (await api('playlist/public',undefined,token)).find(p=>p.id===playlist.id)
  assert.equal(await shared(),undefined)
  await api(mix+'/songs',{songId:song.id},fan,201)
  await api(mix+'/songs',{songId:song.id},fan,409)
  await api(mix,{name:'Shared',visibility:'public'},fan,200,'PUT')
  assert.equal((await shared()).tracks[0].song.id,song.id)
  const save = 'library/save-playlist/'+playlist.id
  assert.equal((await api(save,{},token)).saved,true)
  assert.deepEqual((await api('library/saved',undefined,token)).playlists,[playlist.id])
  assert.equal((await api(save,{},token)).saved,false)
  const like = 'library/likes/'+song.id
  await api(like,{},fan)
  const draft = (await api('albums',{title:'Pending album'},token,201)).album
  await api('albums/'+draft.id+'/songs',{songId:song.id},token,201)
  await api(edit,{title:'Second revision'},token,200,'PUT')
  await api('songs/'+song.id+'/play',{},fan,404)
  const assertVisible = async count => {
    const albums = await api('albums/published',undefined,fan)
    const profile = await api('auth/artist/Editor',undefined,fan)
    assert.equal(albums.find(a=>a.id===album.id).tracks.length,count)
    assert.equal((await api(record,undefined,fan)).tracks.length,count)
    assert.equal(profile.albums.find(a=>a.id===album.id).tracks.length,count)
    assert.equal((await shared()).tracks.length,count)
    assert.equal((await api('playlist/my',undefined,fan)).find(p=>p.id===playlist.id).tracks.length,count)
    const owner = await api('auth/artist/Fan',undefined,token)
    assert.equal(owner.playlists.find(p=>p.id===playlist.id).tracks.length,count)
  }
  await assertVisible(0)
  assert.deepEqual(await api('library/likes',undefined,fan),[])
  await api(like,{},fan,404)
  await api('albums/'+draft.id+'/publish',{},token,400)
  await api(edit,undefined,token,409,'DELETE')
  await api(review+'/reject-delete',{},staff,409)
  await api(review+'/approve',{},staff)
  await assertVisible(1)
  assert.deepEqual(await api('library/likes',undefined,fan),[song.id])
  await api(mix+'/songs/'+song.id,undefined,fan,200,'DELETE')
  assert.equal((await shared()).tracks.length,0)
  await api(record+'/songs/'+song.id,undefined,token,200,'DELETE')
  assert.equal((await api(record,undefined,token)).tracks.length,0)
  await api(edit,undefined,token,200,'DELETE')
  await api(review+'/reject-delete',{},staff)
  assert.equal((await mine()).status,'approved')
  const notices = () => api('auth/notifications',undefined,token)
  assert.equal((await notices()).length,4)
  await api('auth/notifications/read-all',{},token,200,'PUT')
  assert.ok((await notices()).every(n=>n.isRead))
  await api('auth/notifications',undefined,token,200,'DELETE')
  assert.deepEqual(await notices(),[])
})

test('the listener client can reach the API and the free plan rejects premium-only requests',async()=>{
  const preflight = await fetch(base+'auth/me',{method:'OPTIONS',headers:{
    Origin:'http://localhost:5173','Access-Control-Request-Method':'GET',
    'Access-Control-Request-Headers':'authorization,content-type'
  }})
  assert.equal(preflight.status,204)
  assert.equal(preflight.headers.get('access-control-allow-origin'),'http://localhost:5173')
  const login = {...credentials,username:'New listener',email:'basic@example.org'}
  const {token} = await register(login)
  await api('auth/register',login,null,409)
  await api('auth/login',{...login,password:'incorrect'},null,401)
  assert.equal((await api('stripe/status',undefined,token)).status,'free')
  await api('ai/mood-queue',{mood:'Focus'},token,403)
  await api('ai/write-description',{title:'Sample',genre:'Rock'},token,403)
  await api('songs/lyrics?artist=Studio&title=Demo',undefined,token,403)
  const allowance = await api('songs/my-usage',undefined,token)
  assert.equal(allowance.playsRemaining,20)
  assert.equal(allowance.skipsRemaining,6)
  assert.deepEqual(await api('songs/history',undefined,token),[])
  await api('artist/apply',{},token,400)
  await api('playlist',{name:'    '},token,400)
})

test('cloud uploads are available without local disk and a failed replacement leaves the old avatar intact',async()=>{
  const {token} = await register({...credentials,username:'Cloud',email:'cloud@example.org'})
  const app = require('../app')
  const endpoint = 'https://storage.example.org'
  const storage = require('../cloud')({
    AWS_ENDPOINT_URL_S3:endpoint, AWS_REGION:'ap-southeast-1',
    AWS_ACCESS_KEY_ID:'local', AWS_SECRET_ACCESS_KEY:'local'
  })
  const key = /^\/synith-media\/avatars\/[a-f0-9-]+\.png$/
  const upload = () => {
    const body = new FormData()
    body.set('avatar',new Blob(['avatar'],{type:'image/png'}),'avatar.png')
    return fetch(base+'auth/profile',{method:'PUT',body,headers:{Authorization:'Bearer '+token}})
  }
  app.locals.synithStorage = storage
  try {
    const bucket = nock(endpoint)
    bucket.put(key,'avatar').query(true).reply(200)
    const response = await upload()
    assert.equal(response.status,200)
    const {user} = await response.json()
    assert.equal(fs.existsSync(path.join(process.env.UPLOAD_DIR,'avatars',user.avatarPath)),false)
    bucket.get('/synith-media/avatars/'+user.avatarPath).query(true).reply(200,'avatar',{'Content-Type':'image/png'})
    assert.equal(await (await fetch(new URL('/uploads/avatars/'+user.avatarPath,base))).text(),'avatar')
    bucket.put(key).query(true).reply(403)
    assert.equal((await upload()).status,503)
    assert.equal((await api('auth/me',undefined,token)).avatarPath,user.avatarPath)
    bucket.put(key).query(true).reply(200)
    bucket.delete('/synith-media/avatars/'+user.avatarPath).query(true).reply(204)
    assert.equal((await upload()).status,200)
    assert.ok(nock.isDone())
  } finally {
    delete app.locals.synithStorage
    nock.cleanAll()
  }
})
