// The imported BEAUTY IN DEATH MP3 ends partway through a frame. Its Info
// block still advertises the original 4:24. Serve the intact frames only,
// without mutating either the checked-in file or the private storage object.
const {createHash} = require('node:crypto')
const fs = require('node:fs/promises')
const track = require('./releases.json').flatMap(album => album.tracks)
  .find(song => song.filePath === '1778432522644-259258.mp3')

let recording
async function load(localPath, storage) {
  const bytes = localPath ? await fs.readFile(localPath)
    : Buffer.from(await (await storage.get('songs/' + track.filePath)).Body.transformToByteArray())
  if (createHash('sha256').update(bytes).digest('hex') !== track.sha256) {
    throw new Error('Unexpected partial recording')
  }
  const audio = bytes.subarray(0, 4198119)
  const info = 60360
  audio.writeUInt32BE(3, info + 4) // frame/byte counts only, discard the stale seek table
  audio.writeUInt32BE(3959, info + 8)
  audio.writeUInt32BE(audio.length - 60324, info + 12)
  return audio
}

async function deliver(req, res, localPath, storage) {
  // Keep only this single verified 4 MB clip in memory for repeat range reads.
  recording ??= load(localPath, storage).catch(error => { recording = null; throw error })
  const audio = await recording
  res.type('audio/mpeg').set('Accept-Ranges', 'bytes')
  const ranges = req.range(audio.length)
  if (ranges === -1) return res.set('Content-Range', 'bytes */' + audio.length).sendStatus(416)
  if (ranges?.type === 'bytes' && ranges.length === 1) {
    const {start, end} = ranges[0]
    res.status(206).set('Content-Range', 'bytes ' + start + '-' + end + '/' + audio.length)
    return res.send(audio.subarray(start, end + 1))
  }
  res.send(audio)
}

module.exports = {filename: track.filePath, deliver}
