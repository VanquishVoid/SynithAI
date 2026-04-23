// ─────────────────────────────────────────────────────────────
// Routes/admin.js
// All admin-only API endpoints.
// Protected by verifyToken + adminOnly middleware.
// ─────────────────────────────────────────────────────────────

const express    = require("express");
const verifyToken = require("../middleware/auth");      // JWT check  → ../middleware/auth.js
const adminOnly   = require("../middleware/adminOnly"); // Role check → ../middleware/adminOnly.js
const { User, Song, ArtistApplication } = require("../models");

const router = express.Router();

// Apply both guards to every route in this file
router.use(verifyToken);
router.use(adminOnly);

// ─── PLATFORM STATS ──────────────────────────────────────────
router.get("/stats", async (req, res) => {
  try {
    const totalUsers   = await User.count();
    const totalArtists = await User.count({ where: { role: "artist", artistStatus: "approved" } });
    const totalSongs   = await Song.count({ where: { status: "approved" } });
    const pendingApps  = await ArtistApplication.count({ where: { status: "pending" } });
    const pendingSongs = await Song.count({ where: { status: "pending" } });

    res.json({ users: totalUsers, artists: totalArtists, songs: totalSongs, pendingApps, pendingSongs });
  } catch (err) {
    console.error("Admin /stats error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── LIST PENDING ARTIST APPLICATIONS ───────────────────────
router.get("/applications", async (req, res) => {
  try {
    const apps = await ArtistApplication.findAll({
      where: { status: "pending" },
      include: [{ model: User, as: "user", attributes: ["username", "email"] }],
      order: [["createdAt", "ASC"]],
    });
    res.json(apps);
  } catch (err) {
    console.error("Admin /applications error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── APPROVE ARTIST APPLICATION ──────────────────────────────
router.post("/applications/:id/approve", async (req, res) => {
  try {
    const app = await ArtistApplication.findByPk(req.params.id);
    if (!app) return res.status(404).json({ message: "Application not found." });

    await app.update({ status: "approved", adminNote: req.body.note || null });
    await User.update(
      { role: "artist", artistStatus: "approved" },
      { where: { id: app.userId } }
    );
    res.json({ message: "Artist approved." });
  } catch (err) {
    console.error("Admin approve artist error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── REJECT ARTIST APPLICATION ───────────────────────────────
router.post("/applications/:id/reject", async (req, res) => {
  try {
    const app = await ArtistApplication.findByPk(req.params.id);
    if (!app) return res.status(404).json({ message: "Application not found." });

    await app.update({ status: "rejected", adminNote: req.body.note || null });
    await User.update({ artistStatus: "rejected" }, { where: { id: app.userId } });
    res.json({ message: "Application rejected." });
  } catch (err) {
    console.error("Admin reject artist error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── LIST PENDING SONGS ───────────────────────────────────────
router.get("/pending-songs", async (req, res) => {
  try {
    const songs = await Song.findAll({
      where: { status: "pending" },
      include: [{ model: User, as: "artist", attributes: ["username"] }],
      order: [["createdAt", "ASC"]],
    });
    res.json(songs);
  } catch (err) {
    console.error("Admin /pending-songs error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── APPROVE SONG ─────────────────────────────────────────────
router.post("/song/:id/approve", async (req, res) => {
  try {
    const song = await Song.findByPk(req.params.id);
    if (!song) return res.status(404).json({ message: "Song not found." });
    await song.update({ status: "approved", adminNote: req.body.note || null });
    res.json({ message: "Song published." });
  } catch (err) {
    console.error("Admin approve song error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── REJECT SONG ──────────────────────────────────────────────
router.post("/song/:id/reject", async (req, res) => {
  try {
    const song = await Song.findByPk(req.params.id);
    if (!song) return res.status(404).json({ message: "Song not found." });
    await song.update({ status: "rejected", adminNote: req.body.note || null });
    res.json({ message: "Song rejected." });
  } catch (err) {
    console.error("Admin reject song error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── LIST ALL USERS ───────────────────────────────────────────
router.get("/users", async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: ["id", "username", "email", "role", "artistStatus", "createdAt"],
      order: [["createdAt", "DESC"]],
    });
    res.json(users);
  } catch (err) {
    console.error("Admin /users error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

module.exports = router;