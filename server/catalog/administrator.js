const bcrypt = require('bcryptjs')
const { fn, col, where } = require('sequelize')

async function createAdmin({email, password}) {
  const { User } = require('../models')
  if (typeof password !== 'string' || password.length < 20 || Buffer.byteLength(password) > 72) {
    throw new Error('Use a generated password of 20 to 72 bytes.')
  }
  email = email.trim().toLowerCase()
  if (await User.count({where:where(fn('lower',col('email')),email)})) {
    throw new Error('Account already exists.')
  }
  await User.create({username:'Synith Admin',email,password:await bcrypt.hash(password,12),
    role:'admin',isVerified:true})
}
module.exports = createAdmin

async function main() {
  require('./target')(process.argv[2])
  const {sequelize} = require('../models')
  let server
  try {
    const login = JSON.parse(require('node:fs').readFileSync(0,'utf8'))
    login.email = login.email.trim().toLowerCase()
    if (process.argv[3] === 'create') {
      await createAdmin(login)
      console.log('Created verified app administrator.')
    } else if (process.argv[3] !== 'verify') throw new Error('Expected create or verify.')
    process.env.JWT_SECRET = require('node:crypto').randomBytes(32).toString('hex')
    server = require('../app').listen(0,'127.0.0.1')
    await require('node:events').once(server,'listening')
    const base = 'http://127.0.0.1:'+server.address().port+'/api/'
    const res = await fetch(base+'auth/login',{method:'POST',
      headers:{'Content-Type':'application/json'}, body:JSON.stringify(login)})
    if (!res.ok) throw new Error('Admin login failed')
    const {token,user} = await res.json()
    if (user.role !== 'admin') throw new Error('Unexpected role')
    const stats = await fetch(base+'admin/stats',{headers:{Authorization:'Bearer '+token}})
    if (!stats.ok) throw new Error('Dashboard check failed')
    const {songs, artists} = await stats.json()
    console.log('Verified login and admin dashboard', {songs,artists})
  } finally {
    server?.close()
    await sequelize.close()
  }
}
if (require.main === module) main().catch(error=>{
  console.error('Administrator operation failed.',error.name,error.original?.code || '')
  process.exitCode = 1
})
