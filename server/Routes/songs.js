const hasElite = require('../services/elite')
const partial = require('../catalog/partialRecording')
const {serve, streamUrl, stream} = require('../media')
// ─────────────────────────────────────────────────────────────
// Routes/songs.js
// Ticketed streaming + protected song listing + usage enforcement
// Elite lyrics and optional Genius song links
// ─────────────────────────────────────────────────────────────

const express     = require("express");

const axios       = require("axios");

const verifyToken = require("../middleware/auth");
const { Song, User } = require("../models");

const router = express.Router();

// ── Constants ────────────────────────────────────────────────
const FREE_DAILY_LIMIT = 20;
const FREE_SKIP_LIMIT  = 6;

const providerOptions = {timeout: 5000, maxRedirects: 0, maxContentLength: 2 * 1024 * 1024}
const cleanLyrics = value => typeof value === 'string' ? value.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : ''

const findLrcLyrics = require('../services/lrclib')

async function findGeniusUrl(artist, title) {
  const token = process.env.GENIUS_ACCESS_TOKEN
  if (!token) return null
  try {
    const {data} = await axios.get('https://api.genius.com/search', {
      params: {q: artist + ' ' + title},
      headers: {Authorization: 'Bearer ' + token},
      ...providerOptions
    })
    const match = data.response.hits.find(({result}) =>
      result?.primary_artist?.name?.toLowerCase() === artist.toLowerCase() &&
      result.title?.toLowerCase() === title.toLowerCase())
    if (!match) return null
    const url = new URL(match.result.url)
    if (url.origin !== 'https://genius.com' || url.username || url.password) return null
    return url.href
  } catch {
    return null
  }
}

router.get('/stream/:filename',stream)
router.get('/cover/:filename',serve('covers'))

// ─── PROTECTED routes below ───────────────────────────────────
router.use(verifyToken);

// ─── GET all approved songs ───────────────────────────────────
router.get("/approved", async (req, res) => {
  try {
    const songs = await Song.findAll({
      where: { status: "approved" },
      include: [{ model: User, as: "artist", attributes: ["username"] }],
      order: [["createdAt", "DESC"]],
    });
    res.json(songs);
  } catch (err) {
    console.error("Songs /approved error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});


// ─── GET: Lyrics (Elite only) via lyrics.ovh ─────────────────
router.get("/lyrics", async (req, res) => {
  const user = await User.findByPk(req.user.id).catch(() => null);
  if (!hasElite(user)) {
    return res.status(403).json({ message: "Lyrics are available for Elite members only.", code: "NOT_PREMIUM" });
  }

  res.set('Cache-Control', 'private, no-store')
  let duration, filePath
  const respond = body => res.json(filePath === partial.filename ? {...body, partial: true} : body)
  let {artist, title, songId} = req.query
  if (songId !== undefined) {
    if (typeof songId !== 'string' || !/^[1-9]\d{0,9}$/.test(songId) || Number(songId) > 2147483647) {
      return res.status(400).json({message: 'Invalid song ID.'})
    }
    try {
      const song = await Song.unscoped().findOne({
        where: {id: songId, status: 'approved'}, attributes: ['lyrics', 'title', 'duration', 'filePath'],
        include: [{model: User, as: 'artist', attributes: ['username']}]
      })
      if (!song) return res.status(404).json({message: 'Song not found.'})
      filePath = song.filePath
      if (song.lyrics?.trim()) return respond({lyrics: song.lyrics.trim(), source: 'artist'})
      artist = song.artist?.username
      title = song.title
      duration = song.duration
    } catch {
      return res.status(500).json({message: 'Cannot load lyrics.'})
    }
  }
  if (typeof artist !== 'string' || typeof title !== 'string' ||
      !artist.trim() || !title.trim() || artist.length > 200 || title.length > 200) {
    return res.status(400).json({message: 'Both artist and title are required.'})
  }
  artist = artist.trim()
  title = title.replace(/\s*[(\[][^)\]]*\b(official|lyrics|video|explicit|feat\.)[^)\]]*[)\]]/gi, '')
    .replace(/\s+feat\..*/i, '').trim() || title.trim()

  if (songId) {
    const lyrics = await findLrcLyrics(artist, title, duration, filePath)
    if (lyrics) return respond({lyrics, title, artist, source: 'lrclib'})
  }
  const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`
  try {
    const {data} = await axios.get(url, providerOptions)
    const lyrics = cleanLyrics(data?.lyrics)
    if (lyrics) return respond({lyrics, title, artist, source: 'lyrics.ovh'})
  } catch {
    // Try a Genius song link when in-player lyrics are unavailable.
  }

  const geniusUrl = await findGeniusUrl(artist, title)
  return respond({lyrics: null, geniusUrl, message: 'Lyrics not available for this track.'})
})

// Serialize updates for each listener so concurrent requests share the same allowance.
const {sequelize} = require('../models')
function usage(action) {
  return async (req,res,next) => {
    try {
      const [status,data] = await sequelize.transaction(async transaction => {
        const user = await User.findByPk(req.user.id,{transaction,lock:true})
        if (!user) return [404,{message:'User not found.'}]
        const premium = hasElite(user)
        const now = new Date()
        const day = now.toISOString().slice(0,10)
        const hour = new Date(now).setUTCMinutes(0,0,0)
        if (day !== user.lastResetDate) {
          user.dailyPlays = 0
          user.lastResetDate = day
        }
        if (user.skipWindow?.getTime() !== hour) {
          user.skipsUsed = 0
          user.skipWindow = new Date(hour)
        }
        // A skip and the next play share a single locked allowance check.
        const skipping = action === 'skip' || (action === 'play' && req.body?.skip === true)
        if (skipping && !premium && user.skipsUsed >= FREE_SKIP_LIMIT)
          return [403,{message:'Hourly skip limit reached.',code:'SKIP_LIMIT',limit:FREE_SKIP_LIMIT}]
        let plays, audio
        if (action === 'play') {
          if (!premium && user.dailyPlays >= FREE_DAILY_LIMIT)
            return [403,{message:'Daily play limit reached.',code:'DAILY_LIMIT',limit:FREE_DAILY_LIMIT}]
          const song = await Song.findOne({where:{id:req.params.id,status:'approved'},transaction,lock:true})
          if (!song) return [404,{message:'Song not found.'}]
          await require('../history').record(user.id,song.id,transaction)
          song.plays++
          await song.save({transaction})
          plays = song.plays
          audio = streamUrl(song.filePath)
          if (!premium) user.dailyPlays++
        }
        if (skipping && !premium) user.skipsUsed++
        await user.save({transaction})
        const remaining = premium ? null : Math.max(0,FREE_SKIP_LIMIT-user.skipsUsed)
        return [200,{isPremium:premium, plays, streamUrl:audio, dailyPlays:premium?null:user.dailyPlays,
          dailyLimit:premium?null:FREE_DAILY_LIMIT,
          playsRemaining:premium?null:Math.max(0,FREE_DAILY_LIMIT-user.dailyPlays),
          skipsUsed:premium?null:user.skipsUsed,skipLimit:premium?null:FREE_SKIP_LIMIT,
          skipsRemaining:remaining, remaining, limit:premium?null:action==='play'?FREE_DAILY_LIMIT:FREE_SKIP_LIMIT}]
      })
      res.status(status).json(data)
    } catch(err) { next(err) }
  }
}
router.post('/:id/play',usage('play'))
router.post('/:id/skip',usage('skip'))
router.get('/history', async (req,res,next) => {
  try { res.json(await require('../history').recent(req.user.id)) }
  catch (error) { next(error) }
})
router.get('/my-usage',usage('read'))
module.exports = router
