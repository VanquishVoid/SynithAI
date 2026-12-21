const { OAuth2Client } = require('google-auth-library')
const { DataTypes } = require('sequelize')
const bcrypt = require('bcryptjs')
const { randomBytes } = require('node:crypto')
const { sequelize, User } = require('../models')

const GoogleListener = sequelize.define('GoogleListener', {
  subject: { type: DataTypes.STRING, primaryKey: true },
  userId: { type: DataTypes.INTEGER, field: 'user_id', unique: true, allowNull: false }
}, { tableName: 'google_listeners', timestamps: false })

const client = new OAuth2Client()
function clientId() {
  const id = process.env.GOOGLE_CLIENT_ID?.trim()
  return /^[\w-]+\.apps\.googleusercontent\.com$/.test(id) ? id : null
}

async function authenticate(req, res, signIn) {
  const audience = clientId()
  if (!audience) return res.status(503).json({ message: 'Google sign-in is unavailable.' })
  const { credential, password } = req.body || {}
  if (!req.is('application/json') || typeof credential !== 'string' || !credential || credential.length > 8192) {
    return res.status(400).json({ message: 'Choose a Google account to continue.' })
  }

  let claims
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience })
    claims = ticket.getPayload()
  } catch {
    return res.status(401).json({ message: 'Google could not verify this sign-in. Please try again.' })
  }
  if (!claims?.sub || !claims.email || claims.email_verified !== true) {
    return res.status(403).json({ message: 'Choose a Google account with a verified email.' })
  }
  const email = claims.email.trim().toLowerCase()
  const denied = () => res.status(403).json({ message: 'Use your usual Synith sign-in for this account.' })
  try {
    // Google subject, not the mutable email address, identifies a returning user.
    const link = await GoogleListener.findByPk(claims.sub)
    if (link) {
      const listener = await User.findOne({ where: { id: link.userId, role: 'user', catalogOnly: false } })
      if (!listener || listener.email.toLowerCase() !== email) return denied()
      return signIn(res, listener)
    }

    const existing = await User.findOne({ where: sequelize.where(sequelize.fn('lower', sequelize.col('email')), email) })
    if (existing) {
      if (existing.role !== 'user' || existing.catalogOnly) return denied()
      if (typeof password !== 'string' || !password) {
        return res.status(409).json({ code: 'LINK_REQUIRED', message: 'Confirm your Synith password to link this listener account.' })
      }
      if (!await bcrypt.compare(password, existing.password)) {
        return res.status(401).json({ message: 'Incorrect Synith password. Try again.' })
      }
    } else if (!email.endsWith('@gmail.com') && !claims.hd) {
      // Google may no longer control a third-party mailbox. Require password proof first.
      return res.status(403).json({ message: 'Create a listener account with email first, then connect Google.' })
    }
    if (email.length > 100) return denied()
    const hash = existing ? null : await bcrypt.hash(randomBytes(32).toString('hex'), 10)
    const user = await sequelize.transaction(async transaction => {
      const listener = existing
        ? await User.findOne({ where: { id: existing.id, role: 'user', catalogOnly: false,
            password: existing.password, email: existing.email }, transaction, lock: true })
        : await User.create({ username: (claims.name?.trim() || email.split('@')[0]).slice(0,50),
            email, role: 'user', password: hash, isVerified: true }, { transaction })
      if (!listener) return null
      await GoogleListener.create({ subject: claims.sub, userId: listener.id }, { transaction })
      return listener
    })
    return user ? signIn(res, user) : denied()
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') return denied()
    console.error('Google listener sign-in failed', error.name)
    return res.status(500).json({ message: 'Google sign-in is unavailable. Please use email or try again later.' })
  }
}
module.exports = { authenticate, clientId }
