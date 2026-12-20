// ─────────────────────────────────────────────────────────────
// middleware/auth.js
// This file is the JWT verification MIDDLEWARE.
// It is NOT the same as Routes/auth.js (which handles register/login).
// Import this in any route that needs a logged-in user:
//   const verifyToken = require('../middleware/auth')
// ─────────────────────────────────────────────────────────────

const jwt = require("jsonwebtoken");

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token provided. Please log in." });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.id || decoded.aud) return res.sendStatus(401)
    req.user = decoded; // { id, role }
    next();
  // ... inside verifyToken function
  } catch (err) {
    console.log("JWT Verify Error:", err.message); // <--- Add this line
    return res.status(401).json({ message: "Invalid or expired token. Please log in again." });
  }
}

module.exports = verifyToken;