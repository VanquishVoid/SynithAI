const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const mode = process.argv[2]
const action = process.argv[3]
const config = require('./target')(mode)
assert.ok(['status','migrate','media','check-media','catalog'].includes(action))
const migrate=require('../migrate')
const {sequelize}=require('../models')
const {directory,readCatalog,importCatalog}=require('./import')
const media=require('../cloud')(config)
const hash=data=>crypto.createHash('sha256').update(data).digest('hex')

async function sync(rows,verifyOnly) {
  const keys=rows.flatMap(row=>[['songs/'+row.filePath,row.mime],['covers/'+row.coverPath,row.coverPath.endsWith('.png')?'image/png':'image/jpeg']])
  let count=0, bytes=0
  async function worker() {
    while (keys.length) {
      const [key,mime]=keys.shift()
      const data=await fs.readFile(path.join(directory,key))
      const digest=hash(data)
      try {
        const info=await media.head(key)
        assert.equal(info.ContentLength,data.length)
      } catch(error) {
        if (verifyOnly || error.$metadata?.httpStatusCode!==404) throw error
        await media.put(key,data,mime,digest)
      }
      const remote=await media.get(key)
      const body=await remote.Body.transformToByteArray()
      assert.equal(hash(body),digest,key)
      bytes+=body.length
      if (++count%10===0) console.log('Verified objects',count)
    }
  }
  await Promise.all(Array.from({length:4},worker))
  console.log('Verified',count,'objects, bytes:',bytes)
}
async function main(){
  const rows=['catalog','media','check-media'].includes(action) ? await readCatalog() : []
  console.log(mode,action)
  if(action==='media'||action==='check-media') return sync(mode==='production'?rows:rows.slice(0,1),action==='check-media')
  if(action==='migrate'){
    await migrate()
  }
  if(action==='catalog'){
    console.log(await importCatalog(rows))
  }
  const [result]=await sequelize.query(`SELECT
    (SELECT count(*) FROM pg_tables WHERE schemaname='public') AS tables,
    (SELECT count(*) FROM schema_migrations) AS migrations,
    (SELECT count(*) FROM users WHERE catalog_only) AS artists,
    (SELECT count(*) FROM users WHERE role='admin') AS admins,
    (SELECT count(*) FROM albums WHERE status='published') AS albums,
    (SELECT count(*) FROM songs WHERE status='approved') AS tracks,
    (SELECT count(*) FROM album_songs) AS links`)
  console.log(result)
}
main().catch(e=>{console.error(e.name,e.original?.code||e.code,e.$metadata?.httpStatusCode,e.stack?.split('\n').slice(1,3));process.exitCode=1}).finally(()=>sequelize.close())
