require("dotenv").config();
const express = require("express");
const cors    = require("cors");
const path    = require("path");
const { sequelize } = require("./models");

// Import Routes
const authRoutes     = require("./Routes/auth");
const adminRoutes    = require("./Routes/admin");
const artistRoutes   = require("./Routes/artist");
const songRoutes     = require("./Routes/songs");
const stripeRoutes   = require("./Routes/stripe");
const aiRoutes       = require("./Routes/ai");

// Placeholders for routes you haven't built yet (prevents crashing)
const albumRoutes    = require("./Routes/albums");
const playlistRoutes = require("./Routes/playlist");
const libraryRoutes  = require("./Routes/library");

const app  = express();
const PORT = process.env.PORT || 5000;

// 1. CORS Configuration
app.use(cors({ 
    origin: "http://localhost:5173", 
    methods: ["GET","POST","PUT","DELETE"], 
    credentials: true 
}));

// 2. Stripe Webhook (MUST come before express.json)
app.use("/api/stripe/webhook", express.raw({ type: "application/json" }));

// 3. Standard Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));


// 4. Route Wiring
app.use("/api/auth",     authRoutes);
app.use("/api/admin",    adminRoutes);
app.use("/api/artist",   artistRoutes);
app.use("/api/songs",    songRoutes);
app.use("/api/stripe",   stripeRoutes);
app.use("/api/ai",       aiRoutes);
app.use("/api/albums",   albumRoutes);
app.use("/api/playlist", playlistRoutes);
app.use("/api/library",  libraryRoutes);

app.get("/api/health", (_, res) => res.json({ status: "ok" }));

// 5. Database & Server Start
sequelize.authenticate()
  .then(() => { 
      console.log("✅ Supabase connected."); 
      // Use { alter: true } only once if you need to push model changes
      return sequelize.sync({ force: false }); 
  })
  .then(() => app.listen(PORT, () => console.log(`🚀 Server running at http://localhost:${PORT}`)))
  .catch(err => console.error("❌ DB connection error:", err.message));

  