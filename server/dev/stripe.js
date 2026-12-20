const { once } = require('node:events')
const { setTimeout: sleep } = require('node:timers/promises')
const express = require('express')
const Stripe = require('stripe')
const openTunnel = require('./tunnel')
const path = '/api/stripe/webhook'

function receiver(stripe, env) {
  const app = express()
  app.disable('x-powered-by')
  app.post(path, express.raw({type:'application/json',inflate:false}), async (req,res)=>{
    const signature = req.get('stripe-signature')
    try {
      const event = stripe.webhooks.constructEvent(req.body,signature,env.STRIPE_WEBHOOK_SECRET)
      if (event.livemode !== false) return res.sendStatus(400)
    } catch {
      return res.sendStatus(400)
    }
    try {
      const response = await fetch('http://127.0.0.1:' + (env.PORT || 5000) + path, {
        method:'POST', redirect:'error', signal:AbortSignal.timeout(20000),
        headers:{'content-type':'application/json','stripe-signature':signature}, body:req.body
      })
      await response.body?.cancel()
      console.log('[stripe] Signed sandbox webhook HTTP',response.status)
      res.sendStatus(response.status)
    } catch {
      res.sendStatus(503)
    }
  })
  app.use((_err,_req,res,_next)=>res.sendStatus(400))
  return app.listen(0,'127.0.0.1')
}

function startForwarding(env, open = openTunnel) {
  const id = env.STRIPE_DEV_WEBHOOK_ID
  if (!id || env.NODE_ENV === 'production' || !/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY) ||
      !env.STRIPE_WEBHOOK_SECRET || !env.STRIPE_PRICE_ID) return null
  const stripe = Stripe(env.STRIPE_SECRET_KEY,{maxNetworkRetries:1,timeout:8000})
  const endpoints = stripe.webhookEndpoints
  const server = receiver(stripe,env)
  const controller = new AbortController()
  const {signal} = controller
  const ready = Promise.withResolvers()
  const stopping = Promise.withResolvers()
  let tunnel
  let connected = false

  async function run() {
    await once(server,'listening')
    while (!signal.aborted) {
      let target
      try {
        tunnel = open(server.address().port)
        const origin = await tunnel.url
        if (!/^https:\/\/[a-z0-9-]+\.(app\.)?lhr\.life$/.test(origin)) throw Error('Unexpected tunnel host')
        const endpoint = await endpoints.retrieve(id)
        if (endpoint.livemode !== false || endpoint.metadata?.purpose !== 'synithai-sandbox-local') {
          console.error('[stripe] Refusing to change a destination not marked for local sandbox use.')
          break
        }
        if (signal.aborted) break
        connected = true
        target = origin + path
        await endpoints.update(id,{url:target,disabled:false})
        console.log('[stripe] Sandbox webhook connected. Only signed POSTs to ' + path + ' are forwarded.')
        ready.resolve(true)
        await Promise.race([tunnel.done,stopping.promise])
      } catch (err) {
        if (!signal.aborted) console.warn('[stripe] Connection failed:',err.code || err.name)
      } finally {
        if (target) {
          try {
            // A newer development process may already have taken ownership.
            const current = await endpoints.retrieve(id)
            if (current.url === target) {
              await endpoints.update(id,{disabled:true})
              console.log('[stripe] Sandbox destination disabled.')
            } else {
              console.warn('[stripe] Destination moved. Stopping local forwarding.')
              controller.abort()
            }
          } catch {
            console.warn('[stripe] Could not confirm shutdown. Check the sandbox destination in Workbench.')
          }
        }
        connected = false
        tunnel?.close()
      }
      if (!signal.aborted) {
        console.warn('[stripe] Retrying webhook connection in 15 seconds.')
        await sleep(15000,null,{signal}).catch(()=>{})
      }
    }
  }
  const done = run().finally(()=>{
    ready.resolve(false)
    server.close()
  })
  return {
    ready:ready.promise,
    done,
    stop() {
      controller.abort()
      stopping.resolve()
      if (!connected) tunnel?.close()
      return done
    }
  }
}

module.exports = {startForwarding}
