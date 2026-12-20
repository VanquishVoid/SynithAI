const concurrently = require('concurrently')
const {createServer} = require('node:net')
const {once} = require('node:events')
const {join} = require('node:path')
const {setTimeout: sleep} = require('node:timers/promises')
const {startForwarding} = require('./stripe')

async function main() {
  // Keep the API's .env out of the frontend and OpenSSH processes.
  const env = {...process.env}
  require('dotenv').config({path:join(__dirname,'../.env'),processEnv:env})
  const port = Number(env.PORT || 5000)
  const probe = createServer()
  probe.listen(port,'127.0.0.1')
  await once(probe,'listening')
  await new Promise(resolve=>probe.close(resolve))

  const {result} = concurrently([
    {command:'npm run dev',cwd:'client',name:'web'},
    {command:'npm run dev',cwd:'server',name:'api'}
  ], {killOthersOn:['success','failure']})

  let listener
  let stopping = false
  function stop() {
    stopping = true
    return listener?.stop()
  }
  for (const signal of ['SIGINT','SIGTERM','SIGHUP']) process.once(signal,stop)
  async function connect() {
    while (!stopping && env.STRIPE_DEV_WEBHOOK_ID && env.NODE_ENV !== 'production') {
      const response = await fetch('http://127.0.0.1:'+port+'/api/services',{
        signal:AbortSignal.timeout(2000),redirect:'error'
      }).then(r=>r.json()).catch(()=>null)
      if (response && !stopping) {
        if (response.billing) listener = startForwarding(env)
        if (!listener) console.warn('[stripe] Local forwarding needs sandbox billing credentials.')
        return
      }
      await sleep(1000)
    }
  }
  const connecting = connect()
  try {
    await result
  } finally {
    await stop()
    await connecting
  }
}

main().catch(err=>{
  if (err.code === 'EADDRINUSE') console.error('SynithAI is already running or the API port is occupied.')
  else console.error('Development stopped.',err.code || '')
  process.exitCode = 1
})
