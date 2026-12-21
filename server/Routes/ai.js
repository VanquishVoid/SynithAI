const hasElite = require('../services/elite')
const express = require("express");
const verifyToken = require("../middleware/auth");
const { User, Song, SongLike } = require("../models");
const { generateText } = require("../services/gemini");

const router = express.Router();

// Helper to clean up markdown JSON formatting from Gemini's response
function parseGeminiJSON(text) {
  let cleaned = text.trim();
  // Remove starting ```json or ``` code blocks
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.substring(7);
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.substring(3);
  }
  
  // Remove ending ```
  if (cleaned.endsWith("```")) {
    cleaned = cleaned.substring(0, cleaned.length - 3);
  }
  
  return JSON.parse(cleaned.trim());
}

// All AI routes require a valid JWT token
router.use(verifyToken);

/**
 * Helper: Enforce only Premium (subscriptionStatus === "premium") users can use AI features
 */
async function enforcePremium(req, res, next) {
  try {
    const user = await User.findByPk(req.user.id);
    if (!hasElite(user)) {
      return res.status(403).json({ 
        message: "This AI feature is Elite-only. Go Elite to unlock premium capabilities!", 
        code: "NOT_PREMIUM" 
      });
    }
    req.fullUser = user;
    next();
  } catch (err) {
    console.error("AI premium check error:", err.message);
    res.status(500).json({ message: "Server error checking subscription." });
  }
}

async function allowPremiumOrArtist(req, res, next) {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(401).json({ message: "Invalid user. Please log in again." });
    }

    if (hasElite(user) || user.role === "artist") {
      req.fullUser = user;
      return next();
    }

    return res.status(403).json({
      message: "This AI feature is Elite-only. Go Elite to unlock premium capabilities!",
      code: "NOT_PREMIUM"
    });
  } catch (err) {
    console.error("AI premium/artist check error:", err.message);
    res.status(500).json({ message: "Server error checking permissions." });
  }
}

const moodPatterns = {
  Chill: /acoustic|folk|chill|r&b|slow/i,
  Hype: /dance|hip.hop|pop|rock|rap/i,
  Focus: /ambient|lo.fi|instrumental|acoustic|jazz/i,
  Heartbreak: /heart|ballad|break|sad|love|miss/i,
  'Late Night': /night|alternative|electronic|r&b/i,
  'OPM Vibes': /opm|pinoy|filipino|tagalog/i,
}

// Keep the same premium checks and approved catalog when the provider is unavailable.
function localQueue(req, mood) {
  const {allSongs,likedSongIds,recentTitles} = req
  const favorites = allSongs.filter(song=>likedSongIds.includes(song.id) || recentTitles.includes(song.title))
  const tastes = new Set(favorites.map(s=>s.genre).filter(Boolean))
  const artists = new Set(favorites.map(s=>s.artistId))
  const pattern = Object.hasOwn(moodPatterns,mood) ? moodPatterns[mood] : null
  const terms = (mood || '').toLowerCase().split(/[^\p{L}\p{N}]+/u)
    .filter(term => term.length >= 3 && !['some','play','music','songs','with','the','for','like'].includes(term))
  function score(song) {
    if (mood) {
      const text = [song.title,song.artist?.username,song.genre,song.description].join(' ').toLowerCase()
      return Number(pattern?.test(text) || false) + terms.filter(term => text.includes(term)).length
    }
    return 3*artists.has(song.artistId) + 2*tastes.has(song.genre) - Number(favorites.includes(song))
  }
  const songs = [...allSongs].sort((a,b)=>score(b)-score(a) || b.plays-a.plays || b.id-a.id)
  return {
    source:'local', songs:songs.slice(0,mood ? 10 : 8), mood,
    reason:mood ? 'Matched against song titles, genres and descriptions in the catalog.'
      : favorites.length ? 'Based on the artists and genres you liked or played recently.' : 'Popular and recent tracks from the catalog.'
  }
}

async function recommend(req,res,prompt,mood) {
  try {
    const result = parseGeminiJSON(await generateText(prompt))
    const catalog = new Map(req.allSongs.map(song=>[song.id,song]))
    const ids = [...new Set(result.songs.map(s=>s.id))]
    const songs = ids.map(id=>catalog.get(id)).filter(Boolean).slice(0,mood ? 10 : 8)
    if (songs.length) return res.json({source:'gemini',songs,mood,reason:typeof result.reason==='string'?result.reason:''})
  } catch { /* Provider unavailable or malformed output */ }
  return res.json(localQueue(req,mood))
}

async function catalog(req,res,next) {
  try {
    const likes = await SongLike.findAll({where:{userId:req.user.id},attributes:['songId'],order:[['createdAt','DESC']],limit:30})
    req.likedSongIds = likes.map(like => like.songId)
    const find = options => Song.findAll({
      include:[{model:User,as:'artist',attributes:['username']}],...options
    })
    const latest = await find({where:{status:'approved'},limit:100,order:[['createdAt','DESC']]})
    const favorites = await find({where:{status:'approved',id:req.likedSongIds}})
    const history = await require('../history').recent(req.user.id)
    req.recentTitles = history.map(song => song.title)
    req.allSongs = [...new Map([...latest,...favorites,...history].map(song => [song.id,song])).values()]
    next()
  } catch(error) { next(error) }
}

router.post("/for-you", enforcePremium, catalog, async (req, res) => {
  const { likedSongIds, allSongs } = req;

  if (!allSongs || allSongs.length === 0) {
    return res.json({ songs: [], reason: "No songs available in the catalog yet." });
  }

    const likedSongs = allSongs.filter(s => likedSongIds.includes(s.id));

    const prompt = `You are a personalized music AI curator for "Synith AI", a music streaming platform for Filipino independent artists.
Their recently played titles, newest first: ${JSON.stringify(req.recentTitles)}
The user has liked the following songs:
${JSON.stringify(likedSongs.map(s => ({ id: s.id, title: s.title, genre: s.genre, artist: s.artist?.username })), null, 2)}

Here is the complete catalog of available songs in Synith AI:
${JSON.stringify(allSongs.map(s => ({ id: s.id, title: s.title, genre: s.genre, artist: s.artist?.username, description: s.description })), null, 2)}

Your task:
1. Analyze the genres, styles, and artists of the user's liked songs.
2. From the catalog of available songs, select up to 8 songs that best match the user's musical preferences.
3. If the user has no liked songs or very few, pick 8 high-quality, diverse songs from the catalog as a recommendation.
4. Keep the list order as recommendations from most relevant to least relevant.
5. Provide a short, warm, and highly engaging explanation (1-2 sentences) of why these songs were selected. Start the message with "✦". For example, "✦ Based on your love for acoustic OPM, we curated these fresh tracks just for you!" or "✦ Kick off your musical journey with these stellar Filipino independent releases!"

Return a raw JSON object with exactly these keys (NO markdown code blocks, NO \`\`\`json, NO trailing text):
{
  "songs": [array of up to 8 selected song objects, keeping all original fields including id, title, genre, artist, etc.],
  "reason": "explanation string starting with ✦"
}`;

  return recommend(req,res,prompt)
});

/**
 * POST /api/ai/mood-queue
 * Body: { mood: "Chill" }
 * Returns: { songs: [...], mood }
 */
router.post("/mood-queue", enforcePremium, catalog, async (req, res) => {
  const mood = typeof req.body?.mood === 'string' ? req.body.mood.trim() : ''
  if (mood.length > 160) return res.status(400).json({message:'Keep the request within 160 characters.'})
  const { allSongs } = req;

  if (!mood) {
    return res.status(400).json({ message: "Mood is required." });
  }

  if (allSongs.length === 0) {
    return res.json({ songs: [], mood });
  }

    const prompt = `You are an expert AI music DJ for "Synith AI", a music streaming platform for Filipino independent artists.
The user wants to generate a queue of songs that perfectly fits the mood: "${mood}".

Here is the complete catalog of available songs:
${JSON.stringify(allSongs.map(s => ({ id: s.id, title: s.title, genre: s.genre, artist: s.artist?.username, description: s.description })), null, 2)}

Your task:
1. Select up to 10 songs from the catalog that best match the vibe of the mood "${mood}".
Guidance for moods:
- "Chill": Acoustic, laid-back, warm, slow, cozy indie pop/folk.
- "Hype": Energetic, upbeat, dance, hip-hop, rap, fast-paced indie rock.
- "Focus": Soft, ambient, lo-fi, gentle acoustic, or rhythmic music.
- "Heartbreak": Sad, emotional ballads, heartbreak indie rock, deep emotional lyrics.
- "Late Night": Moody, deep, soft rock, alternative indie, electronic vibes, nighttime feel.
- "OPM Vibes": Traditional OPM feel, local indie acoustic/pop, heartfelt Filipino lyrics.

2. Return a raw JSON object with exactly these keys (NO markdown code blocks, NO \`\`\`json, NO trailing text):
{
  "songs": [array of up to 10 selected song objects, keeping all original fields including id, title, genre, artist, etc.]
}`;

  return recommend(req,res,prompt,mood)
});

/**
 * POST /api/ai/write-description
 * Body: { title, genre, roughDescription }
 * Returns: { description }
 */
router.post("/write-description", allowPremiumOrArtist, async (req, res) => {
  const { title, genre, roughDescription } = req.body;

  if (!title || !genre) {
    return res.status(400).json({ message: "Fill in title and genre first." });
  }

  try {
    const prompt = `You are a professional music copywriter and biographer. Rewrite the following rough description into a highly polished, professional, and captivating 2-3 sentence song description. It must be suitable for a premium music streaming platform, highlight the musicality or emotional depth of the track, and hook the listener.

Song Title: "${title}"
Genre: "${genre}"
Rough Artist Description: "${roughDescription || 'A beautiful new release.'}"

Return a raw JSON object with exactly these keys (NO markdown code blocks, NO \`\`\`json, NO trailing text):
{
  "description": "your polished 2-3 sentence description here"
}`;

    const result = parseGeminiJSON(await generateText(prompt))
    if (typeof result.description === 'string' && result.description.trim()) {
      return res.json({source:'gemini',description:result.description.trim()})
    }
  } catch { /* Use the artist's input for a local draft. */ }
  const notes = typeof roughDescription === 'string' ? roughDescription.trim() : ''
  res.json({source:'local',description:['“'+title+'” is a '+genre+' track.',notes].filter(Boolean).join(' ')})
})

module.exports = router
