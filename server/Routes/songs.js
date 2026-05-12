// ─────────────────────────────────────────────────────────────
// Routes/songs.js
// Public streaming + protected song listing + usage enforcement
// + Genius lyrics scraper (replaces Musixmatch)
// ─────────────────────────────────────────────────────────────

const express     = require("express");
const path        = require("path");
const axios       = require("axios");
const cheerio     = require("cheerio");
const verifyToken = require("../middleware/auth");
const { Song, User } = require("../models");

const router = express.Router();

// ── Constants ────────────────────────────────────────────────
const FREE_DAILY_LIMIT = 20;
const FREE_SKIP_LIMIT  = 6;

// ── Helper: reset daily counters if stale ────────────────────
async function resetCountersIfNeeded(user) {
  const today = new Date().toISOString().slice(0, 10);
  if (!user.lastResetDate || user.lastResetDate.toString().slice(0, 10) !== today) {
    await user.update({ dailyPlays: 0, skipsUsed: 0, lastResetDate: today });
    user.dailyPlays = 0;
    user.skipsUsed  = 0;
  }
}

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

// ─── PUBLIC: Stream MP3 ───────────────────────────────────────
router.get("/stream/:filename", (req, res) => {
  const filePath = path.join(__dirname, "..", "uploads", "songs", req.params.filename);
  res.sendFile(filePath, (err) => {
    if (err && !res.headersSent) res.status(404).json({ message: "Audio file not found." });
  });
});

// ─── PUBLIC: Serve cover image ────────────────────────────────
router.get("/cover/:filename", (req, res) => {
  const filePath = path.join(__dirname, "..", "uploads", "covers", req.params.filename);
  res.sendFile(filePath, (err) => {
    if (err && !res.headersSent) res.status(404).json({ message: "Cover not found." });
  });
});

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

// ─── POST: Increment play count + enforce daily limit ─────────
router.post("/:id/play", async (req, res) => {
  try {
    const song = await Song.findByPk(req.params.id);
    if (!song || song.status !== "approved") {
      return res.status(404).json({ message: "Song not found." });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found." });

    const isPremium = user.subscriptionStatus === "premium";
    await resetCountersIfNeeded(user);

    if (!isPremium && user.dailyPlays >= FREE_DAILY_LIMIT) {
      return res.status(403).json({
        message: "Daily play limit reached.",
        code:    "DAILY_LIMIT",
        limit:   FREE_DAILY_LIMIT,
        isPremium: false,
      });
    }

    await Promise.all([
      song.increment("plays"),
      isPremium ? Promise.resolve() : user.increment("dailyPlays"),
    ]);

    res.json({
      plays:      (song.plays || 0) + 1,
      dailyPlays: isPremium ? null : user.dailyPlays + 1,
      limit:      isPremium ? null : FREE_DAILY_LIMIT,
      isPremium,
    });
  } catch (err) {
    console.error("Songs /play error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── POST: Track a skip ───────────────────────────────────────
router.post("/:id/skip", async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found." });

    const isPremium = user.subscriptionStatus === "premium";
    if (isPremium) {
      return res.json({ skipsUsed: 0, limit: null, isPremium: true });
    }

    await resetCountersIfNeeded(user);

    if (user.skipsUsed >= FREE_SKIP_LIMIT) {
      return res.status(403).json({
        message:  "Hourly skip limit reached.",
        code:     "SKIP_LIMIT",
        limit:    FREE_SKIP_LIMIT,  
        skipsUsed: user.skipsUsed,
        isPremium: false,
      });
    }

    await user.increment("skipsUsed");

    res.json({
      skipsUsed: user.skipsUsed + 1,
      limit:     FREE_SKIP_LIMIT,
      remaining: FREE_SKIP_LIMIT - (user.skipsUsed + 1),
      isPremium: false,
    });
  } catch (err) {
    console.error("Songs /skip error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── GET: User's current usage stats ─────────────────────────
router.get("/my-usage", async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found." });

    await resetCountersIfNeeded(user);

    const isPremium = user.subscriptionStatus === "premium";

    res.json({
      isPremium,
      dailyPlays:     isPremium ? null : user.dailyPlays,
      dailyLimit:     isPremium ? null : FREE_DAILY_LIMIT,
      playsRemaining: isPremium ? null : Math.max(0, FREE_DAILY_LIMIT - user.dailyPlays),
      skipsUsed:      isPremium ? null : user.skipsUsed,
      skipLimit:      isPremium ? null : FREE_SKIP_LIMIT,
      skipsRemaining: isPremium ? null : Math.max(0, FREE_SKIP_LIMIT - user.skipsUsed),
    });
  } catch (err) {
    console.error("Songs /my-usage error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

module.exports = router;