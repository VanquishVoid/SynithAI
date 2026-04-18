require("dotenv").config();
const express = require("express");
const cors    = require("cors");
const path    = require("path");
const { sequelize } = require("./models");

// ── Routes ──────────────────────────────────────────────────
const authRoutes   = require("./Routes/auth");
const adminRoutes  = require("./Routes/admin");
const artistRoutes = require("./Routes/artist");
const songRoutes   = require("./Routes/songs");

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ───────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// Serve uploaded MP3s and cover images as static files
// e.g. GET /uploads/songs/filename.mp3
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ── API Routes ───────────────────────────────────────────────
app.use("/api/auth",   authRoutes);
app.use("/api/admin",  adminRoutes);
app.use("/api/artist", artistRoutes);
app.use("/api/songs",  songRoutes);

// Health check
app.get("/api/health", (_, res) => res.json({ status: "ok", time: new Date().toISOString() }));

// ── Connect to Supabase & start server ───────────────────────
sequelize
  .authenticate()
  .then(() => {
    console.log("✅  Supabase (PostgreSQL) connected successfully.");
    // alter: true  →  adds missing columns without dropping existing data.
    // safe to run repeatedly during development.
    return sequelize.sync({ alter: true });
  })
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀  Server running on http://localhost:${PORT}`);
      console.log(`    Auth:   POST /api/auth/register  |  POST /api/auth/login`);
      console.log(`    Admin:  GET  /api/admin/stats     |  GET /api/admin/applications`);
      console.log(`    Artist: POST /api/artist/apply    |  POST /api/artist/upload`);
      console.log(`    Songs:  GET  /api/songs/approved  |  GET  /api/songs/stream/:file`);
    });
  })
  .catch((err) => {
    console.error("❌  Database connection failed:");
    console.error("    Name:   ", err.name);
    console.error("    Message:", err.message);
    console.error("");
    console.error("    Check your DATABASE_URL in .env and make sure Supabase is reachable.");
  });