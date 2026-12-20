const path = require('node:path')
const multer = require('multer')
const fs = require('node:fs')
const {randomUUID} = require('node:crypto')
const root = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname,'uploads'))
const images = new Map([['image/jpeg','.jpg'],['image/png','.png'],['image/webp','.webp'],['image/gif','.gif']])
const {createHash} = require('node:crypto')
function uploader(folder, audio=false) {
  return multer({
    storage:multer.memoryStorage(),
    fileFilter(req,file,cb) {
      const song = file.fieldname === 'audio'
      const ok = song ? audio && ['audio/mpeg','audio/mp3'].includes(file.mimetype) : images.has(file.mimetype)
      if (!ok) return cb(Object.assign(new Error('Invalid media type'),{status:400}))
      file.folder = song ? 'songs' : folder
      cb(null,true)
    },
    limits:{fileSize:(audio?30:5)*1024*1024,files:audio?2:1,fields:25}
  })
}

function requestFiles(req) {
  return req.file ? [req.file] : Object.values(req.files || {}).flat()
}

// Validate the request first, then store new objects before publishing their keys in Postgres.
async function saveUploads(req,res) {
  const files = requestFiles(req)
  if (files.some(f=>f.folder!=='songs' && f.size>5*1024*1024)) {
    res.status(400).json({message:'Images must be at most 5 MB.'})
    return false
  }
  const storage = req.app.locals.synithStorage
  try {
    for (const file of files) {
      const audio = file.folder === 'songs'
      const filename = randomUUID() + (audio ? '.mp3' : images.get(file.mimetype))
      if (storage) {
        const hash = createHash('sha256').update(file.buffer).digest('hex')
        await storage.put(file.folder+'/'+filename,file.buffer,audio?'audio/mpeg':file.mimetype,hash)
      } else {
        await fs.promises.mkdir(path.join(root,file.folder),{recursive:true})
        await fs.promises.writeFile(path.join(root,file.folder,filename),file.buffer,{flag:'wx'})
      }
      file.filename = filename
      delete file.buffer
    }
    return true
  } catch (error) {
    await discardUploads(req)
    console.error('Media storage unavailable',error.name)
    res.status(503).json({message:'Could not store media. Please retry.'})
    return false
  }
}

// Roll back new objects only when the database write fails. Once committed, an
// error sending the HTTP response must never remove the newly referenced file.
async function commitUploads(req,res,persist,previousImage) {
  if (!await saveUploads(req,res)) return null
  let record
  try {
    record = await persist()
  } catch (error) {
    await discardUploads(req)
    throw error
  }
  if (req.file && previousImage) await removeMedia(req,req.file.folder,previousImage)
  return record
}

async function discardUploads(req) {
  const files = requestFiles(req)
  for (const file of files) {
    if (file.filename) await removeMedia(req,file.folder,file.filename)
  }
}
const jwt = require('jsonwebtoken')
function streamUrl(filename) {
  const ticket = jwt.sign({filename},process.env.JWT_SECRET,{audience:'audio',expiresIn:'2h'})
  return '/api/songs/stream/'+encodeURIComponent(filename)+'?ticket='+ticket
}
// Existing local media still works. If absent, fetch only the requested bytes from the private bucket.
const { pipeline } = require('node:stream/promises')
const partial = require('./catalog/partialRecording')
const mimeOverrides = new Map(require('./catalog/releases.json')
  .flatMap(album=>album.tracks).filter(track=>track.mime).map(track=>[track.filePath,track.mime]))
function serve(folder) {
  return async function deliver(req,res,next) {
    const filename = req.params.filename
    if (!/^[a-zA-Z0-9_-]+[.](mp3|jpeg|jpg|jfif|png|gif|webp)$/i.test(filename)) return res.sendStatus(404)
    const options = {root:path.join(root,folder)}
    if (folder === 'songs') res.setHeader('Cache-Control','private, no-store')
    else res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox")
    res.setHeader('X-Content-Type-Options','nosniff')
    const localPath = path.join(options.root,filename)
    const exists = fs.existsSync(localPath)
    if (folder === 'songs' && filename === partial.filename) {
      if (!exists && !req.app.locals.synithStorage) return res.sendStatus(404)
      return partial.deliver(req, res, exists ? localPath : null, req.app.locals.synithStorage).catch(next)
    }
    if (exists) {
      if (folder === 'songs' && mimeOverrides.has(filename)) res.type(mimeOverrides.get(filename))
      return res.sendFile(filename,options)
    }
    const storage = req.app.locals.synithStorage
    if (!storage) return res.sendStatus(404)
    try {
      const result = await storage.get(folder+'/'+filename,req.headers.range)
      res.status(result.ContentRange ? 206 : 200)
      res.setHeader('Accept-Ranges','bytes')
      if (result.ContentRange) res.setHeader('Content-Range',result.ContentRange)
      if (result.ContentLength != null) res.setHeader('Content-Length',result.ContentLength)
      res.setHeader('Content-Type',result.ContentType || 'application/octet-stream')
      if (req.method === 'HEAD') {
        result.Body.destroy()
        return res.end()
      }
      await pipeline(result.Body,res)
    } catch(error) {
      if (res.destroyed || req.aborted) return
      const status = error.$metadata?.httpStatusCode
      if (status===404 || status===416) return res.sendStatus(status)
      next(error)
    }
  }
}
const sendSong = serve('songs')
function stream(req,res,next) {
  try {
    const data = jwt.verify(req.query.ticket,process.env.JWT_SECRET,{audience:'audio'})
    if (data.filename !== req.params.filename) return res.sendStatus(403)
  } catch { return res.sendStatus(403) }
  return sendSong(req,res,next)
}
async function removeMedia(req,folder,filename) {
  // Only user uploads get UUID names. Imported covers may still be referenced by an album.
  if (!/^[a-f0-9-]{36}\.(mp3|jpg|png|gif|webp)$/i.test(filename)) return
  const storage = req.app.locals.synithStorage
  if (storage) {
    try { await storage.remove(folder+'/'+filename) }
    catch (error) { console.error('Cloud media cleanup failed',error.name) }
  }
  try { await fs.promises.unlink(path.join(root,folder,filename)) }
  catch (error) { if (error.code !== 'ENOENT') console.error('Media cleanup failed',error.code) }
}
module.exports = {commitUploads,serve,removeMedia,root,uploader,streamUrl,stream}
