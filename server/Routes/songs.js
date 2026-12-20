const {serve, streamUrl, stream} = require('../media')
// ─────────────────────────────────────────────────────────────
// Routes/songs.js
// Ticketed streaming + protected song listing + usage enforcement
// + Genius lyrics scraper (replaces Musixmatch)
// ─────────────────────────────────────────────────────────────

const express     = require("express");

const axios       = require("axios");
const cheerio     = require("cheerio");
const verifyToken = require("../middleware/auth");
const { Song, User } = require("../models");

const router = express.Router();

// ── Constants ────────────────────────────────────────────────
const FREE_DAILY_LIMIT = 20;
const FREE_SKIP_LIMIT  = 6;

async function fetchGeniusLyrics(artist, title) {
  const token = process.env.GENIUS_ACCESS_TOKEN
  if (!token) return null

  const query = `${artist} ${title}`.trim()
  const searchUrl = `https://api.genius.com/search?q=${encodeURIComponent(query)}`
  const searchRes = await axios.get(searchUrl, {
    headers: { Authorization: `Bearer ${token}` },
    timeout: 10000,
  })

  const hits = searchRes.data?.response?.hits || []
  if (!hits.length) return null

  const match = hits.find(hit => {
    const artistName = hit.result?.primary_artist?.name || ''
    const trackTitle = hit.result?.title || ''
    return artistName.toLowerCase().includes(artist.toLowerCase()) || trackTitle.toLowerCase().includes(title.toLowerCase())
  }) || hits[0]

  const pageUrl = match.result?.url
  if (!pageUrl) return null

  const pageRes = await axios.get(pageUrl, { timeout: 10000 })
  const $ = cheerio.load(pageRes.data)

  let lyrics = $('.lyrics').text().trim()
  if (!lyrics) {
    lyrics = $('[data-lyrics-container="true"]').map((i, el) => $(el).text().trim()).get().join('\n').replace(/\n{2,}/g, '\n\n').trim()
  }

  return lyrics || null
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
  if (!user || user.subscriptionStatus !== "premium") {
    return res.status(403).json({ message: "Lyrics are available for Elite members only.", code: "NOT_PREMIUM" });
  }

  if (req.query.songId) {
    try {
      const song = await Song.unscoped().findOne({
        where:{id:req.query.songId,status:'approved'},attributes:['lyrics']
      })
      if (song?.lyrics) return res.json({lyrics:song.lyrics,source:'artist'})
    } catch { return res.status(500).json({message:'Cannot load lyrics.'}) }
  }
  const { artist = "", title = "" } = req.query;
  if (!title.trim() || !artist.trim()) {
    return res.status(400).json({ message: "Both artist and title are required." });
  }

  try {
    const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`;
    console.log(`[Lyrics] Fetching: ${url}`);

    const response = await axios.get(url, { timeout: 8000 });

    if (!response.data?.lyrics) {
      const fallbackLyrics = await fetchGeniusLyrics(artist, title)
      if (fallbackLyrics) {
        console.log(`[Lyrics] Genius fallback success — ${fallbackLyrics.length} chars`)
        return res.json({
          lyrics: fallbackLyrics,
          title,
          artist,
          source: "genius",
        })
      }
      return res.json({ lyrics: null, message: "No lyrics found." });
    }

    const lyricsText = response.data.lyrics
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    console.log(`[Lyrics] Success — ${lyricsText.length} chars`);
    return res.json({
      lyrics: lyricsText,
      title,
      artist,
      source: "lyrics.ovh",
    });

  } catch (err) {
    console.error("[Lyrics] Error:", err.message);
    const fallbackLyrics = await fetchGeniusLyrics(artist, title).catch(fallbackErr => {
      console.error("[Lyrics] Genius fallback failed:", fallbackErr?.message || fallbackErr)
      return null
    })
    if (fallbackLyrics) {
      console.log(`[Lyrics] Genius fallback success — ${fallbackLyrics.length} chars`)
      return res.json({
        lyrics: fallbackLyrics,
        title,
        artist,
        source: "genius",
      })
    }
    if (err.response?.status === 404) {
      return res.json({ lyrics: null, message: "Lyrics not found for this track." });
    }
    return res.json({ lyrics: null, message: "Lyrics not available for this track." });
  }
});

// Serialize updates for each listener so concurrent requests share the same allowance.
const {sequelize} = require('../models')
function usage(action) {
  return async (req,res,next) => {
    try {
      const [status,data] = await sequelize.transaction(async transaction => {
        const user = await User.findByPk(req.user.id,{transaction,lock:true})
        if (!user) return [404,{message:'User not found.'}]
        const premium = user.subscriptionStatus === 'premium'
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
        if (action === 'skip' && !premium) {
          if (user.skipsUsed >= FREE_SKIP_LIMIT)
            return [403,{message:'Hourly skip limit reached.',code:'SKIP_LIMIT',limit:FREE_SKIP_LIMIT}]
          user.skipsUsed++
        }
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
