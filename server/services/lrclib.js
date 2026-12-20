const axios = require('axios')

const api = axios.create({
  baseURL: 'https://lrclib.net/api/',
  timeout: 5000, maxRedirects: 0, maxContentLength: 2 * 1024 * 1024,
  headers: {'User-Agent': 'SynithAI/1.0 (https://github.com/VanquishVoid/SynithAI)'}
})

// These edits match specific catalog files and LRCLIB records. Never stretch
// timings to fit an outro or reuse the corrections for a different upload.
const edits = new Map([
  // Just: the first guitar attack is at 13.27s in this video.
  ['1778468862120-344933.mp3', {length: 245, shift: 13}],
  // Street Spirit: extra silence at the end, not a slower performance.
  ['1778469108758-405503.mp3', {length: 270, shift: 0.5}],
  // Roommates video: studio vocals follow 32.3s of dialogue. The video
  // cuts away after the second verse and does not match the studio ending.
  ['1777997221872-601871.mp3', {length: 245, shift: 32.3, cut: 123}]
])

const stamp = /^\[(\d{1,3}):([0-5]\d(?:\.\d{1,3})?)\](.*)$/
function adjust(text, edit) {
  const at = seconds => {
    const ticks = Math.round((seconds + edit.shift) * 100)
    const minutes = String(Math.floor(ticks / 6000)).padStart(2, '0')
    const remainder = (ticks % 6000 / 100).toFixed(2).padStart(5, '0')
    return '[' + minutes + ':' + remainder + ']'
  }
  const lines = text.split('\n').flatMap(line => {
    const match = line.match(stamp)
    if (!match) return []
    const seconds = Number(match[1]) * 60 + Number(match[2])
    if (edit.cut !== undefined && seconds >= edit.cut) return []
    return [at(seconds) + match[3]]
  })
  // Clear the last highlight when the video cuts away.
  if (edit.cut !== undefined) lines.push(at(edit.cut))
  return lines.join('\n')
}

const records = new Map(require('../catalog/releases.json')
  .flatMap(album => album.tracks).map(track => [track.filePath, track.lrclibId]))

// One slot per imported file. No account data, failures or arbitrary searches
// are cached. Access and artist overrides are checked before every lookup.
const cache = new Map()
async function findLrcLyrics(artist, title, duration, filePath) {
  const id = records.get(filePath)
  const correction = edits.get(filePath)
  const edit = correction?.length === duration ? correction : null
  const key = JSON.stringify([artist, title, duration])
  const saved = cache.get(filePath)
  if (saved && saved.key === key && saved.until > Date.now()) return saved.lyrics

  const matches = track => track.artistName?.toLowerCase() === artist.toLowerCase() &&
    track.trackName?.toLowerCase() === title.toLowerCase() && !track.instrumental
  const distance = track => Math.abs(track.duration - duration)
  const usable = track => matches(track) && (!duration || distance(track) <= 2)
  let plain
  function select(tracks, shift) {
    for (const track of tracks) {
      if (!plain && typeof track.plainLyrics === 'string') plain = track.plainLyrics.trim()
      if (!duration || typeof track.syncedLyrics !== 'string') continue
      const text = track.syncedLyrics.trim().replace(/\r\n/g, '\n')
      const lyrics = shift ? adjust(text, shift) : text
      if (lyrics.split('\n').some(line => stamp.exec(line)?.[3].trim())) return lyrics
    }
  }

  if (id) {
    try {
      const {data} = await api.get('get/' + id)
      if (data.id === id && (edit ? matches(data) : usable(data))) {
        const lyrics = select([data], edit)
        if (lyrics) {
          cache.set(filePath, {key, lyrics, until: Date.now() + 3600000})
          return lyrics
        }
      }
    } catch (error) {
      if (error.response?.status === 429) return null
    }
    // A generic search cannot reproduce a calibrated video edit.
    if (edit) return null
  }
  try {
    const {data} = await api.get('search', {params: {artist_name: artist, track_name: title}})
    const candidates = data.filter(usable).sort((a, b) => distance(a) - distance(b))
    return select(candidates) || plain
  } catch {
    return plain
  }
}

module.exports = findLrcLyrics
