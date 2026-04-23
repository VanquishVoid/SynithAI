require("dotenv").config();
const express = require("express");
const cors    = require("cors");
const path    = require("path");
const { sequelize } = require("./models");

const authRoutes   = require("./Routes/auth");
const adminRoutes  = require("./Routes/admin");
const artistRoutes = require("./Routes/artist");
const songRoutes   = require("./Routes/songs");

const app  = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Serve uploaded files (MP3s + cover art)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API Routes
app.use("/api/auth",   authRoutes);
app.use("/api/admin",  adminRoutes);
app.use("/api/artist", artistRoutes);
app.use("/api/songs",  songRoutes);

app.get("/api/health", (_, res) => res.json({ status: "ok" }));

sequelize
  .authenticate()
  .then(() => {
    console.log("✅  Supabase (PostgreSQL) connected.");

    // ── IMPORTANT: use { force: false } instead of { alter: true }
    // alter:true tries to modify existing columns on every restart,
    // which crashes on PostgreSQL ENUM/constraint changes.
    // Since you already ran supabase_setup.sql, the tables exist —
    // sync with force:false just verifies they're there without touching them.
    return sequelize.sync({ force: false });
  })
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀  Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌  Database connection failed:", err.message);
  });