const express = require("express");
const verifyToken = require("../middleware/auth");
const { User, Song } = require("../models");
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
    if (!user || user.subscriptionStatus !== "premium") {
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

    if (user.subscriptionStatus === "premium" || user.role === "artist") {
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

/**
 * POST /api/ai/for-you
 * Body: { likedSongIds: [1,2,3], allSongs: [...] }
 * Returns: { songs: [...], reason: "short explanation string" }
 */
router.post("/for-you", enforcePremium, async (req, res) => {
  const { likedSongIds = [], allSongs = [] } = req.body;

  if (!allSongs || allSongs.length === 0) {
    return res.json({ songs: [], reason: "No songs available in the catalog yet." });
  }

  try {
    const likedSongs = allSongs.filter(s => likedSongIds.includes(s.id));

    const prompt = `You are a personalized music AI curator for "Synith AI", a music streaming platform for Filipino independent artists.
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

    const aiResponse = await generateText(prompt);
    let result;
    try {
      result = parseGeminiJSON(aiResponse);
    } catch (parseErr) {
      console.warn("Failed to parse Gemini JSON directly, attempting recovery:", parseErr.message, "Raw response:", aiResponse);
      // Fallback: manually construct from allSongs if parsing failed
      const songsToReturn = allSongs.slice(0, Math.min(8, allSongs.length));
      result = {
        songs: songsToReturn,
        reason: "✦ We've handpicked some of the finest indie tracks from our catalog for you today!"
      };
    }

    // Ensure we map back the complete song objects from allSongs (so any extra fields are preserved)
    const recommendedSongIds = (result.songs || []).map(s => s.id);
    const resolvedSongs = allSongs.filter(s => recommendedSongIds.includes(s.id));
    
    // Sort resolvedSongs by the order recommended by AI
    const sortedResolved = resolvedSongs.sort((a, b) => {
      return recommendedSongIds.indexOf(a.id) - recommendedSongIds.indexOf(b.id);
    });

    res.json({
      songs: sortedResolved.length > 0 ? sortedResolved : allSongs.slice(0, 8),
      reason: result.reason || "✦ Curated just for you based on your unique indie preferences!"
    });

  } catch (err) {
    console.error("AI for-you error:", err.message);
    res.status(500).json({ message: "AI error" });
  }
});

/**
 * POST /api/ai/mood-queue
 * Body: { mood: "Chill", allSongs: [...] }
 * Returns: { songs: [...], mood }
 */
router.post("/mood-queue", enforcePremium, async (req, res) => {
  const { mood, allSongs = [] } = req.body;

  if (!mood) {
    return res.status(400).json({ message: "Mood is required." });
  }

  if (allSongs.length === 0) {
    return res.json({ songs: [], mood });
  }

  try {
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

    const aiResponse = await generateText(prompt);
    let result;
    try {
      result = parseGeminiJSON(aiResponse);
    } catch (parseErr) {
      console.warn("Failed to parse Gemini JSON directly, attempting recovery:", parseErr.message);
      // Fallback: pick some songs matching the mood using simple search
      const filtered = allSongs.slice(0, Math.min(10, allSongs.length));
      result = { songs: filtered };
    }

    const selectedSongIds = (result.songs || []).map(s => s.id);
    const resolvedSongs = allSongs.filter(s => selectedSongIds.includes(s.id));
    
    // Sort resolvedSongs by the order recommended by AI
    const sortedResolved = resolvedSongs.sort((a, b) => {
      return selectedSongIds.indexOf(a.id) - selectedSongIds.indexOf(b.id);
    });

    res.json({
      songs: sortedResolved.length > 0 ? sortedResolved : allSongs.slice(0, 10),
      mood
    });

  } catch (err) {
    console.error("AI mood-queue error:", err.message);
    res.status(500).json({ message: "AI error" });
  }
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

    const aiResponse = await generateText(prompt);
    let result;
    try {
      result = parseGeminiJSON(aiResponse);
    } catch (parseErr) {
      console.warn("Failed to parse Gemini description JSON directly, recovering:", parseErr.message);
      result = { description: aiResponse.trim() };
    }

    res.json({
      description: result.description || "A captivating and emotional new indie release that blends authentic soundscapes with striking vocal depth."
    });

  } catch (err) {
    console.error("AI write-description error:", err.message);
    res.status(500).json({ message: "AI error" });
  }
});

module.exports = router;
