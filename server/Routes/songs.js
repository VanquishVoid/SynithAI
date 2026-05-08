// ─────────────────────────────────────────────────────────────
// Routes/songs.js
// Public streaming + protected song listing + usage enforcement.
// ─────────────────────────────────────────────────────────────

const express     = require("express");
const path        = require("path");
const verifyToken = require("../middleware/auth");
const { Song, User } = require("../models");

const router = express.Router();

// ── Constants ────────────────────────────────────────────────
const FREE_DAILY_LIMIT = 20;   // songs per day for free users
const FREE_SKIP_LIMIT  = 6;    // skips per hour for free users

// ── Helper: reset daily/hourly counters if stale ─────────────
async function resetCountersIfNeeded(user) {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  if (!user.lastResetDate || user.lastResetDate.toString().slice(0, 10) !== today) {
    await user.update({ dailyPlays: 0, skipsUsed: 0, lastResetDate: today });
    user.dailyPlays = 0;
    user.skipsUsed  = 0;
  }
}

// ─── PUBLIC: Stream MP3 ───────────────────────────────────────
router.get("/stream/:filename", (req, res) => {
  const filePath = path.join(__dirname, "..", "uploads", "songs", req.params.filename);
  res.sendFile(filePath, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ message: "Audio file not found." });
    }
  });
});

// ─── PUBLIC: Serve cover image ────────────────────────────────
router.get("/cover/:filename", (req, res) => {
  const filePath = path.join(__dirname, "..", "uploads", "covers", req.params.filename);
  res.sendFile(filePath, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ message: "Cover not found." });
    }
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

// ─── POST: Increment play count + enforce daily limit ─────────
router.post("/:id/play", async (req, res) => {
  try {
    const song = await Song.findByPk(req.params.id);
    if (!song || song.status !== "approved") {
      return res.status(404).json({ message: "Song not found." });
    }

    // Fetch the full user to check subscription + usage
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found." });

    const isPremium = user.subscriptionStatus === "premium";

    // Reset counters if it's a new day
    await resetCountersIfNeeded(user);

    // Enforce daily play limit for free users
    if (!isPremium && user.dailyPlays >= FREE_DAILY_LIMIT) {
      return res.status(403).json({
        message: "Daily play limit reached.",
        code: "DAILY_LIMIT",
        limit: FREE_DAILY_LIMIT,
        isPremium: false,
      });
    }

    // Increment song plays + user daily plays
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

    // Premium users skip freely
    if (isPremium) {
      return res.json({ skipsUsed: 0, limit: null, isPremium: true });
    }

    // Reset if new day
    await resetCountersIfNeeded(user);

    // Enforce skip limit
    if (user.skipsUsed >= FREE_SKIP_LIMIT) {
      return res.status(403).json({
        message: "Hourly skip limit reached.",
        code: "SKIP_LIMIT",
        limit: FREE_SKIP_LIMIT,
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