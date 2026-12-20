const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {once} = require('node:events')
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'synith-cloud-'))
process.env.UPLOAD_DIR = dir
process.env.JWT_SECRET = require('node:crypto').randomBytes(32).toString('hex')
const app = require('../app')
const db = require('../models')
const {streamUrl} = require('../media')
const server=app.listen(0,'127.0.0.1')
async function verify(){
  assert.ok(app.locals.synithStorage)
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port
  const {artists,songs}=await (await fetch(base+'/api/catalog')).json()
  const {readCatalog,directory}=require('./import')
  const rows=await readCatalog()
  assert.equal(artists.filter(a=>rows.some(r=>a.username===r.artist)).length,6)
  const queue=[...rows]
  let count=0
  async function worker(){
    while(queue.length){
      const row=queue.shift()
      const artist=artists.find(a=>a.username===row.artist)
      assert.ok(songs.some(song=>song.coverPath===row.coverPath&&song.title===row.title&&song.artistId===artist.id))
      const res=await fetch(base+streamUrl(row.filePath),{headers:{Range:'bytes=512-639'}})
      assert.equal(res.status,206)
      assert.equal(res.headers.get('content-type'),row.mime)
      const audio=fs.readFileSync(path.join(directory,'songs',row.filePath))
      assert.deepEqual(Buffer.from(await res.arrayBuffer()),audio.subarray(512,640))
      const cover=await fetch(base+'/uploads/covers/'+row.coverPath)
      assert.equal(cover.status,200)
      assert.deepEqual(Buffer.from(await cover.arrayBuffer()),fs.readFileSync(path.join(directory,'covers',row.coverPath)))
      count++
    }
  }
  await Promise.all(Array.from({length:4},worker))
  assert.equal((await fetch(base+'/api/songs/stream/'+rows[0].filePath)).status,403)
  console.log('Verified',count,'catalog entries, signed partial streams and full covers. Missing ticket rejected.')
}
verify().catch(e=>{console.error(e.name,e.code,e.stack?.split('\n').filter(l=>l.includes('at ')).slice(0,2));process.exitCode=1}).finally(async()=>{
  server.close()
  await db.sequelize.close()
  fs.rmSync(dir,{recursive:true})
})
