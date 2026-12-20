const {commitUploads, uploader} = require('../media')
const express = require("express");
const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");

const crypto  = require("crypto");
const { User, Follower, Notification } = require("../models");
const { sendPasswordResetEmail, sendVerificationEmail } = require("../services/mailer");

const verifyToken = require("../middleware/auth");

const router = express.Router();

// ─── Multer for avatar uploads ────────────────────────────────
const avatarUpload = uploader('avatars', false)

router.post(['/resend-verification','/forgot-password'], (req,res,next) => {
  if (require('../environment').services.mail) return next()
  res.status(503).json({message:'Email delivery is not configured.'})
})

// ─── REGISTER ────────────────────────────────────────────────
router.post("/register", async (req, res) => {
  const { username, email, password, role } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ message: "All fields are required." });
  }

  if (typeof password !== 'string' || password.length < 6) return res.status(400).json({message:'Use at least six characters.'})
  const allowedRoles = ["user", "artist"];
  const assignedRole = allowedRoles.includes(role) ? role : "user";

  try {
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const hashed = await bcrypt.hash(password, 10);

    const verificationToken = require("../environment").services.mail ? crypto.randomBytes(32).toString("hex") : null;

    const newUser = await User.create({
      username,
      email,
      password:     hashed,
      role:         assignedRole,
      artistStatus: assignedRole === "artist" ? "pending" : null,
      isVerified:   false,
      verificationToken
    });

    // The account is ready even if SMTP is slow or unavailable.
    if (verificationToken) {
      const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
      const link = clientUrl + "/verify-email/" + verificationToken;
      void sendVerificationEmail(newUser.email, link);
    }
    return res.status(201).json({ message: "Account created. You can sign in now." });
  } catch (err) {
    console.error("─── REGISTER ERROR ───");
    console.error("Name:   ", err.name);
    console.error("Message:", err.message);
    if (err.errors) err.errors.forEach(e => console.error("  Validation:", e.message));
    console.error("──────────────────────");
    return res.status(500).json({ message: "Server error. Please try again.", detail: err.message });
  }
});

// ─── LOGIN ────────────────────────────────────────────────────
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required." });
  }

  try {
    const user = await User.findOne({ where: { email, catalogOnly: false } });

    if (!user) {
      return res.status(401).json({ message: "No account found with this email." });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ message: "Incorrect password." });
    }

    if (user.role === "admin" && !user.isVerified) {
      return res.status(403).json({ 
        message: "Please verify your email address before logging in.",
        requiresVerification: true,
        email: user.email 
      });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(200).json({
      message: "Login successful.",
      token,
      user: {
        id:           user.id,
        username:     user.username,
        email:        user.email,
        role:         user.role,
        isVerified:   user.isVerified,
        artistStatus: user.artistStatus,
        avatarPath:   user.avatarPath   || null,
        bio:          user.bio          || null,
        createdAt:    user.createdAt,
      },
    });
  } catch (err) {
    console.error("─── LOGIN ERROR ───");
    console.error("Name:   ", err.name);
    console.error("Message:", err.message);
    console.error("───────────────────");
    return res.status(500).json({ message: "Server error. Please try again.", detail: err.message });
  }
});

// ─── GET CURRENT USER (SELF) ──────────────────────────────
router.get("/me", verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ["id", "username", "email", "role", "artistStatus", "avatarPath", "bio", "createdAt", "subscriptionStatus"]
    });
    if (!user) return res.status(404).json({ message: "User not found." });
    res.json(user);
  } catch (err) {
    console.error("GET /me error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── GET ARTIST PROFILE ───────────────────────────────────────
// GET /api/auth/artist/:username
router.get("/artist/:username", verifyToken, async (req, res) => {
  try {
    const { Op } = require("sequelize");
    const artist = await User.findOne({
      where: { 
        username: { [Op.iLike]: req.params.username }
      },
      attributes: ["id", "username", "avatarPath", "bio", "createdAt", "role", "artistStatus"],
    });

    if (!artist) {
      return res.status(404).json({ message: "Artist not found." });
    }

    const { Song } = require("../models");
    // Get all approved songs by this artist
    const songs = await Song.findAll({
      where: { artistId: artist.id, status: "approved" },
      include: [{ model: User, as: "artist", attributes: ["username"] }],
      order: [["createdAt", "DESC"]],
    });

    // Get all published albums by this artist
    const { Album, AlbumSong } = require("../models");
    const albums = await Album.findAll({
      where: { artistId: artist.id, status: "published" },
      include: [
        { model: User, as: "artist", attributes: ["username"] },
        {
          model: AlbumSong,
          as: "tracks", required: false,
          include: [{ model: Song, as: "song", required: true, where: { status: "approved" } }],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    // Get all public playlists by this user
    const { Playlist, PlaylistSong } = require("../models");
    const playlists = await Playlist.findAll({
      where: { userId: artist.id, visibility: "public" },
      include: [
        { model: User, as: "owner", attributes: ["username", "avatarPath"] },
        {
          model: PlaylistSong,
          as: "tracks", required: false,
          include: [{ model: Song, as: "song", required: true, where: { status: "approved" } }],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    // Get follower count
    const followerCount = await Follower.count({ where: { artistId: artist.id } });

    res.json({
      artist,
      songs,
      albums,
      playlists,
      followerCount,
    });
  } catch (err) {
    console.error("GET /artist/:username error:", err.message);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── UPDATE PROFILE ───────────────────────────────────────────
// PUT /api/auth/profile
// Accepts: multipart/form-data with optional `avatar` file
// Fields:  username (string), bio (string)
router.put(
  "/profile",
  verifyToken,
  avatarUpload.single("avatar"),
  async (req, res) => {
    try {
      const user = await User.findByPk(req.user.id);
      if (!user) return res.status(404).json({ message: "User not found." });

      const { username, bio } = req.body;

      // Validate username if provided
      if (username !== undefined) {
        const trimmed = username.trim();
        if (!trimmed) return res.status(400).json({ message: "Username cannot be empty." });
        if (trimmed.length > 50) return res.status(400).json({ message: "Username too long (max 50 chars)." });

        // Check uniqueness (skip if unchanged)
        if (trimmed !== user.username) {
          const conflict = await User.findOne({ where: { username: trimmed } });
          if (conflict) return res.status(409).json({ message: "That username is already taken." });
        }
        user.username = trimmed;
      }

      // Bio — allow empty string to clear it
      if (bio !== undefined) {
        user.bio = bio.trim().slice(0, 500);
      }

      // Avatar — if a new file was uploaded, delete the old one
      const previousImage = user.avatarPath
      const saved = await commitUploads(req,res,()=>{
        if (req.file) user.avatarPath = req.file.filename;
        return user.save();
      },previousImage)
      if (!saved) return

      return res.json({
        message: "Profile updated.",
        user: {
          id:                 user.id,
          username:           user.username,
          email:              user.email,
          role:               user.role,
          artistStatus:       user.artistStatus,
          avatarPath:         user.avatarPath         || null,
          bio:                user.bio                || null,
          createdAt:          user.createdAt,
          subscriptionStatus: user.subscriptionStatus || null,
        },
      });
    } catch (err) {
      console.error("─── PROFILE UPDATE ERROR ───");
      console.error("Name:   ", err.name);
      console.error("Message:", err.message);
      console.error("────────────────────────────");
      return res.status(500).json({ message: "Server error.", detail: err.message });
    }
  }
);

// ─── CHANGE PASSWORD ──────────────────────────────────────────
// PUT /api/auth/change-password
// Body: { currentPassword, newPassword }
router.put("/change-password", verifyToken, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};

  // ── Input validation
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: "Current password and new password are required." });
  }

  if (typeof newPassword !== "string" || newPassword.trim().length < 6) {
    return res.status(400).json({ message: "New password must be at least 6 characters." });
  }

  if (currentPassword === newPassword) {
    return res.status(400).json({ message: "New password must be different from your current password." });
  }

  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    // ── Verify current password
    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) {
      return res.status(401).json({ message: "Current password is incorrect." });
    }

    // ── Hash and save new password
    user.password = await bcrypt.hash(newPassword.trim(), 12);
    await user.save();

    return res.json({ message: "Password updated successfully." });
  } catch (err) {
    console.error("─── CHANGE PASSWORD ERROR ───");
    console.error("Name:   ", err.name);
    console.error("Message:", err.message);
    console.error("─────────────────────────────");
    return res.status(500).json({ message: "Server error. Please try again.", detail: err.message });
  }
});

// ─── NOTIFICATIONS ─────────────────────────────────────────────
// Wake connected dashboards immediately. A timeout also refreshes other API workers.
const changes = new (require('events').EventEmitter)()
function notify(rows, options) {
  const send = () => {
    for (const id of new Set(rows.map(row => String(row.userId)))) changes.emit(id)
  }
  if (options.transaction) options.transaction.afterCommit(send)
  else send()
}
Notification.afterCreate((row,options) => notify([row],options))
Notification.afterBulkCreate(notify)
router.get('/notifications/wait', verifyToken, (req,res) => {
  const id = String(req.user.id)
  const finish = () => res.sendStatus(204)
  const timer = setTimeout(finish,25000)
  changes.once(id,finish)
  res.once('close',() => {
    clearTimeout(timer)
    changes.off(id,finish)
  })
})

router.get("/notifications", verifyToken, async (req, res) => {
  try {
    const notifications = await Notification.findAll({
      where: { userId: req.user.id },
      order: [["createdAt", "DESC"]],
      limit: 20,
    });
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

router.put("/notifications/:id/read", verifyToken, async (req, res) => {
  try {
    const notif = await Notification.findOne({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!notif) return res.status(404).json({ message: "Notification not found." });
    notif.isRead = true;
    await notif.save();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

router.put("/notifications/read-all", verifyToken, async (req, res) => {
  try {
    await Notification.update(
      { isRead: true },
      { where: { userId: req.user.id, isRead: false } }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

router.delete("/notifications/:id", verifyToken, async (req, res) => {
  try {
    const notif = await Notification.findOne({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!notif) return res.status(404).json({ message: "Notification not found." });
    await notif.destroy();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

router.delete("/notifications", verifyToken, async (req, res) => {
  try {
    await Notification.destroy({ where: { userId: req.user.id } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Server error." });
  }
});

// ─── FORGOT PASSWORD ──────────────────────────────────────────
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: "Email is required." });

  try {
    const user = await User.findOne({ where: { email, catalogOnly: false } });
    if (!user) {
      // Don't leak whether the email exists, just return success
      return res.json({ message: "If the account exists, check your inbox. If no link arrives, retry later." });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
    
    // Set expiry to 1 hour from now
    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);

    await user.update({ resetToken: hashedToken, resetTokenExpiry });

    // Send email with unhashed token
    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
    const resetLink = `${clientUrl}/reset-password/${resetToken}`;
    
    await sendPasswordResetEmail(user.email, resetLink);

    res.json({ message: "If the account exists, check your inbox. If no link arrives, retry later." });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── RESET PASSWORD ───────────────────────────────────────────
router.post("/reset-password", async (req, res) => {
  const { token, newPassword } = req.body;
  
  if (!token || typeof newPassword !== 'string' || newPassword.length < 6) {
    return res.status(400).json({ message: "Token and new password are required." });
  }

  try {
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    
    const { Op } = require("sequelize");
    const user = await User.findOne({
      where: {
        resetToken: hashedToken,
        resetTokenExpiry: { [Op.gt]: new Date() }
      }
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset token." });
    }

    const newHashedPassword = await bcrypt.hash(newPassword, 10);
    
    const [updated] = await User.update({
      password: newHashedPassword,
      resetToken: null,
      resetTokenExpiry: null
    }, {where:{id:user.id,resetToken:hashedToken,resetTokenExpiry:{[Op.gt]:new Date()}}});
    if (!updated) return res.status(400).json({message:'Invalid or expired reset token.'})

    res.json({ message: "Password has been successfully reset." });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── VERIFY EMAIL ───────────────────────────────────────────────
router.post("/verify-email", async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ message: "Token is required." });

  try {
    const user = await User.findOne({ where: { verificationToken: token, catalogOnly: false } });
    if (!user) {
      return res.status(400).json({ message: "Invalid or expired verification token." });
    }

    await user.update({
      isVerified: true,
      verificationToken: null
    });

    res.json({ message: "Email verified successfully." });
  } catch (err) {
    console.error("Verify email error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

// ─── RESEND VERIFICATION EMAIL ──────────────────────────────────
router.post("/resend-verification", async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: "Email is required." });

  try {
    const user = await User.findOne({ where: { email, catalogOnly: false } });
    
    if (!user) {
      return res.json({ message: "If that email exists, a verification link has been sent." });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: "This account is already verified." });
    }

    const verificationToken = crypto.randomBytes(32).toString("hex");
    await user.update({ verificationToken });

    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
    const verifyLink = `${clientUrl}/verify-email/${verificationToken}`;
    if (!await sendVerificationEmail(user.email, verifyLink)) return res.status(503).json({message:"Verification mail unavailable. Retry via Login → Resend verification."});

    res.json({ message: "A new verification link has been sent to your email." });
  } catch (err) {
    console.error("Resend verification error:", err);
    res.status(500).json({ message: "Server error." });
  }
});

module.exports = router;