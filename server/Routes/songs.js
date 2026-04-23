// ─────────────────────────────────────────────────────────────
// Routes/songs.js
// Public streaming + protected song listing.
// ─────────────────────────────────────────────────────────────

const express     = require("express");
const path        = require("path");
const verifyToken = require("../middleware/auth"); // → ../middleware/auth.js
const { Song, User } = require("../models");

const router = express.Router();

// ─── PUBLIC: Stream MP3 ───────────────────────────────────────
// No auth needed — the HTML5 <audio> src attribute loads this directly.
router.get("/stream/:filename", (req, res) => {
  const filePath = path.join(__dirname, "..", "uploads", "songs", req.params.filename);
  res.sendFile(filePath, (err) => {
    if (err) res.status(404).json({ message: "Audio file not found." });
  });
});

// ─── PUBLIC: Serve cover image ────────────────────────────────
router.get("/cover/:filename", (req, res) => {
  const filePath = path.join(__dirname, "..", "uploads", "covers", req.params.filename);
  res.sendFile(filePath, (err) => {
    if (err) res.status(404).json({ message: "Cover not found." });
  });
});

// ─── PROTECTED routes below ───────────────────────────────────
router.use(verifyToken);

// GET all approved songs (shown to listeners)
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

// POST increment play count
router.post("/:id/play", async (req, res) => {
  try {
    const song = await Song.findByPk(req.params.id);
    if (!song || song.status !== "approved") {
      return res.status(404).json({ message: "Song not found." });
    }
    await song.increment("plays");
    res.json({ plays: (song.plays || 0) + 1 });
  } catch (err) {
    console.error("Songs /play error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

module.exports = router;