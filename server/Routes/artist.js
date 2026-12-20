const {commitUploads, removeMedia, uploader} = require('../media')
// ─────────────────────────────────────────────────────────────
// Routes/artist.js
// Artist application + MP3 upload endpoints.
// Protected by verifyToken middleware.
// ─────────────────────────────────────────────────────────────

const express     = require("express");

const verifyToken = require("../middleware/auth"); // → ../middleware/auth.js
const { Song, ArtistApplication, User, AlbumSong, PlaylistSong, Follower } = require("../models");


const router = express.Router();

// Apply JWT check to all routes in this file
router.use(verifyToken);
router.get('/insights', async (req,res,next) => {
  try { res.json(await require('../history').insights(req.user.id)) }
  catch (error) { next(error) }
})

// ─── Multer storage config ────────────────────────────────────
const upload = uploader('covers', true)

// ─── APPLY TO BECOME ARTIST ───────────────────────────────────
router.post("/apply", async (req, res) => {
  const { realName, artistName, bio, genre, country, facebookUrl, youtubeUrl, soundcloudUrl, reason } = req.body;

  if (!realName || !artistName || !bio || !genre || !reason) {
    return res.status(400).json({ message: "Please fill in all required fields." });
  }

  try {
    // Block if there's already a pending application
    const existing = await ArtistApplication.findOne({
      where: { userId: req.user.id, status: "pending" },
    });
    if (existing) {
      return res.status(409).json({ message: "You already have a pending application." });
    }

    await ArtistApplication.create({
      userId:        req.user.id,
      realName,
      artistName,
      bio,
      genre,
      country:       country       || null,
      facebookUrl:   facebookUrl   || null,
      youtubeUrl:    youtubeUrl    || null,
      soundcloudUrl: soundcloudUrl || null,
      reason,
      status: "pending",
    });

    // Immediately flip the user to artist-pending so the frontend updates
    await User.update(
      { role: "artist", artistStatus: "pending" },
      { where: { id: req.user.id } }
    );

    const updatedUser = await User.findByPk(req.user.id, {
      attributes: ["id", "username", "email", "role", "artistStatus", "createdAt"],
    });

    res.status(201).json({
      message: "Application submitted! An admin will review it shortly.",
      user: updatedUser,
    });
  } catch (err) {
    console.error("Artist /apply error:", err.message);
    res.status(500).json({ message: "Server error.", detail: err.message });
  }
});

// ─── GET MY APPLICATION STATUS ────────────────────────────────
router.get("/apply/status", async (req, res) => {
  try {
    const app = await ArtistApplication.findOne({
      where: { userId: req.user.id },
      order: [["createdAt", "DESC"]],
    });
    res.json(app || null);
  } catch (err) {
    console.error("Artist /apply/status error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── UPLOAD SONG (approved artists only) ─────────────────────
router.post(
  "/upload",
  upload.fields([
    { name: "audio", maxCount: 1 },
    { name: "cover", maxCount: 1 },
  ]),
  async (req, res) => {
    const user = await User.findByPk(req.user.id).catch(() => null);
    if (!user || user.role !== "artist" || user.artistStatus !== "approved") {
      // Clean up any files that multer already saved
      return res.status(403).json({ message: "Only approved artists can upload songs." });
    }

    if (!req.files?.audio) {
      return res.status(400).json({ message: "An MP3 audio file is required." });
    }

    const { title, genre, description } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ message: "Song title is required." });
    }

    try {
      const song = await commitUploads(req,res,()=>Song.create({
        artistId:    req.user.id,
        title:       title.trim(),
        lyrics:      req.body.lyrics?.trim() || null,
        genre:       genre       || null,
        description: description || null,
        filePath:    req.files.audio[0].filename,
        coverPath:   req.files?.cover ? req.files.cover[0].filename : null,
        status:      "pending",
      }))
      if (!song) return

      res.status(201).json({
        message: "Song uploaded! It will go live after admin review.",
        song,
      });
    } catch (err) {
      console.error("Artist /upload error:", err.message);
      res.status(500).json({ message: "Server error.", detail: err.message });
    }
  }
);

// ─── GET MY SONGS ─────────────────────────────────────────────
router.get("/my-songs", async (req, res) => {
  try {
    const songs = await Song.findAll({
      where: { artistId: req.user.id },
      order: [["createdAt", "DESC"]],
    });
    res.json(songs);
  } catch (err) {
    console.error("Artist /my-songs error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── EDIT SONG ──────────────────────────────────────────────
router.put("/song/:id", upload.single("cover"), async (req, res) => {
  try {
    const song = await Song.findOne({ where: { id: req.params.id, artistId: req.user.id } });
    if (!song) {
      return res.status(404).json({ message: "Song not found or unauthorized." });
    }

    const { title, genre, description } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ message: "Song title is required." });
    }

    song.title = title.trim();
    song.genre = genre || null;
    song.description = description || null;

    const previousImage = song.coverPath
    const saved = await commitUploads(req,res,()=>{
      if (req.file) song.coverPath = req.file.filename;
      song.status = "pending"; // Revert to pending for re-approval
      return song.save();
    },previousImage)
    if (!saved) return
    res.json({ message: "Song updated. It will go back to pending for admin review.", song });
  } catch (err) {
    console.error("Artist /song/:id edit error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── DELETE SONG ──────────────────────────────────────────────
router.delete("/song/:id", async (req, res) => {
  try {
    const song = await Song.findOne({ where: { id: req.params.id, artistId: req.user.id } });
    if (!song) return res.status(404).json({ message: "Song not found or unauthorized." });

    const [changed] = await Song.update({status:'delete_requested'}, {
      where:{id:song.id,artistId:req.user.id,status:'approved'}
    })
    if (!changed) return res.status(409).json({message:'Only published songs can enter deletion review.'})

    res.json({ message: "Deletion requested. An admin will review and process the removal shortly." });
  } catch (err) {
    console.error("Artist /song/:id delete request error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── FOLLOW ARTIST ────────────────────────────────────────────
router.post("/:id/follow", async (req, res) => {
  try {
    const artistId = req.params.id;
    const userId = req.user.id;

    if (userId.toString() === artistId.toString()) {
      return res.status(400).json({ message: "You cannot follow yourself." });
    }

    const artist = await User.findOne({ where: { id: artistId, role: "artist", artistStatus: "approved" } });
    if (!artist) {
      return res.status(404).json({ message: "Artist not found or not verified." });
    }

    const [follower, created] = await Follower.findOrCreate({
      where: { userId, artistId },
      defaults: { notifications: true }
    });

    if (!created) {
      return res.status(409).json({ message: "Already following this artist." });
    }

    res.json({ message: `You are now following ${artist.username}.` });
  } catch (err) {
    console.error("Artist follow error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── UNFOLLOW ARTIST ──────────────────────────────────────────
router.delete("/:id/follow", async (req, res) => {
  try {
    const artistId = req.params.id;
    const userId = req.user.id;

    const deleted = await Follower.destroy({
      where: { userId, artistId },
    });

    if (!deleted) {
      return res.status(404).json({ message: "You were not following this artist." });
    }

    res.json({ message: "Unfollowed successfully." });
  } catch (err) {
    console.error("Artist unfollow error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── GET FOLLOW STATUS ────────────────────────────────────────
router.get("/:id/follow-status", async (req, res) => {
  try {
    const artistId = req.params.id;
    const userId = req.user.id;

    const follow = await Follower.findOne({
      where: { userId, artistId },
    });

    res.json({
      isFollowing: !!follow,
      notifications: follow ? follow.notifications : false
    });
  } catch (err) {
    console.error("Artist follow-status error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── TOGGLE NOTIFICATIONS ──────────────────────────────────────
router.put("/:id/notifications", verifyToken, async (req, res) => {
  try {
    const artistId = req.params.id;
    const userId = req.user.id;

    const follow = await Follower.findOne({
      where: { userId, artistId },
    });

    if (!follow) {
      return res.status(404).json({ message: "You are not following this artist." });
    }

    follow.notifications = !follow.notifications;
    await follow.save();

    res.json({
      message: follow.notifications ? "Notifications enabled." : "Notifications disabled.",
      notifications: follow.notifications
    });
  } catch (err) {
    console.error("Artist toggle-notifications error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── GET FOLLOWING LIST ───────────────────────────────────────
router.get("/following/all", async (req, res) => {
  try {
    const userId = req.user.id;
    const following = await Follower.findAll({
      where: { userId },
      include: [
        {
          model: User,
          as: "artist",
          attributes: ["id", "username", "avatarPath", "artistStatus"],
        },
      ],
    });

    res.json(following.map((f) => f.artist));
  } catch (err) {
    console.error("Artist following list error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});


// Get follower count for the current artist
router.get("/my-followers-count", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== 'artist') {
      return res.status(403).json({ message: "Only artists can access this." });
    }
    const count = await Follower.count({ where: { artistId: req.user.id } });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
