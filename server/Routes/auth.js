const express = require("express");
const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");
const { User } = require("../models");
const router  = express.Router();

//Routes/auth.js

// ─── REGISTER ────────────────────────────────────────────────
router.post("/register", async (req, res) => {
  const { username, email, password, role } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ message: "All fields are required." });
  }

  // Only these two roles are allowed from the registration form.
  // Admin accounts must be created manually in Supabase.
  const allowedRoles = ["user", "artist"];
  const assignedRole = allowedRoles.includes(role) ? role : "user";

  try {
    // Check duplicate email
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const hashed = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      username,
      email,
      password:     hashed,
      role:         assignedRole,
      // artistStatus is only set when registering as an artist
      artistStatus: assignedRole === "artist" ? "pending" : null,
    });

    const token = jwt.sign(
      { id: newUser.id, role: newUser.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(201).json({
      message: "Account created successfully.",
      token,
      user: {
        id:           newUser.id,
        username:     newUser.username,
        email:        newUser.email,
        role:         newUser.role,
        artistStatus: newUser.artistStatus,
        createdAt:    newUser.createdAt,
      },
    });
  } catch (err) {
    // Log full error to backend terminal for debugging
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
    const user = await User.findOne({ where: { email } });

    if (!user) {
      return res.status(401).json({ message: "No account found with this email." });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ message: "Incorrect password." });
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
        role:         user.role,         // drives dashboard redirect
        artistStatus: user.artistStatus,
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

module.exports = router;