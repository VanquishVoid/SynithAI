require('./environment')
// Use the direct connection for CLI migrations, never redirect an imported test runner.
if (require.main === module && process.env.DATABASE_URL_UNPOOLED) {
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED
}
const { sequelize } = require('./models')
const fs = require('node:fs')
const path = require('node:path')
async function migrate() {
  const dir = path.join(__dirname,'migrations')
  await sequelize.transaction(async transaction => {
    const query = sql => sequelize.query(sql,{ transaction })
    await query('SELECT pg_advisory_xact_lock(5928191)')
    await query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())')
    const [done] = await query('SELECT name FROM schema_migrations')
    for (const name of fs.readdirSync(dir).sort()) {
      if (!name.endsWith('.sql') || done.some(row => row.name === name)) continue
      await query(fs.readFileSync(path.join(dir,name),'utf8'))
      await sequelize.query('INSERT INTO schema_migrations(name) VALUES ($1)', {bind:[name],transaction})
    }
  })
}
module.exports = migrate
if (require.main === module) migrate().catch(error => {
  console.error(error.message)
  process.exitCode = 1
}).finally(() => sequelize.close())
