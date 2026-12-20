const {spawn} = require('node:child_process')
const {createInterface} = require('node:readline')
const {join} = require('node:path')

// No local SSH identities, password prompts or edits to the user's known_hosts.
module.exports = function openTunnel(port) {
  const hostKeys = join(__dirname,'localhost.run.known_hosts').replaceAll('\\','/')
  const ssh = spawn('ssh',[
    '-F','none','-T','-o','BatchMode=yes','-o','ConnectTimeout=10',
    '-o','HostKeyAlgorithms=ssh-ed25519','-o','IdentityAgent=none','-o','IdentityFile=none',
    '-o','StrictHostKeyChecking=yes','-o','UserKnownHostsFile="'+hostKeys+'"',
    '-o','ExitOnForwardFailure=yes','-o','ServerAliveInterval=20','-o','ServerAliveCountMax=3',
    '-R','80:127.0.0.1:'+port,'nokey@localhost.run','--','--output','json'
  ],{windowsHide:true,stdio:['ignore','pipe','ignore']})
  const url = Promise.withResolvers()
  const timeout = setTimeout(()=>ssh.kill(),25000)
  const lines = createInterface({input:ssh.stdout})
  lines.on('line',line=>{
    try {
      const {subject} = JSON.parse(line)
      if (/^[a-z0-9-]+\.(app\.)?lhr\.life$/.test(subject)) {
        clearTimeout(timeout)
        url.resolve('https://'+subject)
      }
    } catch { /* Ignore non-JSON notices. */ }
  })
  ssh.once('error',err=>url.reject(err))
  const done = new Promise(resolve=>ssh.once('close',()=>{
    clearTimeout(timeout)
    url.reject(new Error('SSH closed before assigning a hostname'))
    resolve()
  }))
  return {url:url.promise,done,close:()=>ssh.kill()}
}
