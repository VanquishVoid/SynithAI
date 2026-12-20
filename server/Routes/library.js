const express     = require("express");
const verifyToken = require("../middleware/auth");
const { SongLike, SavedAlbum, SavedPlaylist, Song, Album, Playlist, User, PlaylistSong, AlbumSong } = require("../models");

const router = express.Router();
router.use(verifyToken);

// ─── GET Liked Songs ──────────────────────────────────────────
router.get("/likes", async (req, res) => {
  try {
    const likes = await SongLike.findAll({
      where: { userId: req.user.id },
      include: [{model: Song, as:"song", attributes:[], required:true, where:{status:"approved"}}],
      attributes: ["songId"]
    });
    res.json(likes.map(l => l.songId));
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── TOGGLE Song Like ─────────────────────────────────────────
router.post("/likes/:songId", async (req, res) => {
  try {
    const songId = req.params.songId;
    const approved = await Song.findOne({where:{id:songId,status:'approved'},attributes:['id']})
    if (!approved) return res.status(404).json({message:'Track unavailable.'})
    const existing = await SongLike.findOne({ where: { userId: req.user.id, songId } });
    if (existing) {
      await existing.destroy();
      return res.json({ liked: false });
    }
    await SongLike.create({ userId: req.user.id, songId });
    res.json({ liked: true });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── GET Saved Items ──────────────────────────────────────────
router.get("/saved", async (req, res) => {
  try {
    const albums = await SavedAlbum.findAll({ where: { userId: req.user.id }, attributes: ["albumId"] });
    const playlists = await SavedPlaylist.findAll({ where: { userId: req.user.id }, attributes: ["playlistId"] });
    res.json({
      albums: albums.map(a => a.albumId),
      playlists: playlists.map(p => p.playlistId)
    });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── TOGGLE Album Save ────────────────────────────────────────
router.post("/save-album/:albumId", async (req, res) => {
  try {
    const albumId = req.params.albumId;
    const existing = await SavedAlbum.findOne({ where: { userId: req.user.id, albumId } });
    if (existing) {
      await existing.destroy();
      return res.json({ saved: false });
    }
    await SavedAlbum.create({ userId: req.user.id, albumId });
    res.json({ saved: true });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── TOGGLE Playlist Save ─────────────────────────────────────
router.post("/save-playlist/:playlistId", async (req, res) => {
  try {
    const playlistId = req.params.playlistId;
    const existing = await SavedPlaylist.findOne({ where: { userId: req.user.id, playlistId } });
    if (existing) {
      await existing.destroy();
      return res.json({ saved: false });
    }
    await SavedPlaylist.create({ userId: req.user.id, playlistId });
    res.json({ saved: true });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

module.exports = router;
