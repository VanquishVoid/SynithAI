// ─────────────────────────────────────────────────────────────
// middleware/adminOnly.js
// Use AFTER verifyToken. Blocks anyone who is not an admin.
// ─────────────────────────────────────────────────────────────

function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Access denied. Admins only." });
  }
  next();
}

module.exports = adminOnly;