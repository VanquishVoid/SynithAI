const express  = require('express')
const bcrypt   = require('bcryptjs')
const jwt      = require('jsonwebtoken')
const { User } = require('../models')
const router   = express.Router()

// ─── REGISTER ────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { username, email, password, role } = req.body

  if (!username || !email || !password) {
    return res.status(400).json({ message: 'All fields are required.' })
  }

  // Only allow safe roles from registration form
  const allowedRoles = ['user', 'artist']
  const assignedRole = allowedRoles.includes(role) ? role : 'user'

  try {
    const existing = await User.findOne({ where: { email } })
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' })
    }

    const hashed = await bcrypt.hash(password, 10)

    const user = await User.create({
      username,
      email,
      password:     hashed,
      role:         assignedRole,
      // Artists start as pending until admin approves
      artistStatus: assignedRole === 'artist' ? 'pending' : null,
    })

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    )

    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: {
        id:           user.id,
        username:     user.username,
        email:        user.email,
        role:         user.role,          // ← "user" | "artist" | "admin"
        artistStatus: user.artistStatus,  // ← "pending" | "approved" | "rejected" | null
        createdAt:    user.createdAt,
      }
    })
  } catch (err) {
    console.error('Register error:', err)
    return res.status(500).json({ message: 'Server error. Please try again.' })
  }
})

// ─── LOGIN ────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' })
  }

  try {
    const user = await User.findOne({ where: { email } })

    if (!user) {
      return res.status(401).json({ message: 'No account found with this email.' })
    }

    const match = await bcrypt.compare(password, user.password)
    if (!match) {
      return res.status(401).json({ message: 'Incorrect password.' })
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    )

    // ─── IMPORTANT: return the full user object ───────────────
    // The frontend reads user.role to decide which dashboard to go to.
    return res.status(200).json({
      message: 'Login successful.',
      token,
      user: {
        id:           user.id,
        username:     user.username,
        email:        user.email,
        role:         user.role,          // ← this is what drives the redirect
        artistStatus: user.artistStatus,
        createdAt:    user.createdAt,
      }
    })
  } catch (err) {
    console.error('Login error:', err)
    return res.status(500).json({ message: 'Server error. Please try again.' })
  }
})

module.exports = router