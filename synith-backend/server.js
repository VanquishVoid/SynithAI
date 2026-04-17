const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { sequelize } = require("./models/index");
const authRoutes = require("./Routes/auth");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ──
app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());

// ── Routes ──
app.use("/api/auth", authRoutes);

// ── Health check ──
app.get("/", (req, res) => res.json({ message: "Synith AI API running ✅" }));

// ── Connect DB then start server ──
sequelize
  .authenticate()
  .then(() => {
    console.log("✅ MySQL connected via Sequelize");
    return sequelize.sync({ alter: true }); // auto-creates/updates tables
  })
  .then(() => {
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("❌ DB connection failed:", err.message);
    process.exit(1);
  });