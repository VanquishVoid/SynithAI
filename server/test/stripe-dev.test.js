const {test} = require('node:test')
const assert = require('node:assert/strict')
const {once} = require('node:events')
const Stripe = require('stripe')
const nock = require('nock').default
const {startForwarding} = require('../dev/stripe')
const {createServer} = require('node:http')

const config = {
  STRIPE_DEV_WEBHOOK_ID: 'we_local',
  STRIPE_SECRET_KEY: 'sk_test_local',
  STRIPE_WEBHOOK_SECRET: 'whsec_local',
  STRIPE_PRICE_ID: 'price_local',
  NODE_ENV: 'development',
  DATABASE_URL: 'postgres://localhost/synith'
}
const path = '/api/stripe/webhook'
const userUrl = 'https://example.app.lhr.life' + path

test('automatic forwarding stays off in production, without opt-in, or with live keys', async () => {
  for (const change of [
    {NODE_ENV:'production'}, {STRIPE_DEV_WEBHOOK_ID:''}, {STRIPE_SECRET_KEY:'sk_live_not_a_key'}
  ]) {
    assert.equal(startForwarding({...config,...change}),null)
  }
})

test('only signed sandbox webhooks reach the local API and shutdown disables the owned endpoint',async t=>{
  const changes = []
  const endpoint = {id:'we_local',livemode:false,status:'disabled',metadata:{purpose:'synithai-sandbox-local'}}
  const api = nock('https://api.stripe.com')
  for (const disabled of [false,true]) {
    api.get('/v1/webhook_endpoints/we_local').reply(200,()=>({...endpoint}))
    api.post('/v1/webhook_endpoints/we_local',body=>{
      changes.push([body.disabled,body.url])
      endpoint.url = userUrl
      endpoint.status = disabled ? 'disabled' : 'enabled'
      return true
    }).reply(200,()=>({...endpoint}))
  }
  const forwarded = []
  const server = createServer(async (req,res)=>{
    let text=''
    for await(const part of req) text+=part
    forwarded.push([req.url,text,req.headers['stripe-signature']])
    res.writeHead(200).end()
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const closed = Promise.withResolvers()
  let local
  const listener = startForwarding({...config,PORT:server.address().port},port=>{
    local = 'http://127.0.0.1:'+port
    return {url:Promise.resolve('https://example.app.lhr.life'),done:closed.promise,close:()=>closed.resolve()}
  })
  t.after(()=>listener.stop())
  await listener.ready
  const payload=JSON.stringify({type:'invoice.paid',livemode:false})
  const sign = body=>Stripe.webhooks.generateTestHeaderString({payload:body,secret:config.STRIPE_WEBHOOK_SECRET})
  const send = (body,sig)=>fetch(local+path,{method:'POST',headers:{'content-type':'application/json','stripe-signature':sig},body})
  assert.equal((await fetch(local+'/api/services')).status,404)
  assert.equal((await send(payload,'bad')).status,400)
  const live=JSON.stringify({livemode:true})
  assert.equal((await send(live,sign(live))).status,400)
  const sig=sign(payload)
  assert.equal((await send(payload,sig)).status,200)
  assert.deepEqual(forwarded,[[path,payload,sig]])
  await listener.stop()
  assert.deepEqual(changes,[['false',userUrl],['true',undefined]])
  assert.ok(api.isDone())
})

test('refusing an unrelated destination settles readiness without changing it',async t=>{
  const api=nock('https://api.stripe.com')
    .get('/v1/webhook_endpoints/we_local').reply(200,{livemode:false,metadata:{}})
  const listener=startForwarding(config,()=>({
    url:Promise.resolve('https://example.app.lhr.life'),done:new Promise(()=>{}),close(){}
  }))
  t.after(()=>listener.stop())
  assert.equal(await listener.ready,false)
  assert.ok(api.isDone())
})

test('losing ownership after a tunnel disconnect stops the supervisor',async t=>{
  const endpoint={livemode:false,status:'disabled',metadata:{purpose:'synithai-sandbox-local'}}
  const api=nock('https://api.stripe.com')
    .get('/v1/webhook_endpoints/we_local').reply(200,endpoint)
    .post('/v1/webhook_endpoints/we_local').reply(200,{...endpoint,url:userUrl})
    .get('/v1/webhook_endpoints/we_local').reply(200,{...endpoint,url:'https://another.app.lhr.life'+path})
  const listener=startForwarding(config,()=>({
    url:Promise.resolve('https://example.app.lhr.life'),done:Promise.resolve(),close(){}
  }))
  t.after(()=>listener.stop())
  await listener.ready
  assert.ok(listener.done)
  await listener.done
  assert.ok(api.isDone())
})

test('local Stripe automation refuses an unrelated remote database override',()=>{
  const {spawnSync}=require('node:child_process')
  const result=spawnSync(process.execPath,['-e',"require('./environment')"],{
    cwd:require('node:path').resolve(__dirname,'..'),encoding:'utf8',
    env:{...process.env,...config,DATABASE_URL:'postgres://tester@production.example.com/music'}
  })
  assert.notEqual(result.status,0)
  assert.match(result.stderr,/development branch/)
})
