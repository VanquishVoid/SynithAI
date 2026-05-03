require("dotenv").config();
const express = require("express");
const cors    = require("cors");
const path    = require("path");
const { sequelize } = require("./models");

// Import Routes
const authRoutes   = require("./Routes/auth");
const adminRoutes  = require("./Routes/admin");
const artistRoutes = require("./Routes/artist");
const songRoutes   = require("./Routes/songs");
const stripeRoutes = require("./Routes/stripe");

const app  = express();
const PORT = process.env.PORT || 5000;

// ── 1. CORS CONFIGURATION ──────────────────────────────────────
app.use(cors({
  origin: "http://localhost:5173", // Your Vite frontend URL
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true
}));

// ── 2. STRIPE WEBHOOK (CRITICAL: MUST BE RAW) ─────────────────
// We use a custom route handler here to ensure it's handled BEFORE express.json()
app.use("/api/stripe/webhook", express.raw({ type: "application/json" }));

// ── 3. STANDARD MIDDLEWARE ─────────────────────────────────────
app.use(express.json()); 
app.use(express.urlencoded({ extended: true })); // Added for better form handling

// ── 4. STATIC ASSETS ───────────────────────────────────────────
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ── 5. API ROUTES ──────────────────────────────────────────────
app.use("/api/auth",   authRoutes);
app.use("/api/admin",  adminRoutes);
app.use("/api/artist", artistRoutes);
app.use("/api/songs",  songRoutes);
app.use("/api/stripe", stripeRoutes); // This includes your /create-checkout-session

app.get("/api/health", (_, res) => res.json({ status: "ok" }));

// ── 6. DB CONNECTION & START ──────────────────────────────────
sequelize
  .authenticate()
  .then(() => {
    console.log("✅ Supabase (PostgreSQL) connected via Sequelize.");
    // Changed to alter: true so it adds your new stripe columns automatically
    return sequelize.sync({ alter: true }); 
  })
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`📡 Stripe Webhook listening at http://localhost:${PORT}/api/stripe/webhook`);
    });
  })
  .catch((err) => {
    console.error("❌ Database connection failed:", err.message);
  });