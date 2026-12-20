const {commitUploads, removeMedia, uploader} = require('../media')
// ─────────────────────────────────────────────────────────────
// Routes/playlists.js
// Playlist CRUD — available to both users and artists.
// ─────────────────────────────────────────────────────────────

const express     = require("express");
const { Op }      = require("sequelize");

const verifyToken = require("../middleware/auth");
const { Playlist, PlaylistSong, Song, User, sequelize } = require("../models");

const router = express.Router();
router.use(verifyToken);

// ── Cover art upload ─────────────────────────────────────────
const upload = uploader('covers', false)

function validateName(req,res,next) {
  if (req.method === 'PUT' && req.body.name === undefined) return next()
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  if (!name || [...name].length > 100) {
    return res.status(400).json({message:'Use a playlist name between 1 and 100 characters.'})
  }
  req.body.name = name
  next()
}

// ─── GET my playlists ─────────────────────────────────────────
router.get("/my", async (req, res) => {
  try {
    const playlists = await Playlist.findAll({
      where: { userId: req.user.id },
      include: [{
        model: PlaylistSong,
        as: "tracks", required: false,
        include: [{ model: Song, as: "song", required: true, where: { status: "approved" }, include: [{ model: User, as: "artist", attributes: ["username"] }] }],
        order: [["position", "ASC"]],
      }],
      order: [["createdAt", "DESC"]],
    });
    res.json(playlists);
  } catch (err) {
    console.error("GET /playlists/my error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── GET public playlists ─────────────────────────────────────
router.get("/public", async (req, res) => {
  try {
    const playlists = await Playlist.findAll({
      where: { 
        visibility: "public"
      },
      include: [
        { model: User, as: "owner", attributes: ["username"] },
        {
          model: PlaylistSong, as: "tracks", required: false,
          include: [{ model: Song, as: "song", required: true, where: { status: "approved" }, include: [{ model: User, as: "artist", attributes: ["username"] }] }],
          order: [["position", "ASC"]],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    res.json(playlists);
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── CREATE playlist ──────────────────────────────────────────
router.post("/", upload.single("cover"), validateName, async (req, res) => {
  const { name, description, visibility } = req.body;
  try {
    const playlist = await commitUploads(req,res,()=>Playlist.create({
      userId: req.user.id,
      name,
      description: description || null,
      visibility: visibility === "public" ? "public" : "private",
      coverPath: req.file ? req.file.filename : null,
    }))
    if (!playlist) return
    res.status(201).json({ message: "Playlist created.", playlist });
  } catch (err) {
    console.error("POST /playlists error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── ADD song to playlist ─────────────────────────────────────
router.post("/:id/songs", async (req, res) => {
  try {
    const playlist = await Playlist.findByPk(req.params.id);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });
    if (playlist.userId !== req.user.id) return res.status(403).json({ message: "Not your playlist." });

    const { songId } = req.body;
    if (!songId) return res.status(400).json({ message: "songId is required." });

    // Check song exists and is approved
    const song = await Song.findOne({ where: { id: songId, status: "approved" } });
    if (!song) return res.status(404).json({ message: "Song not found or not approved." });

    // Check not already in playlist
    const exists = await PlaylistSong.findOne({ where: { playlistId: playlist.id, songId } });
    if (exists) return res.status(409).json({ message: "Song already in playlist." });

    // Set position to end
    const count = await PlaylistSong.count({ where: { playlistId: playlist.id } });
    await PlaylistSong.create({ playlistId: playlist.id, songId, position: count + 1 });

    res.status(201).json({ message: "Song added to playlist.", playlistName: playlist.name });
  } catch (err) {
    console.error("POST /playlists/:id/songs error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── REMOVE song from playlist ────────────────────────────────
router.delete("/:id/songs/:songId", async (req, res) => {
  try {
    const playlist = await Playlist.findByPk(req.params.id);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });
    if (playlist.userId !== req.user.id) return res.status(403).json({ message: "Not your playlist." });

    await PlaylistSong.destroy({ where: { playlistId: playlist.id, songId: req.params.songId } });
    res.json({ message: "Song removed." });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── UPDATE playlist (name, description, visibility, cover) ──
router.put("/:id", upload.single("cover"), validateName, async (req, res) => {
  try {
    const playlist = await Playlist.findByPk(req.params.id);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });
    if (playlist.userId !== req.user.id) return res.status(403).json({ message: "Not your playlist." });

    const { name, description, visibility } = req.body;
    const updates = {
      name:        name ?? playlist.name,
      description: description        ?? playlist.description,
      visibility:  visibility === undefined ? playlist.visibility : (visibility === "public" ? "public" : "private"),
    };

    const previousImage = playlist.coverPath
    const saved = await commitUploads(req,res,()=>{
      if (req.file) updates.coverPath = req.file.filename;
      return playlist.update(updates);
    },previousImage)
    if (!saved) return
    res.json({ message: "Playlist updated.", playlist });
  } catch (err) {
    console.error("PUT /playlists/:id error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── DELETE playlist ──────────────────────────────────────────
router.delete("/:id", async (req, res) => {
  try {
    const playlist = await Playlist.findByPk(req.params.id);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });
    if (playlist.userId !== req.user.id) return res.status(403).json({ message: "Not your playlist." });

    const {sequelize, SavedPlaylist} = require('../models')
    await sequelize.transaction(async transaction => {
      const where = {playlistId:playlist.id}
      await SavedPlaylist.destroy({where,transaction})
      await PlaylistSong.destroy({where,transaction})
      await playlist.destroy({transaction})
    })
    await removeMedia(req,'covers',playlist.coverPath)
    res.json({ message: "Playlist deleted." });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

module.exports = router;