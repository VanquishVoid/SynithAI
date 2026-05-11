// Routes/albums.js
const express     = require("express");
const multer      = require("multer");
const path        = require("path");
const fs          = require("fs");
const verifyToken = require("../middleware/auth");
const { Album, AlbumSong, Song, User, Follower, Notification } = require("../models");

const router = express.Router();
router.use(verifyToken);

// ── Cover art upload ─────────────────────────────────────────
const coversDir = path.join(__dirname, "..", "uploads", "covers");
if (!fs.existsSync(coversDir)) fs.mkdirSync(coversDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, coversDir),
  filename:    (_, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random()*1e6)}${path.extname(file.originalname).toLowerCase()}`),
});
const upload = multer({
  storage,
  fileFilter: (_, file, cb) => file.mimetype.startsWith("image/") ? cb(null, true) : cb(new Error("Images only")),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

// ─── Helper: check artist is approved ────────────────────────
async function requireApprovedArtist(req, res) {
  const user = await User.findByPk(req.user.id);
  if (!user || user.role !== "artist" || user.artistStatus !== "approved") {
    res.status(403).json({ message: "Only approved artists can manage albums." });
    return null;
  }
  return user;
}

// ─── GET /api/albums/my ──────────────────────────────────────
// Artist: get all their albums
router.get("/my", async (req, res) => {
  try {
    const albums = await Album.findAll({
      where: { artistId: req.user.id },
      include: [{
        model: AlbumSong, as: "tracks",
        include: [{
          model: Song, as: "song",
          attributes: ["id","title","genre","coverPath","filePath","plays","status"],
          include: [{ model: User, as: "artist", attributes: ["username", "avatarPath"] }]
        }],
        order: [["trackNo","ASC"]],
      }],
      order: [["createdAt","DESC"]],
    });
    res.json(albums);
  } catch (err) {
    console.error("GET /albums/my error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── GET /api/albums/published ───────────────────────────────
// Listeners: get all published albums
router.get("/published", async (req, res) => {
  try {
    const albums = await Album.findAll({
      where: { status: "published" },
      include: [
        { model: User, as: "artist", attributes: ["username", "avatarPath"] },
        {
          model: AlbumSong, as: "tracks",
          include: [{
            model: Song, as: "song",
            attributes: ["id","title","genre","coverPath","filePath","plays","status"],
            include: [{ model: User, as: "artist", attributes: ["username"] }]
          }],
          order: [["trackNo","ASC"]],
        },
      ],
      order: [["createdAt","DESC"]],
    });
    res.json(albums);
  } catch (err) {
    console.error("GET /albums/published error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── GET /api/albums/:id ─────────────────────────────────────
router.get("/:id", async (req, res) => {
  try {
    const album = await Album.findByPk(req.params.id, {
      include: [
        { model: User, as: "artist", attributes: ["username", "avatarPath"] },
        {
          model: AlbumSong, as: "tracks",
          include: [{
            model: Song, as: "song",
            include: [{ model: User, as: "artist", attributes: ["username", "avatarPath"] }]
          }],
          order: [["trackNo","ASC"]],
        },
      ],
    });
    if (!album) return res.status(404).json({ message: "Album not found." });
    res.json(album);
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── POST /api/albums ────────────────────────────────────────
// Create a new album (starts as draft)
router.post("/", upload.single("cover"), async (req, res) => {
  const user = await requireApprovedArtist(req, res);
  if (!user) return;

  const { title, description, genre } = req.body;
  if (!title?.trim()) {
    if (req.file) fs.unlinkSync(req.file.path);
    return res.status(400).json({ message: "Album title is required." });
  }

  try {
    const album = await Album.create({
      artistId:    req.user.id,
      title:       title.trim(),
      description: description || null,
      genre:       genre       || null,
      coverPath:   req.file    ? req.file.filename : null,
      status:      "draft",
    });
    res.status(201).json({ message: "Album created.", album });
  } catch (err) {
    if (req.file) fs.unlinkSync(req.file.path);
    console.error("POST /albums error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── PUT /api/albums/:id ─────────────────────────────────────
// Edit album metadata
router.put("/:id", upload.single("cover"), async (req, res) => {
  const user = await requireApprovedArtist(req, res);
  if (!user) return;

  try {
    const album = await Album.findOne({ where: { id: req.params.id, artistId: req.user.id } });
    if (!album) return res.status(404).json({ message: "Album not found." });

    const { title, description, genre } = req.body;
    const updates = {};
    if (title?.trim()) updates.title = title.trim();
    if (description !== undefined) updates.description = description;
    if (genre !== undefined) updates.genre = genre;
    if (req.file) {
      // Delete old cover if exists
      if (album.coverPath) {
        const oldPath = path.join(coversDir, album.coverPath);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      updates.coverPath = req.file.filename;
    }

    await album.update(updates);
    res.json({ message: "Album updated.", album });
  } catch (err) {
    if (req.file) fs.unlinkSync(req.file.path);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── POST /api/albums/:id/publish ────────────────────────────
// Make album visible to all listeners
router.post("/:id/publish", async (req, res) => {
  const user = await requireApprovedArtist(req, res);
  if (!user) return;

  try {
    const album = await Album.findOne({ where: { id: req.params.id, artistId: req.user.id } });
    if (!album) return res.status(404).json({ message: "Album not found." });

    // Must have at least 1 song
    const trackCount = await AlbumSong.count({ where: { albumId: album.id } });
    if (trackCount === 0) {
      return res.status(400).json({ message: "Add at least one song before publishing." });
    }

    await album.update({ status: "published" });

    // Notify followers
    const followers = await Follower.findAll({
      where: { artistId: album.artistId, notifications: true }
    });

    if (followers.length > 0) {
      const notifs = followers.map(f => ({
        userId: f.userId,
        type: "new_album",
        title: "New Album Released!",
        message: `${user.username} just published a new album: "${album.title}"`,
        link: `/artist/${user.username}` 
      }));
      await Notification.bulkCreate(notifs);
    }

    res.json({ message: "Album published." });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── POST /api/albums/:id/unpublish ──────────────────────────
router.post("/:id/unpublish", async (req, res) => {
  const user = await requireApprovedArtist(req, res);
  if (!user) return;

  try {
    const album = await Album.findOne({ where: { id: req.params.id, artistId: req.user.id } });
    if (!album) return res.status(404).json({ message: "Album not found." });
    await album.update({ status: "draft" });
    res.json({ message: "Album set to draft." });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── DELETE /api/albums/:id ──────────────────────────────────
router.delete("/:id", async (req, res) => {
  const user = await requireApprovedArtist(req, res);
  if (!user) return;

  try {
    const album = await Album.findOne({ where: { id: req.params.id, artistId: req.user.id } });
    if (!album) return res.status(404).json({ message: "Album not found." });

    if (album.coverPath) {
      const coverPath = path.join(coversDir, album.coverPath);
      if (fs.existsSync(coverPath)) fs.unlinkSync(coverPath);
    }

    await AlbumSong.destroy({ where: { albumId: album.id } });
    await album.destroy();
    res.json({ message: "Album deleted." });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── POST /api/albums/:id/songs ──────────────────────────────
// Add a song to an album
router.post("/:id/songs", async (req, res) => {
  const user = await requireApprovedArtist(req, res);
  if (!user) return;

  const { songId, trackNo } = req.body;
  if (!songId) return res.status(400).json({ message: "songId is required." });

  try {
    const album = await Album.findOne({ where: { id: req.params.id, artistId: req.user.id } });
    if (!album) return res.status(404).json({ message: "Album not found." });

    // Song must be approved and belong to this artist
    const song = await Song.findOne({ where: { id: songId, artistId: req.user.id, status: "approved" } });
    if (!song) return res.status(404).json({ message: "Song not found or not approved yet." });

    const existing = await AlbumSong.findOne({ where: { albumId: album.id, songId } });
    if (existing) return res.status(409).json({ message: "Song already in this album." });

    // Auto-assign track number if not provided
    const maxTrack = await AlbumSong.max("trackNo", { where: { albumId: album.id } }) || 0;
    await AlbumSong.create({
      albumId: album.id,
      songId,
      trackNo: trackNo || (maxTrack + 1),
    });

    res.status(201).json({ message: "Song added to album." });
  } catch (err) {
    console.error("POST /albums/:id/songs error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── DELETE /api/albums/:id/songs/:songId ────────────────────
// Remove a song from an album
router.delete("/:id/songs/:songId", async (req, res) => {
  const user = await requireApprovedArtist(req, res);
  if (!user) return;

  try {
    const album = await Album.findOne({ where: { id: req.params.id, artistId: req.user.id } });
    if (!album) return res.status(404).json({ message: "Album not found." });

    await AlbumSong.destroy({ where: { albumId: album.id, songId: req.params.songId } });
    res.json({ message: "Song removed from album." });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

module.exports = router;