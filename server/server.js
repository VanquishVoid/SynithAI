require("dotenv").config();
const express = require("express");
const cors    = require("cors");
const path    = require("path");
const { sequelize } = require("./models");

const authRoutes      = require("./Routes/auth");
const adminRoutes     = require("./Routes/admin");
const artistRoutes    = require("./Routes/artist");
const songRoutes      = require("./Routes/songs");
const stripeRoutes    = require("./Routes/stripe");
const albumRoutes     = require("./Routes/albums");
const playlistRoutes  = require("./Routes/playlist");

const app  = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: "http://localhost:5173", methods: ["GET","POST","PUT","DELETE"], credentials: true }));
app.use("/api/stripe/webhook", express.raw({ type: "application/json" }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/auth",      authRoutes);
app.use("/api/admin",     adminRoutes);
app.use("/api/artist",    artistRoutes);
app.use("/api/songs",     songRoutes);
app.use("/api/stripe",    stripeRoutes);
app.use("/api/albums",    albumRoutes);
app.use("/api/playlist", playlistRoutes);

app.get("/api/health", (_, res) => res.json({ status: "ok" }));

sequelize.authenticate()
  .then(() => { console.log("✅  Supabase connected."); return sequelize.sync({ force: false }); })
  .then(() => app.listen(PORT, () => console.log(`🚀  http://localhost:${PORT}`)))
  .catch(err => console.error("❌  DB error:", err.message));