require('./environment')
const required = ['DATABASE_URL','JWT_SECRET','CLIENT_URL']
if (process.env.NODE_ENV === 'production' && !require('./environment').storage) {
  required.push('UPLOAD_DIR')
}
const missing = required.filter(key => !process.env[key])
if (missing.length) throw new Error('Missing server configuration: '+missing.join(', '))
const app = require('./app')
const { sequelize } = require('./models')
sequelize.authenticate().then(() => {
  const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'
  app.listen(process.env.PORT || 5000, host, () => console.log('Synith API ready'))
}).catch(error => {
  console.error('Database connection failed:',error.message)
  process.exitCode = 1
})
