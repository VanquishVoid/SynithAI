// ─────────────────────────────────────────────────────────────
// Routes/admin.js
// All admin-only API endpoints.
// Protected by verifyToken + adminOnly middleware.
// ─────────────────────────────────────────────────────────────

const express     = require("express");
const multer      = require("multer");
const path        = require("path");
const fs          = require("fs");
const verifyToken = require("../middleware/auth");      // JWT check  → ../middleware/auth.js
const adminOnly   = require("../middleware/adminOnly"); // Role check → ../middleware/adminOnly.js
const { User, Song, ArtistApplication, AlbumSong, PlaylistSong, Follower, Notification } = require("../models");

const router = express.Router();

// ─── Multer storage config ────────────────────────────────────
const coversDir = path.join(__dirname, "..", "uploads", "covers");
if (!fs.existsSync(coversDir)) fs.mkdirSync(coversDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, coversDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, unique + path.extname(file.originalname).toLowerCase());
  },
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    file.mimetype.startsWith("image/") ? cb(null, true) : cb(new Error("Images only."), false);
  },
});

// Apply both guards to every route in this file
router.use(verifyToken);
router.use(adminOnly);

// ─── PLATFORM STATS ──────────────────────────────────────────
router.get("/stats", async (req, res) => {
  try {
    const { Op, fn, col } = require("sequelize");
    
    const totalUsers   = await User.count();
    const totalArtists = await User.count({ where: { role: "artist", artistStatus: "approved" } });
    const totalSongs   = await Song.count({ where: { status: "approved" } });
    const pendingApps  = await ArtistApplication.count({ where: { status: "pending" } });
    const pendingSongs = await Song.count({ where: { status: "pending" } });
    const deleteRequests = await Song.count({ where: { status: "delete_requested" } });

    // Subscription Stats
    const totalSubscribers = await User.count({ where: { subscriptionStatus: { [Op.ne]: "free" } } });
    const activePremium    = await User.count({ where: { subscriptionStatus: "premium" } });
    const estimatedRevenue = activePremium * 9.99;

    // Growth Data (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);

    const growthRaw = await User.findAll({
      attributes: [
        [fn("DATE_TRUNC", "month", col("created_at")), "month"],
        [fn("COUNT", col("id")), "count"]
      ],
      where: { createdAt: { [Op.gte]: sixMonthsAgo } },
      group: [fn("DATE_TRUNC", "month", col("created_at"))],
      order: [[fn("DATE_TRUNC", "month", col("created_at")), "ASC"]],
      raw: true
    });

    // Format growth data for charts
    const userGrowth = growthRaw.map(g => ({
      month: new Date(g.month).toLocaleString("default", { month: "short" }),
      count: parseInt(g.count)
    }));

    res.json({ 
      users: totalUsers, 
      artists: totalArtists, 
      songs: totalSongs, 
      pendingApps, 
      pendingSongs, 
      deleteRequests,
      totalSubscribers,
      activePremium,
      revenue: estimatedRevenue,
      userGrowth
    });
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
    const { Op } = require("sequelize");
    const songs = await Song.findAll({
      where: { status: { [Op.or]: ["pending", "delete_requested"] } },
      include: [{ model: User, as: "artist", attributes: ["username", "avatarPath"] }],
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
    const song = await Song.findByPk(req.params.id, {
      include: [{ model: User, as: "artist", attributes: ["id", "username"] }]
    });
    if (!song) return res.status(404).json({ message: "Song not found." });
    
    const wasPending = song.status === "pending";
    await song.update({ status: "approved", adminNote: req.body.note || null });

    // Notify the artist
    await Notification.create({
      userId: song.artistId,
      type: "song_approved",
      title: "Song Approved!",
      message: `Your song "${song.title}" has been approved by the admin.${req.body.note ? ` Note: "${req.body.note}"` : ""}`,
      link: "/artist/dashboard?view=songs"
    });

    // Notify followers if it was just published
    if (wasPending) {
      const followers = await Follower.findAll({
        where: { artistId: song.artistId, notifications: true }
      });

      if (followers.length > 0) {
        const notifs = followers.map(f => ({
          userId: f.userId,
          type: "new_song",
          title: "New Song Released!",
          message: `${song.artist?.username || "An artist you follow"} just released a new song: "${song.title}"`,
          link: `/artist/${song.artist?.username}` // Logic for linking can be refined
        }));
        await Notification.bulkCreate(notifs);
      }
    }

    res.json({ message: "Song published." });
  } catch (err) {
    console.error("Admin approve song error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── REJECT SONG REVIEW ──────────────────────────────────────
router.post("/song/:id/reject", async (req, res) => {
  try {
    const song = await Song.findByPk(req.params.id);
    if (!song) return res.status(404).json({ message: "Song not found." });

    await song.update({ status: "rejected", adminNote: req.body.note || "Song review rejected." });

    // Notify the artist
    await Notification.create({
      userId: song.artistId,
      type: "song_rejected",
      title: "Song Rejected",
      message: `Your song "${song.title}" was not approved.${req.body.note ? ` Reason: "${req.body.note}"` : ""}`,
      link: "/artist/dashboard?view=songs"
    });

    res.json({ message: "Song rejected." });
  } catch (err) {
    console.error("Admin reject song error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── LIST DELETE REQUESTS ────────────────────────────────────
router.get("/delete-requests", async (req, res) => {
  try {
    const songs = await Song.findAll({
      where: { status: "delete_requested" },
      include: [{ model: User, as: "artist", attributes: ["username", "avatarPath"] }],
      order: [["updatedAt", "ASC"]],
    });
    res.json(songs);
  } catch (err) {
    console.error("Admin /delete-requests error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── REJECT DELETE REQUEST (Keep the song) ────────────────────
router.post("/song/:id/reject-delete", async (req, res) => {
  try {
    const song = await Song.findByPk(req.params.id);
    if (!song) return res.status(404).json({ message: "Song not found." });
    
    // Set back to approved or pending depending on preference, usually approved
    await song.update({ status: "approved", adminNote: req.body.note || "Deletion request rejected." });

    // Notify the artist
    await Notification.create({
      userId: song.artistId,
      type: "delete_rejected",
      title: "Delete Request Rejected",
      message: `Your request to delete "${song.title}" was rejected by the admin. The song remains active.${req.body.note ? ` Note: "${req.body.note}"` : ""}`,
      link: "/artist/dashboard?view=songs"
    });

    res.json({ message: "Deletion request rejected. Song is now active." });
  } catch (err) {
    console.error("Admin reject delete error:", err.message);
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

// ─── EDIT SONG ──────────────────────────────────────────────
router.put("/song/:id", upload.single("cover"), async (req, res) => {
  try {
    const song = await Song.findByPk(req.params.id);
    if (!song) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ message: "Song not found." });
    }

    const { title, genre, description } = req.body;
    if (title !== undefined) song.title = title.trim();
    if (genre !== undefined) song.genre = genre || null;
    if (description !== undefined) song.description = description || null;

    if (req.file) {
      if (song.coverPath) {
        const oldPath = path.join(__dirname, "..", "uploads", "covers", song.coverPath);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      song.coverPath = req.file.filename;
    }

    await song.save();
    res.json({ message: "Song updated successfully.", song });
  } catch (err) {
    if (req.file) fs.unlinkSync(req.file.path);
    console.error("Admin edit song error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── DELETE SONG ──────────────────────────────────────────────
router.delete("/song/:id", async (req, res) => {
  try {
    const song = await Song.findByPk(req.params.id);
    if (!song) return res.status(404).json({ message: "Song not found." });

    await AlbumSong.destroy({ where: { songId: song.id } });
    await PlaylistSong.destroy({ where: { songId: song.id } });

    if (song.filePath) {
      const audioPath = path.join(__dirname, "..", "uploads", "songs", song.filePath);
      if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
    }
    if (song.coverPath) {
      const coverPath = path.join(__dirname, "..", "uploads", "covers", song.coverPath);
      if (fs.existsSync(coverPath)) fs.unlinkSync(coverPath);
    }

    const artistId = song.artistId;
    const songTitle = song.title;

    await song.destroy();

    // Notify the artist
    await Notification.create({
      userId: artistId,
      type: "song_deleted",
      title: "Song Deleted",
      message: `Your song "${songTitle}" has been deleted by the admin.`,
      link: "/artist/dashboard?view=songs"
    });

    res.json({ message: "Song deleted." });
  } catch (err) {
    console.error("Admin delete song error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

module.exports = router;