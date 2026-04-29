// ─────────────────────────────────────────────────────────────
// Routes/songs.js
// Public streaming + protected song listing.
// ─────────────────────────────────────────────────────────────

const express     = require("express");
const path        = require("path");
const verifyToken = require("../middleware/auth");
const { Song, User } = require("../models");

const router = express.Router();

// ─── PUBLIC: Stream MP3 ───────────────────────────────────────
router.get("/stream/:filename", (req, res) => {
  const filePath = path.join(__dirname, "..", "uploads", "songs", req.params.filename);
  
  res.sendFile(filePath, (err) => {
    // If an error occurs (e.g. file not found), check if headers were already sent.
    // If not, we can safely send the 404 response.
    if (err && !res.headersSent) {
      res.status(404).json({ message: "Audio file not found." });
    }
    // If headers were already sent, do nothing—the stream has already 
    // partially succeeded or failed on the client side, so we shouldn't touch the response.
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

// GET all approved songs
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
      // Using 'return' here prevents the code below from executing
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